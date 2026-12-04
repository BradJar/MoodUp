var API_BASE = window.API_BASE_URL || "http://localhost:8080/api";
var API_MIEMBROS = window.API_MIEMBROS || `${API_BASE}/miembros`;
var API_USUARIOS = window.API_USUARIOS || `${API_BASE}/usuarios`;
var API_TAREAS = window.API_TAREAS || `${API_BASE}/tareas`;

var CLAVE_USUARIO = window.CLAVE_USUARIO || "moodup_user";
var CLAVE_PROYECTOS = window.CLAVE_PROYECTOS || "moodup_proyectos";
var CLAVE_ALMACENAMIENTO_USUARIO = window.CLAVE_ALMACENAMIENTO_USUARIO || "moodup_user";

let listaMiembrosActual = [];
let miembroSeleccionadoId = null;
let invitacionPendiente = null;
let objetivoReporteActual = null;

// Traemos el usuario que inició sesión
function obtenerUsuarioActual() {
  const guardado = localStorage.getItem(CLAVE_USUARIO) || localStorage.getItem(CLAVE_ALMACENAMIENTO_USUARIO);
  return guardado ? JSON.parse(guardado) : null;
}
var obtenerUsuarioAutenticado = obtenerUsuarioActual;

// Sacamos el ID del proyecto de la URL
function obtenerIdProyectoUrl() {
  const parametros = new URLSearchParams(window.location.search);
  const idUrl = Number(parametros.get("id"));
  if (idUrl) return idUrl;

  if (window.proyectoActual && window.proyectoActual.id) {
    return Number(window.proyectoActual.id);
  }

  const proyectos = JSON.parse(localStorage.getItem(CLAVE_PROYECTOS)) || [];
  return proyectos.length > 0 ? Number(proyectos[0].id) : 1;
}

function obtenerMiembrosLocales() {
  return listaMiembrosActual;
}

function escaparTexto(texto) {
  if (!texto) return "";
  const elemento = document.createElement("div");
  elemento.textContent = texto;
  return elemento.innerHTML;
}

// Si se registra un invitado, sacamos un nombre legible a partir de su correo
function extraerNombreDeCorreo(correo) {
  if (!correo) return "Colaborador";
  const alias = correo.split("@")[0] || "colaborador";
  const partes = alias.split(/[._-]/).filter(Boolean);
  if (partes.length > 0) {
    return partes
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
      .join(" ");
  }
  return alias.charAt(0).toUpperCase() + alias.slice(1);
}



// Crear: invita a un miembro o crea su cuenta si no existe
async function invitarMiembroApi(proyectoId, correo, rol) {
  // Buscamos si el usuario ya está registrado en Spring Boot
  const resUsuarios = await fetch(API_USUARIOS);

  const listaUsuarios = resUsuarios.ok ? await resUsuarios.json() : [];

  let usuarioDestino = listaUsuarios.find(
    (u) => (u.correo || "").toLowerCase() === correo.toLowerCase(),
  );

  // Si aún no se ha registrado, creamos su cuenta para que pueda ingresar
  if (!usuarioDestino) {
    const partes = extraerNombreDeCorreo(correo).split(" ");

    const resCrear = await fetch(API_USUARIOS, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nombre: partes[0] || "Usuario",
        apellido: partes[1] || "Estudiante",
        correo: correo,
        contrasena: "123456",
      }),
    });

    if (resCrear.ok) {
      usuarioDestino = await resCrear.json();
    }
  }

  if (!usuarioDestino || !usuarioDestino.id) {
    throw new Error("No se pudo registrar al usuario.");
  }

  // Agregamos al usuario a la tabla miembros_proyecto
  const rolEnum = rol === "Líder" ? "LIDER" : "MIEMBRO";

  const resAgregar = await fetch(
    `${API_MIEMBROS}?proyectoId=${proyectoId}&usuarioId=${usuarioDestino.id}&rol=${rolEnum}`,
    { method: "POST" },
  );

  if (!resAgregar.ok) {
    throw new Error("El usuario ya forma parte de este proyecto.");
  }

  return usuarioDestino;
}


// Leer: obtiene los integrantes reales del proyecto
async function cargarMiembrosDesdeApi(proyectoId) {
  try {
    const res = await fetch(`${API_MIEMBROS}/proyecto/${proyectoId}`);

    if (res.ok) {
      const datos = await res.json();

      if (Array.isArray(datos)) {
        return datos.map((reg) => {
          const u = reg.usuario || {};
          const primerNombre = u.nombre || reg.nombre || "Usuario";
          const apellido = u.apellido || u.apellidos || reg.apellido || "";

          return {
            id: reg.id,
            usuarioId: u.id || reg.usuarioId,
            projectId: reg.proyecto ? reg.proyecto.id : proyectoId,
            nombre: `${primerNombre} ${apellido}`.trim(),
            correo: u.correo || u.email || reg.correo || "",
            rol: reg.rol === "LIDER" ? "Líder" : "Miembro",
            estado: "Activo",
          };
        });
      }
    }
  } catch (error) {
    console.error("Error al cargar miembros desde API:", error);
  }

  return [];
}


// Actualizar: transfiere el rol de líder a otro compañero
async function transferirLiderazgoApi(proyectoId, nuevoLiderUsuarioId) {
  const res = await fetch(
    `${API_MIEMBROS}/transferir-lider?proyectoId=${proyectoId}&nuevoLiderUsuarioId=${nuevoLiderUsuarioId}`,
    { method: "PUT" },
  );

  if (!res.ok) {
    throw new Error("Error al transferir liderazgo");
  }

  return res;
}


// Eliminar: quita a un integrante del proyecto
async function eliminarMiembroApi(proyectoId, usuarioId) {
  const res = await fetch(
    `${API_MIEMBROS}/proyecto/${proyectoId}/usuario/${usuarioId}`,
    { method: "DELETE" },
  );

  if (!res.ok) {
    throw new Error("Error al eliminar");
  }

  return res;
}

// Funciones de la tabla, eventos y modales

// Sacamos las iniciales del usuario (ej: Madeley Panta -> MP)
function obtenerInicialesUsuario(usuario) {
  if (!usuario) return "US";
  const nombre = (usuario.nombre || "").trim();
  const apellido = (usuario.apellido || usuario.apellidos || "").trim();
  if (nombre && apellido) {
    return (nombre[0] + apellido[0]).toUpperCase();
  }
  const partes = nombre.split(" ").filter(Boolean);
  if (partes.length >= 2) {
    return (partes[0][0] + partes[1][0]).toUpperCase();
  }
  if (nombre.length >= 2) {
    return nombre.substring(0, 2).toUpperCase();
  }
  return (nombre[0] || "U").toUpperCase();
}

// Ponemos el nombre y las iniciales del avatar en el sidebar
function actualizarPerfilSidebar() {
  const usuario = obtenerUsuarioActual();
  if (!usuario) return;

  const primerNombre = (usuario.nombre || "Usuario").trim().split(" ")[0];
  const apellidos = usuario.apellido || usuario.apellidos || "";
  const nombreCompleto = `${primerNombre} ${apellidos}`.trim() || primerNombre;
  const iniciales = obtenerInicialesUsuario(usuario);

  const elNombre = document.getElementById("nombreUsuarioSidebar");
  const elAvatar = document.getElementById("avatarUsuario");
  const elAvatarIniciales = document.getElementById("sidebarAvatarIniciales");

  if (elNombre) {
    elNombre.textContent = primerNombre;
    elNombre.title = nombreCompleto;
  }

  if (elAvatar) {
    elAvatar.src = `https://ui-avatars.com/api/?background=118ab2&color=fff&name=${encodeURIComponent(iniciales)}`;
    elAvatar.alt = nombreCompleto;
  }

  if (elAvatarIniciales) {
    elAvatarIniciales.textContent = iniciales;
    elAvatarIniciales.style.backgroundColor = "#118ab2";
    elAvatarIniciales.style.color = "#ffffff";
  }
}

// Círculos con iniciales en el encabezado del proyecto
function renderizarAvataresGrupo() {
  const contenedor = document.getElementById("avatarGrupoUsuarios");
  if (!contenedor) return;

  if (listaMiembrosActual.length === 0) {
    contenedor.innerHTML = "";
    return;
  }

  const maximoVisibles = 3;
  const visibles = listaMiembrosActual.slice(0, maximoVisibles);
  const restantes = listaMiembrosActual.length - maximoVisibles;
  const paleta = ["#118AB2", "#06D6A0", "#FFD166", "#EF476F", "#073B4C"];

  let html = `<div class="d-flex align-items-center me-1">`;
  visibles.forEach((m, i) => {
    const iniciales = (m.nombre || "U")
      .trim()
      .split(" ")
      .map((p) => p[0])
      .join("")
      .substring(0, 2)
      .toUpperCase();

    html += `
      <div 
        class="rounded-circle text-white d-flex align-items-center justify-content-center fw-bold border border-2 border-white shadow-xs"
        style="width: 32px; height: 32px; font-size: 0.75rem; background-color: ${paleta[i % paleta.length]}; margin-left: ${i === 0 ? "0" : "-9px"}; z-index: ${10 - i};"
        title="${escaparTexto(m.nombre)} (${escaparTexto(m.rol)})"
      >
        ${iniciales}
      </div>
    `;
  });

  if (restantes > 0) {
    html += `
      <div 
        class="rounded-circle bg-light text-main border border-2 border-white d-flex align-items-center justify-content-center fw-bold shadow-xs"
        style="width: 32px; height: 32px; font-size: 0.72rem; margin-left: -9px; z-index: 5;"
        title="${restantes} integrantes más"
      >
        +${restantes}
      </div>
    `;
  }
  html += `</div>`;
  contenedor.innerHTML = html;
}



// Pintamos la tabla de integrantes con sus roles y cantidad de tareas activas
async function renderizarTablaMiembros() {
  const proyectoId = obtenerIdProyectoUrl();
  listaMiembrosActual = await cargarMiembrosDesdeApi(proyectoId);

  actualizarPerfilSidebar();
  renderizarAvataresGrupo();

  const tbody = document.getElementById("tablaMiembrosCuerpo");
  const contadorBadge = document.getElementById("badgeContadorMiembros");
  const btnInvitar = document.getElementById("btnCompartirEquipo");
  if (!tbody) return;

  if (contadorBadge) {
    contadorBadge.textContent = `${listaMiembrosActual.length} ${listaMiembrosActual.length === 1 ? "integrante" : "integrantes"}`;
  }

  // Traemos las tareas para contar cuántas tiene activas cada miembro
  let tareasProyecto = [];
  try {
    const resTareas = await fetch(`${API_TAREAS}/proyecto/${proyectoId}`);
    if (resTareas.ok) tareasProyecto = await resTareas.json();
  } catch (e) {}

  const usuario = obtenerUsuarioActual();
  const miCorreo = (usuario?.correo || usuario?.email || "").toLowerCase();
  const miId = usuario?.id;

  // Verificamos si el usuario en sesión es el líder
  const registroActual = listaMiembrosActual.find((m) => {
    const correoM = (m.correo || "").toLowerCase();
    return (
      (miCorreo && correoM === miCorreo) ||
      (miId && m.usuarioId && Number(m.usuarioId) === Number(miId))
    );
  });
  const soyLider = registroActual ? registroActual.rol === "Líder" : true;

  // El botón de invitar solo se muestra si eres el líder y el proyecto no está moderado
  if (btnInvitar) {
    btnInvitar.classList.toggle(
      "d-none",
      Boolean(window.proyectoModerado) || !soyLider,
    );
  }

  if (!tbody.dataset.listenerReportarUsuario) {
    tbody.addEventListener("click", (evento) => {
      const botonReporte = evento.target.closest("[data-reportar-usuario-id]");
      if (!botonReporte) return;

      abrirModalReporte(
        "USUARIO",
        Number(botonReporte.dataset.reportarUsuarioId),
        decodeURIComponent(botonReporte.dataset.reportarUsuarioNombre || ""),
      );
    });
    tbody.dataset.listenerReportarUsuario = "true";
  }

  tbody.innerHTML = "";

  if (listaMiembrosActual.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="text-center py-4 text-sub small">
          No hay integrantes registrados en este proyecto.
        </td>
      </tr>
    `;
    return;
  }

  listaMiembrosActual.forEach((m) => {
    const correoM = (m.correo || "").toLowerCase();
    const esYo =
      (miCorreo && correoM === miCorreo) ||
      (miId && m.usuarioId && Number(m.usuarioId) === Number(miId));

    // Contamos cuántas tareas no completadas tiene este miembro
    const tareasActivas = tareasProyecto.filter((t) => {
      const estado = String(t.estado || "")
        .toLowerCase()
        .replace(/_/g, "-");
      const noLista = !t.completada && estado !== "completada";
      if (!noLista) return false;

      const asigId = t.asignado?.id;
      const asigNom = (
        typeof t.asignado === "string" ? t.asignado : t.asignado?.nombre || ""
      ).toLowerCase();

      if (asigId && m.usuarioId && Number(asigId) === Number(m.usuarioId))
        return true;
      if (
        asigNom &&
        asigNom !== "equipo" &&
        m.nombre.toLowerCase().includes(asigNom)
      )
        return true;
      if (!asigId && (!asigNom || asigNom === "equipo"))
        return m.rol === "Líder";
      return false;
    }).length;

    const nombreTexto = esYo ? `${m.nombre} (Tú)` : m.nombre;
    const iniciales = (m.nombre || "U")
      .trim()
      .split(" ")
      .map((p) => p[0])
      .join("")
      .substring(0, 2)
      .toUpperCase();

    const tr = document.createElement("tr");
    tr.className = "border-bottom border-light";
    tr.innerHTML = `
      <td class="ps-3 py-3">
        <div class="d-flex align-items-center gap-3 text-truncate">
          <div
            class="rounded-circle text-white d-flex align-items-center justify-content-center fw-bold flex-shrink-0 shadow-xs"
            style="width: 38px; height: 38px; font-size: 0.85rem; background-color: ${esYo ? "#118AB2" : "#6c757d"};"
          >
            ${iniciales}
          </div>
          <div class="text-truncate">
            <span class="d-block fw-bold text-main text-truncate mb-0" style="font-size: 0.9rem;">${escaparTexto(nombreTexto)}</span>
            <small class="text-sub text-truncate d-block" style="font-size: 0.78rem;">${escaparTexto(m.correo)}</small>
          </div>
        </div>
      </td>
      <td class="text-center py-3">
        ${
          m.rol === "Líder"
            ? `<span class="badge bg-primary-subtle text-primary rounded-pill px-3 py-1 fw-semibold d-inline-flex align-items-center gap-1 shadow-xs" style="font-size: 0.75rem;">
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="currentColor" class="bi bi-star-fill text-primary" viewBox="0 0 16 16"><path d="M3.612 15.443c-.386.198-.824-.149-.746-.592l.83-4.73L.173 6.765c-.329-.314-.158-.888.283-.95l4.898-.696L7.538.792c.197-.39.73-.39.927 0l2.184 4.327 4.898.696c.441.062.612.636.282.95l-3.522 3.356.83 4.73c.078.443-.36.79-.746.592L8 13.187l-4.389 2.256z"/></svg>
                Líder
              </span>`
            : `<span class="badge bg-secondary-subtle text-secondary rounded-pill px-3 py-1 fw-semibold" style="font-size: 0.75rem;">Miembro</span>`
        }
      </td>
      <td class="text-center py-3 text-main fw-semibold" style="font-size: 0.85rem;">
        ${tareasActivas} ${tareasActivas === 1 ? "activa" : "activas"}
      </td>
      <td class="text-center py-3">
        <span class="badge bg-success-subtle text-success rounded-pill fw-semibold badge-snug">
          Activo
        </span>
      </td>
      <td class="text-end pe-3 py-3">
        <div class="d-inline-flex align-items-center justify-content-end gap-1">
          ${
            !esYo
              ? `<button
                  type="button"
                  class="btn btn-sm btn-outline-danger rounded-3"
                  title="Reportar usuario"
                  aria-label="Reportar a ${escaparTexto(m.nombre)}"
                  data-reportar-usuario-id="${escaparTexto(String(m.usuarioId || ""))}"
                  data-reportar-usuario-nombre="${encodeURIComponent(m.nombre || "")}"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-flag" viewBox="0 0 16 16" aria-hidden="true"><path d="M14.778.085A.5.5 0 0 1 15 .5v14a.5.5 0 0 1-1 0V10H4v5a.5.5 0 0 1-1 0V1.5a.5.5 0 0 1 .373-.485C5.97.33 8.372.532 10.434 1.48c1.868.86 3.04.984 4.344-1.395"/></svg>
                </button>`
              : ""
          }
          ${
            m.rol === "Líder"
              ? `<span class="badge bg-light text-sub rounded-pill px-2 py-1 small fw-normal border border-custom">Coordinador</span>`
              : soyLider && !esYo
                ? `
                <button
                  type="button"
                  class="btn btn-sm btn-light border-0 text-warning rounded-circle p-2 lh-1"
                  title="Transferir rol de líder a ${escaparTexto(m.nombre)}"
                  onclick="solicitarTransferirLider(${m.usuarioId}, '${escaparTexto(m.nombre)}')"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-award" viewBox="0 0 16 16"><path d="M9.669.864 8 0 6.331.864l-1.858.282-.842 1.68-1.337 1.32L2.6 6l-.306 1.854 1.337 1.32.842 1.68 1.858.282L8 12l1.669-.864 1.858-.282.842-1.68 1.337-1.32L13.4 6l.306-1.854-1.337-1.32-.842-1.68zm1.196 1.193.684 1.365 1.086 1.072L12.387 6l.248 1.506-1.086 1.072-.684 1.365-1.51.229L8 10.874l-1.355-.702-1.51-.229-.684-1.365-1.086-1.072L3.613 6l-.248-1.506 1.086-1.072.684-1.365 1.51-.229L8 1.126l1.355.702z"/><path d="M4 11.794V16l4-1 4 1v-4.206l-2.018.306L8 13.126 6.018 12.1z"/></svg>
                </button>
                <button
                  type="button"
                  class="btn btn-sm btn-light border-0 hover-danger rounded-circle p-2 lh-1"
                  title="Quitar miembro del proyecto"
                  onclick="solicitarQuitarMiembro(${m.usuarioId}, '${escaparTexto(m.nombre)}')"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-person-dash" viewBox="0 0 16 16"><path d="M12.5 16a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M11 12h3a.5.5 0 0 1 0 1h-3a.5.5 0 0 1 0-1m0-7a3 3 0 1 1-6 0 3 3 0 0 1 6 0M8 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4"/><path d="M8.256 14a4.5 4.5 0 0 1-.229-1.004H3c.001-.246.154-.986.832-1.664C4.484 10.68 5.711 10 8 10q.39 0 .74.025c.226-.341.496-.65.804-.918Q8.844 9.002 8 9c-5 0-6 3-6 4s1 1 1 1z"/></svg>
                </button>
                `
                : `<span class="badge bg-light text-sub rounded-pill px-3 py-1 small fw-normal border border-custom">Colaborador</span>`
          }
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

// Abre el modal para confirmar la expulsión del integrante
function solicitarQuitarMiembro(id, nombre) {
  miembroSeleccionadoId = id;
  const elNombre = document.getElementById("nombreMiembroAQuitar");
  if (elNombre) elNombre.textContent = nombre;

  const modalEl = document.getElementById("modalQuitarMiembro");
  if (modalEl && window.bootstrap) {
    bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }
}

// Abre el modal para transferir la jefatura de equipo
function solicitarTransferirLider(id, nombre) {
  miembroSeleccionadoId = id;
  const elNombre = document.getElementById("nombreNuevoLider");
  if (elNombre) elNombre.textContent = nombre;

  const modalEl = document.getElementById("modalTransferirLider");
  if (modalEl && window.bootstrap) {
    bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }
}

function abrirModalReporte(tipo, objetivoId, objetivoNombre) {
  objetivoReporteActual = { tipo, objetivoId, objetivoNombre };

  const tipoInput = document.getElementById("inputTipoReporte");
  const objetivoIdInput = document.getElementById("inputObjetivoIdReporte");
  const objetivoNombreInput = document.getElementById(
    "inputObjetivoNombreReporte",
  );
  const resumen = document.getElementById("reporteObjetivoTexto");
  if (tipoInput) tipoInput.value = tipo;
  if (objetivoIdInput) objetivoIdInput.value = objetivoId;
  if (objetivoNombreInput) objetivoNombreInput.value = objetivoNombre;
  if (resumen) {
    const tipoTexto = tipo === "PROYECTO" ? "proyecto" : "usuario";
    resumen.textContent = `Vas a reportar el ${tipoTexto}: ${objetivoNombre}.`;
  }

  const modalEl = document.getElementById("modalReportar");
  if (modalEl && window.bootstrap) {
    bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }
}

// Muestra un Toast de estado elegante en pantalla
function mostrarNotificacionToast(titulo, mensaje, tipo = "success") {
  const toastEl = document.getElementById("toastAlerta");
  const mensajeEl = document.getElementById("toastMensaje");
  if (!toastEl || !mensajeEl) {
    if (tipo === "error") alert(mensaje);
    return;
  }
  const estilo = tipo === "error" ? "bg-white border-danger" : "bg-white border-success";
  toastEl.className = `toast align-items-center border shadow-lg rounded-4 ${estilo}`;
  mensajeEl.innerHTML = `
    <div class="d-flex align-items-center gap-2">
      <span class="${tipo === "error" ? "text-danger" : "text-success"} fs-5 fw-bold">${tipo === "error" ? "✕" : "✓"}</span>
      <div>
        <strong class="d-block text-main">${escaparTexto(titulo)}</strong>
        <span class="text-sub small">${mensaje}</span>
      </div>
    </div>
  `;
  if (window.bootstrap) {
    const toast = bootstrap.Toast.getOrCreateInstance(toastEl, { delay: 4000 });
    toast.show();
  }
}

// Revisa si el usuario actual es un colaborador recién invitado para darle la bienvenida
function verificarInvitacionParaUsuarioActual() {
  const usuario = obtenerUsuarioActual();
  const proyectoId = obtenerIdProyectoUrl();
  if (!usuario || !proyectoId) return;

  const miCorreo = (usuario.correo || usuario.email || "").toLowerCase();
  const miId = usuario.id;

  const miRegistro = listaMiembrosActual.find((m) => {
    const correoM = (m.correo || "").toLowerCase();
    return (miCorreo && correoM === miCorreo) || (miId && m.usuarioId === miId);
  });

  // Si no es parte del equipo o es el Líder creador, no le mostramos invitación
  if (!miRegistro || miRegistro.rol === "Líder") return;

  // Si ya aceptó previamente, no volvemos a mostrar el modal
  const claveAceptado = `moodup_invitacion_aceptada_${proyectoId}_${miId || miCorreo}`;
  if (localStorage.getItem(claveAceptado)) return;

  const elCurso = document.getElementById("invitacionCursoBadge");
  const elNombreProy = document.getElementById("invitacionNombreProyecto");
  const elDestino = document.getElementById("invitacionDestinoCorreo");
  const elRolBadge = document.getElementById("invitacionRolBadge");

  const nombreProyecto =
    window.proyectoActual?.nombre ||
    document.getElementById("nombreProyecto")?.textContent ||
    "Proyecto";
  const cursoProyecto =
    window.proyectoActual?.curso ||
    window.proyectoActual?.materia ||
    document.getElementById("badgeMateria")?.textContent ||
    "General";

  if (elCurso) elCurso.textContent = cursoProyecto;
  if (elNombreProy) elNombreProy.textContent = nombreProyecto;
  if (elDestino) elDestino.textContent = `Invitación para: ${usuario.nombre || "ti"} (${usuario.correo || ""})`;
  if (elRolBadge) elRolBadge.textContent = `Rol: ${miRegistro.rol}`;

  const modalAceptarEl = document.getElementById("modalAceptarInvitacion");
  if (modalAceptarEl && window.bootstrap) {
    setTimeout(() => {
      bootstrap.Modal.getOrCreateInstance(modalAceptarEl).show();
    }, 450);
  }
}

// Configuración de eventos para gestionar integrantes
function configurarEventosMiembros() {
  const proyectoId = obtenerIdProyectoUrl();

  const btnReportarProyecto = document.getElementById("btnReportarProyecto");
  if (btnReportarProyecto) {
    btnReportarProyecto.addEventListener("click", () => {
      const nombreProyecto =
        window.proyectoActual?.nombre ||
        document.getElementById("nombreProyecto")?.textContent.trim() ||
        "Proyecto";
      abrirModalReporte("PROYECTO", proyectoId, nombreProyecto);
    });
  }

  const formReporte = document.getElementById("formReportar");
  if (formReporte) {
    formReporte.addEventListener("submit", async (evento) => {
      evento.preventDefault();

      const motivo = document.getElementById("selectMotivoReporte")?.value;
      const descripcion = document
        .getElementById("textareaDescripcionReporte")
        ?.value.trim();
      const tipo = document.getElementById("inputTipoReporte")?.value;
      const objetivoId = Number(
        document.getElementById("inputObjetivoIdReporte")?.value,
      );
      const objetivoNombre = document.getElementById(
        "inputObjetivoNombreReporte",
      )?.value;
      const btnEnviar = formReporte.querySelector('[type="submit"]');

      if (!objetivoReporteActual || !motivo || !descripcion) return;
      if (btnEnviar) btnEnviar.disabled = true;

      try {
        const respuesta = await fetch(`${API_BASE}/reportes`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tipo,
            objetivoId,
            objetivoNombre,
            motivo,
            descripcion,
          }),
        });
        if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);

        formReporte.reset();
        objetivoReporteActual = null;
        const modalEl = document.getElementById("modalReportar");
        if (modalEl && window.bootstrap) {
          bootstrap.Modal.getInstance(modalEl)?.hide();
        }
        mostrarNotificacionToast(
          "Reporte enviado correctamente al administrador.",
          "",
          "success",
        );
      } catch (error) {
        console.error("Error al enviar reporte:", error);
        mostrarNotificacionToast(
          "Error",
          "No se pudo enviar el reporte. Inténtalo nuevamente.",
          "error",
        );
      } finally {
        if (btnEnviar) btnEnviar.disabled = false;
      }
    });
  }

  // 1. Quitar integrante del equipo
  const btnConfirmarQuitar = document.getElementById("btnConfirmarQuitarMiembro");
  if (btnConfirmarQuitar) {
    btnConfirmarQuitar.addEventListener("click", async () => {
      if (!miembroSeleccionadoId) return;

      try {
        await eliminarMiembroApi(proyectoId, miembroSeleccionadoId);

        await renderizarTablaMiembros();

        if (typeof window.poblarSelectoresMiembrosTareas === "function") {
          window.poblarSelectoresMiembrosTareas();
        }
        if (typeof window.renderTareasKanban === "function") {
          await window.renderTareasKanban();
        }

        const modalQuitar = document.getElementById("modalQuitarMiembro");
        if (modalQuitar && window.bootstrap) {
          bootstrap.Modal.getInstance(modalQuitar)?.hide();
        }
        mostrarNotificacionToast("Miembro retirado", "Se quitó al integrante del proyecto.", "success");
      } catch (err) {
        console.error("Error al quitar miembro:", err);
        mostrarNotificacionToast("Error", "No se pudo retirar al integrante.", "error");
      }
      miembroSeleccionadoId = null;
    });
  }

  // 2. Transferir el liderazgo a otro compañero
  const btnConfirmarTransferir = document.getElementById("btnConfirmarTransferencia");
  if (btnConfirmarTransferir) {
    btnConfirmarTransferir.addEventListener("click", async () => {
      if (!miembroSeleccionadoId) return;

      try {
        await transferirLiderazgoApi(proyectoId, miembroSeleccionadoId);

        await renderizarTablaMiembros();

        if (typeof window.poblarSelectoresMiembrosTareas === "function") {
          window.poblarSelectoresMiembrosTareas();
        }
        if (typeof window.renderTareasKanban === "function") {
          await window.renderTareasKanban();
        }
        if (typeof window.renderPulsoEquipo === "function") {
          await window.renderPulsoEquipo();
        }

        const modalTransferir = document.getElementById("modalTransferirLider");
        if (modalTransferir && window.bootstrap) {
          bootstrap.Modal.getInstance(modalTransferir)?.hide();
        }
        mostrarNotificacionToast("Liderazgo transferido", "Ahora el proyecto tiene un nuevo coordinador.", "success");
      } catch (err) {
        console.error("Error al transferir liderazgo:", err);
        mostrarNotificacionToast("Error", "No se pudo transferir el rol de Líder.", "error");
      }
      miembroSeleccionadoId = null;
    });
  }

  // 3. El Líder envía una invitación a un compañero
  const formInvitar = document.getElementById("formInvitarMiembro");
  const modalInvitarEl = document.getElementById("modalInvitarMiembro");
  const btnEnviarInv = document.getElementById("btnEnviarInvitacion");

  if (formInvitar) {
    formInvitar.addEventListener("submit", async (e) => {
      e.preventDefault();
      const inputCorreo = document.getElementById("invitarCorreoMiembro");
      const selectRol = document.getElementById("invitarRolMiembro");

      const correo = (inputCorreo ? inputCorreo.value : "").trim().toLowerCase();
      const rol = selectRol ? selectRol.value : "Miembro";

      if (!correo) {
        alert("Por favor ingresa un correo electrónico institucional.");
        return;
      }

      const textoOriginal = btnEnviarInv ? btnEnviarInv.innerHTML : "Enviar invitación";
      if (btnEnviarInv) {
        btnEnviarInv.disabled = true;
        btnEnviarInv.innerHTML = `<span class="spinner-border spinner-border-sm me-2" role="status"></span>Enviando...`;
      }

      try {
        await invitarMiembroApi(proyectoId, correo, rol);

        // Cerramos el modal de invitar
        if (modalInvitarEl && window.bootstrap) {
          bootstrap.Modal.getInstance(modalInvitarEl)?.hide();
        }
        formInvitar.reset();

        // Confirma el éxito al líder sin abrir el modal de aceptación en su pantalla
        mostrarNotificacionToast(
          "Invitación enviada",
          `Se ha agregado a <strong>${escaparTexto(correo)}</strong> como ${rol} del equipo.`,
          "success",
        );

        // Refrescamos tabla, avatares y selectores en tiempo real
        await renderizarTablaMiembros();

        if (typeof window.poblarSelectoresMiembrosTareas === "function") {
          window.poblarSelectoresMiembrosTareas();
        }
        if (typeof window.renderTareasKanban === "function") {
          await window.renderTareasKanban();
        }
      } catch (err) {
        console.error("Error al enviar invitación:", err);
        mostrarNotificacionToast("Error", "Error de conexión con el servidor Spring Boot.", "error");
      } finally {
        if (btnEnviarInv) {
          btnEnviarInv.disabled = false;
          btnEnviarInv.innerHTML = textoOriginal;
        }
      }
    });
  }

  // 4. Si el colaborador invitado presiona "Unirme al equipo"
  const btnAceptarInv = document.getElementById("btnAceptarInvitacionModal");
  if (btnAceptarInv) {
    btnAceptarInv.addEventListener("click", () => {
      const usuario = obtenerUsuarioActual();
      const claveAceptado = `moodup_invitacion_aceptada_${proyectoId}_${usuario?.id || usuario?.correo}`;
      localStorage.setItem(claveAceptado, "true");

      const modalAceptarEl = document.getElementById("modalAceptarInvitacion");
      if (modalAceptarEl && window.bootstrap) {
        bootstrap.Modal.getInstance(modalAceptarEl)?.hide();
      }

      mostrarNotificacionToast(
        "¡Bienvenido al equipo!",
        "Ya puedes gestionar tus tareas y compartir tu estado anímico.",
        "success",
      );
    });
  }

  // 5. Si el colaborador presiona "Rechazar"
  const btnRechazarInv = document.getElementById("btnRechazarInvitacionModal");
  if (btnRechazarInv) {
    btnRechazarInv.addEventListener("click", async () => {
      const usuario = obtenerUsuarioActual();
      try {
        if (usuario && usuario.id && proyectoId) {
          await eliminarMiembroApi(proyectoId, usuario.id);
        }
      } catch (e) {
        console.error("Error al rechazar invitación:", e);
      }

      const modalAceptarEl = document.getElementById("modalAceptarInvitacion");
      if (modalAceptarEl && window.bootstrap) {
        bootstrap.Modal.getInstance(modalAceptarEl)?.hide();
      }

      window.location.href = "dashboard.html";
    });
  }
}

// Inicialización de la pantalla de miembros
document.addEventListener("DOMContentLoaded", async () => {
  await renderizarTablaMiembros();
  configurarEventosMiembros();
  verificarInvitacionParaUsuarioActual();
});

window.getProjectMembers = obtenerMiembrosLocales;
window.getAuthenticatedUser = obtenerUsuarioActual;
window.getURLProjectId = obtenerIdProyectoUrl;
window.renderizarTablaMiembros = renderizarTablaMiembros;
window.solicitarQuitarMiembro = solicitarQuitarMiembro;
window.solicitarTransferirLider = solicitarTransferirLider;
