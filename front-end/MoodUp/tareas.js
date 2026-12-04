var CLAVE_USUARIO = window.CLAVE_USUARIO || "moodup_user";
var CLAVE_PROYECTOS = window.CLAVE_PROYECTOS || "moodup_proyectos";
var CLAVE_ALMACENAMIENTO_USUARIO =
  window.CLAVE_ALMACENAMIENTO_USUARIO || "moodup_user";

// Si el usuario no inició sesión, lo mandamos al login
(function verificarSesion() {
  const usuario = localStorage.getItem(CLAVE_USUARIO);
  if (!usuario) {
    window.location.href = "login.html";
  }
})();

// Si no viene un id válido en la URL (?id=...), redirige a error 404
(function verificarIdProyectoUrl() {
  const parametros = new URLSearchParams(window.location.search);
  const idRaw = parametros.get("id");
  const idNum = Number(idRaw);
  if (!idRaw || !Number.isInteger(idNum) || idNum <= 0) {
    window.location.replace("error.html?code=404");
  }
})();

var API_BASE = window.API_BASE_URL || "http://localhost:8080/api";
var API_TAREAS = window.API_TAREAS || `${API_BASE}/tareas`;
var API_PROYECTOS = window.API_PROYECTOS || `${API_BASE}/proyectos`;
var API_MIEMBROS = window.API_MIEMBROS || `${API_BASE}/miembros`;

let filtroIntegranteActual = "todos";
let cacheTareas = [];
var cacheMiembros = [];

// Trae los datos del usuario guardado en el navegador
function obtenerUsuarioActual() {
  const guardado =
    localStorage.getItem(CLAVE_USUARIO) ||
    localStorage.getItem(CLAVE_ALMACENAMIENTO_USUARIO);
  return guardado ? JSON.parse(guardado) : null;
}
var obtenerUsuarioAutenticado = obtenerUsuarioActual;

// Sacamos las iniciales del usuario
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

// Sacamos el ID del proyecto desde la URL
function obtenerIdProyectoUrl() {
  const parametros = new URLSearchParams(window.location.search);
  const idParam = Number(parametros.get("id"));
  if (idParam) return idParam;

  if (window.proyectoActual && window.proyectoActual.id) {
    return Number(window.proyectoActual.id);
  }

  const proyectos = JSON.parse(localStorage.getItem(CLAVE_PROYECTOS)) || [];
  return proyectos.length > 0 ? Number(proyectos[0].id) : 1;
}

var cacheMiembros = [];

// Traemos los miembros del proyecto cargados en memoria
function obtenerMiembrosProyecto() {
  if (cacheMiembros && cacheMiembros.length > 0) return cacheMiembros;
  if (typeof window.getProjectMembers === "function") {
    const miembros = window.getProjectMembers();
    if (miembros && miembros.length > 0) return miembros;
  }
  return [];
}

// Revisamos si el usuario en sesión es el Líder del proyecto
function verificarSiEsLider() {
  const usuario = obtenerUsuarioActual();
  if (!usuario) return false;

  const miCorreo = (usuario.correo || usuario.email || "").toLowerCase();
  const miId = usuario.id;
  const miembros = obtenerMiembrosProyecto();

  const registro = miembros.find((m) => {
    const correoM = (m.correo || "").toLowerCase();
    return (miCorreo && correoM === miCorreo) || (miId && m.usuarioId === miId);
  });

  return registro
    ? registro.rol === "Líder" || registro.rol === "LIDER"
    : false;
}

// Crear: guarda una nueva tarea en el proyecto
async function crearTareaApi(nuevaTareaDto, proyectoId) {
  const res = await fetch(`${API_TAREAS}?proyectoId=${proyectoId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(nuevaTareaDto),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  return await res.json();
}

// Leer: obtiene todas las tareas del proyecto
async function cargarTareas() {
  const proyectoId = obtenerIdProyectoUrl();

  try {
    const res = await fetch(`${API_TAREAS}/proyecto/${proyectoId}`);

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    cacheTareas = await res.json();

    return cacheTareas;
  } catch (err) {
    console.error("Error al cargar tareas desde Spring Boot:", err);
    return cacheTareas;
  }
}

// Leer: obtiene los datos del proyecto (nombre, curso, entrega)
async function cargarInfoProyecto() {
  const proyectoId = obtenerIdProyectoUrl();
  let datos = null;

  try {
    const res = await fetch(`${API_PROYECTOS}/${proyectoId}`);

    if (res.status === 403) {
      window.location.replace("error.html?code=403");
      return;
    }

    if (res.status === 404) {
      window.location.replace("error.html?code=404");
      return;
    }

    if (res.ok) {
      datos = await res.json();
    }
  } catch (err) {
    console.error("Error al obtener información del proyecto:", err);
  }

  if (!datos) {
    try {
      const resTodos = await fetch(API_PROYECTOS);

      if (resTodos.ok) {
        const todos = await resTodos.json();
        datos = todos.find((p) => Number(p.id) === Number(proyectoId));
      }
    } catch (e) {}
  }

  if (!datos) {
    const elNombre = document.getElementById("nombreProyecto");
    const elBreadcrumb = document.getElementById("breadcrumbProyecto");
    const elDescripcion = document.getElementById("descripcionProyecto");

    if (elNombre) elNombre.textContent = "Proyecto no encontrado";
    if (elBreadcrumb) elBreadcrumb.textContent = "Proyecto no encontrado";
    if (elDescripcion) {
      elDescripcion.textContent =
        "No se pudo cargar la información del proyecto desde el servidor.";
    }

    return;
  }

  window.proyectoActual = datos;

  const bloqueado = datos.activo === false;
  const fechaSuspension = datos.suspendidoHasta
    ? new Date(datos.suspendidoHasta)
    : null;
  const suspendido = Boolean(
    fechaSuspension &&
    !isNaN(fechaSuspension.getTime()) &&
    fechaSuspension > new Date(),
  );

  if (bloqueado || suspendido) {
    window.proyectoModerado = true;

    const elNombreMod = document.getElementById("nombreProyecto");
    const elBreadcrumbMod = document.getElementById("breadcrumbProyecto");
    const elBadgeProyectoMod = document.getElementById(
      "nombreProyectoModerado",
    );
    if (elNombreMod) elNombreMod.textContent = datos.nombre || "Proyecto";
    if (elBreadcrumbMod)
      elBreadcrumbMod.textContent = datos.nombre || "Proyecto";
    if (elBadgeProyectoMod)
      elBadgeProyectoMod.textContent = datos.nombre || "Proyecto";

    [
      "contenedorInfoProyecto",
      "btnAbrirModalTarea",
      "btnCompartirEquipo",
      "btnReportarProyecto",
      "proyectoTabs",
      "proyectoTabsContent",
    ].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.classList.add("d-none");
        el.style.setProperty("display", "none", "important");
      }
    });

    const cardModerado = document.getElementById("cardProyectoModerado");
    const tituloMod = document.getElementById("tituloProyectoModerado");
    const fechaMod = document.getElementById("fechaSuspensionProyectoModerado");
    const motivoMod = document.getElementById("motivoProyectoModerado");

    if (tituloMod) {
      tituloMod.textContent = suspendido
        ? "Proyecto suspendido temporalmente"
        : "Proyecto bloqueado permanentemente";
    }

    if (fechaMod) {
      if (suspendido && fechaSuspension) {
        const fechaFormateada = fechaSuspension.toLocaleDateString("es-ES", {
          day: "2-digit",
          month: "long",
          year: "numeric",
        });
        fechaMod.textContent = `Este proyecto estará suspendido hasta el ${fechaFormateada}.`;
        fechaMod.classList.remove("d-none");
      } else {
        fechaMod.classList.add("d-none");
      }
    }

    if (motivoMod) {
      motivoMod.textContent =
        datos.motivoSuspension ||
        datos.motivoSancion ||
        "Incumplimiento de normas de la comunidad.";
    }

    cardModerado?.classList.remove("d-none");
    return;
  }

  const elNombre = document.getElementById("nombreProyecto");
  const elBreadcrumb = document.getElementById("breadcrumbProyecto");
  const elDescripcion = document.getElementById("descripcionProyecto");
  const elMateria = document.getElementById("badgeMateria");
  const elPrioridad = document.getElementById("badgePrioridad");
  const elEstado = document.getElementById("badgeEstado");
  const elPunto = document.getElementById("puntoPrioridadProyecto");
  const elFecha = document.getElementById("fechaEntregaProyecto");

  if (elNombre) {
    elNombre.textContent = datos.nombre || "Plataforma MoodUp";
  }

  if (elBreadcrumb) {
    elBreadcrumb.textContent = datos.nombre || "Plataforma MoodUp";
  }

  if (elDescripcion) {
    elDescripcion.textContent =
      datos.descripcion ||
      "Sistema de gestión colaborativa y bienestar emocional.";
  }

  if (elMateria) {
    elMateria.textContent =
      datos.curso || datos.materia || "Ingeniería de Software";
  }

  if (elPrioridad) {
    const prioridadLimpia = (datos.prioridad || "media").toLowerCase();
    elPrioridad.textContent = `Prioridad ${datos.prioridad || "Media"}`;
    elPrioridad.className = `badge rounded-pill px-3 py-1 small fw-semibold ${
      prioridadLimpia === "alta" || prioridadLimpia === "critica"
        ? "bg-danger-subtle text-danger"
        : prioridadLimpia === "baja"
          ? "bg-success-subtle text-success"
          : "bg-warning-subtle text-warning"
    }`;

    if (elPunto) {
      elPunto.className = `rounded-circle d-inline-block ${
        prioridadLimpia === "alta" || prioridadLimpia === "critica"
          ? "bg-danger"
          : prioridadLimpia === "baja"
            ? "bg-success"
            : "bg-warning"
      }`;
    }
  }

  if (elEstado) {
    elEstado.textContent = datos.estado || "En Curso";
  }

  if (elFecha) {
    elFecha.textContent =
      formatearFechaEntrega(datos.fechaEntrega) ||
      datos.fechaEntrega ||
      "15 nov. 2026";
  }
}


// Leer: obtiene los miembros del equipo para asignarlos
async function cargarMiembrosProyecto() {
  const proyectoId = obtenerIdProyectoUrl();

  try {
    const res = await fetch(`${API_MIEMBROS}/proyecto/${proyectoId}`);

    if (res.ok) {
      const datos = await res.json();

      if (Array.isArray(datos)) {
        cacheMiembros = datos.map((reg) => {
          const u = reg.usuario || {};
          const primerNombre = u.nombre || reg.nombre || "Usuario";
          const apellido = u.apellido || u.apellidos || reg.apellido || "";

          return {
            id: reg.id,
            usuarioId: u.id || reg.usuarioId,
            projectId: reg.proyecto ? reg.proyecto.id : proyectoId,
            nombre: `${primerNombre} ${apellido}`.trim(),
            correo: u.correo || u.email || reg.correo || "",
            rol:
              reg.rol === "LIDER" || reg.rol === "Líder" ? "Líder" : "Miembro",
          };
        });

        return cacheMiembros;
      }
    }
  } catch (error) {
    console.error("Error al cargar miembros del proyecto:", error);
  }

  return cacheMiembros;
}


// Actualizar: cambia el estado de la tarea (Por hacer, En curso, Completada)
async function moverTarea(idTarea, nuevoEstado) {
  const tarea = cacheTareas.find((t) => Number(t.id) === Number(idTarea));
  const usuario = obtenerUsuarioActual();
  const esLider = verificarSiEsLider();

  let esMiTarea = false;

  if (tarea && usuario) {
    const miId = usuario.id;
    const miCorreo = (usuario.correo || usuario.email || "").toLowerCase();
    const miNombre = `${usuario.nombre || ""} ${usuario.apellido || ""}`
      .trim()
      .toLowerCase();

    if (tarea.asignado) {
      if (typeof tarea.asignado === "object") {
        const idAsig = tarea.asignado.id;
        const correoAsig = (
          tarea.asignado.correo ||
          tarea.asignado.email ||
          ""
        ).toLowerCase();
        const nomAsig =
          `${tarea.asignado.nombre || ""} ${tarea.asignado.apellido || ""}`
            .trim()
            .toLowerCase();

        if (miId && idAsig && Number(idAsig) === Number(miId)) {
          esMiTarea = true;
        }

        if (miCorreo && correoAsig && correoAsig === miCorreo) {
          esMiTarea = true;
        }

        if (
          nomAsig &&
          (nomAsig === miNombre ||
            nomAsig.includes(miNombre) ||
            miNombre.includes(nomAsig))
        ) {
          esMiTarea = true;
        }
      } else if (typeof tarea.asignado === "string") {
        const nomAsig = tarea.asignado.trim().toLowerCase();

        if (
          nomAsig &&
          (nomAsig === miNombre ||
            nomAsig.includes(miNombre) ||
            miNombre.includes(nomAsig))
        ) {
          esMiTarea = true;
        }
      }
    } else if (tarea.asignadoNombre) {
      const nomAsig = tarea.asignadoNombre.trim().toLowerCase();

      if (
        nomAsig &&
        (nomAsig === miNombre ||
          nomAsig.includes(miNombre) ||
          miNombre.includes(nomAsig))
      ) {
        esMiTarea = true;
      }
    }
  }

  if (!esMiTarea) {
    alert(
      "Solo el integrante responsable asignado a esta tarea puede cambiar su estado.",
    );
    return;
  }

  let estadoEnum = "POR_HACER";
  const st = (nuevoEstado || "").toLowerCase();

  if (st === "en-curso" || st === "en_curso") {
    estadoEnum = "EN_CURSO";
  } else if (st === "completada" || st === "completadas") {
    estadoEnum = "COMPLETADA";
  }

  try {
    await fetch(`${API_TAREAS}/${idTarea}/estado?nuevoEstado=${estadoEnum}`, {
      method: "PUT",
    });
  } catch (err) {
    console.error("Error al actualizar estado de la tarea:", err);
  }

  await renderizarTareasKanban();

  if (typeof window.renderizarTablaMiembros === "function") {
    await window.renderizarTablaMiembros();
  }
}


// Eliminar: borra una tarea si el usuario tiene permiso
async function eliminarTarea(idTarea) {
  const tarea = cacheTareas.find((t) => Number(t.id) === Number(idTarea));
  const usuario = obtenerUsuarioActual();
  const esLider = verificarSiEsLider();

  let esMiTarea = false;

  if (tarea && usuario) {
    const miId = usuario.id;
    const miCorreo = (usuario.correo || usuario.email || "").toLowerCase();
    const miNombre = `${usuario.nombre || ""} ${usuario.apellido || ""}`
      .trim()
      .toLowerCase();

    if (tarea.asignado) {
      if (typeof tarea.asignado === "object") {
        const idAsig = tarea.asignado.id;
        const correoAsig = (
          tarea.asignado.correo ||
          tarea.asignado.email ||
          ""
        ).toLowerCase();
        const nomAsig =
          `${tarea.asignado.nombre || ""} ${tarea.asignado.apellido || ""}`
            .trim()
            .toLowerCase();

        if (miId && idAsig && Number(idAsig) === Number(miId)) esMiTarea = true;

        if (miCorreo && correoAsig && correoAsig === miCorreo) esMiTarea = true;

        if (
          nomAsig &&
          (nomAsig === miNombre ||
            nomAsig.includes(miNombre) ||
            miNombre.includes(nomAsig))
        )
          esMiTarea = true;
      } else if (typeof tarea.asignado === "string") {
        const nomAsig = tarea.asignado.trim().toLowerCase();
        if (
          nomAsig &&
          (nomAsig === miNombre ||
            nomAsig.includes(miNombre) ||
            miNombre.includes(nomAsig))
        )
          esMiTarea = true;
      }
    } else if (tarea.asignadoNombre) {
      const nomAsig = tarea.asignadoNombre.trim().toLowerCase();
      if (
        nomAsig &&
        (nomAsig === miNombre ||
          nomAsig.includes(miNombre) ||
          miNombre.includes(nomAsig))
      )
        esMiTarea = true;
    }
  }

  if (!esLider && !esMiTarea) {
    alert(
      "Solo el responsable de la tarea o el líder del proyecto pueden eliminarla.",
    );
    return;
  }

  if (!confirm("¿Estás seguro de que deseas eliminar este entregable?")) return;

  try {
    await fetch(`${API_TAREAS}/${idTarea}`, { method: "DELETE" });
  } catch (err) {
    console.error("Error al eliminar la tarea:", err);
  }

  await renderizarTareasKanban();
  if (typeof window.renderizarTablaMiembros === "function") {
    await window.renderizarTablaMiembros();
  }
}

// Fecha de hoy en formato YYYY-MM-DD
function obtenerFechaHoy() {
  const ahora = new Date();
  const anio = ahora.getFullYear();
  const mes = String(ahora.getMonth() + 1).padStart(2, "0");
  const dia = String(ahora.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

// Formateamos la fecha para que se lea fácil en la tarjeta (ej: 24 nov.)
function formatearFechaEntrega(cadenaFecha) {
  if (!cadenaFecha) return "";
  try {
    const partes = cadenaFecha.split("-").map(Number);
    if (partes.length !== 3) return cadenaFecha;
    const fecha = new Date(partes[0], partes[1] - 1, partes[2]);
    return fecha.toLocaleDateString("es-ES", {
      day: "numeric",
      month: "short",
    });
  } catch (e) {
    return cadenaFecha;
  }
}

// Comprobamos si la fecha ya pasó para marcarla en rojo
function verificarFechaVencida(cadenaFecha) {
  if (!cadenaFecha) return false;
  try {
    const partes = cadenaFecha.split("-").map(Number);
    if (partes.length !== 3) return false;
    const limite = new Date(partes[0], partes[1] - 1, partes[2], 23, 59, 59);
    return limite < new Date();
  } catch (e) {
    return false;
  }
}

function escaparHtml(texto) {
  if (!texto) return "";
  const div = document.createElement("div");
  div.textContent = texto;
  return div.innerHTML;
}

// Generamos las dos iniciales del integrante para su círculo de avatar
function generarIniciales(nombre) {
  if (!nombre || nombre === "Equipo") return "EQ";
  const partes = nombre.trim().split(" ").filter(Boolean);
  if (partes.length >= 2) return (partes[0][0] + partes[1][0]).toUpperCase();
  if (partes[0].length >= 2) return partes[0].substring(0, 2).toUpperCase();
  return (partes[0][0] || "U").toUpperCase();
}

// Color de fondo para el avatar según el nombre
function obtenerColorAvatar(esUsuarioActualOLider = false) {
  return esUsuarioActualOLider ? "#118AB2" : "#64748b";
}

// Llenamos el selector de responsables con los miembros reales del equipo
function poblarSelectoresMiembros() {
  const miembros = obtenerMiembrosProyecto();
  const esLider = verificarSiEsLider();
  const usuario = obtenerUsuarioActual();
  const miNombre = usuario
    ? `${usuario.nombre || ""} ${usuario.apellido || usuario.apellidos || ""}`.trim() ||
      usuario.nombre
    : "Usuario";

  const selectModal = document.getElementById("selectResponsableTarea");
  const selectFiltro = document.getElementById("filtroIntegranteTablero");
  const grupoFiltros = document.querySelector(".filter-pill-group");
  const filtroPill = document.querySelector(".filter-select-pill");

  // Asignación en el modal de nueva tarea
  if (selectModal) {
    selectModal.innerHTML = "";
    if (miembros.length === 0) {
      const opt = document.createElement("option");
      opt.value = miNombre;
      opt.textContent = `${miNombre} (Tú)`;
      selectModal.appendChild(opt);
    } else {
      miembros.forEach((m) => {
        const opt = document.createElement("option");
        opt.value = m.nombre;
        opt.textContent = `${m.nombre} (${m.rol || "Miembro"})`;
        selectModal.appendChild(opt);
      });
    }
  }

  // Si es líder mostramos los filtros de miembros, si es colaborador los ocultamos
  if (!esLider) {
    if (grupoFiltros) grupoFiltros.classList.add("d-none");
    if (filtroPill) filtroPill.classList.add("d-none");
  } else {
    if (grupoFiltros) grupoFiltros.classList.remove("d-none");
    if (filtroPill) filtroPill.classList.remove("d-none");

    if (selectFiltro) {
      const actual = selectFiltro.value || filtroIntegranteActual;
      selectFiltro.innerHTML = `<option value="todos">Todos los miembros</option>`;
      miembros.forEach((m) => {
        const opt = document.createElement("option");
        opt.value = m.nombre;
        opt.textContent = m.nombre;
        selectFiltro.appendChild(opt);
      });
      selectFiltro.value = actual;
    }
  }
}

// Mensaje cuando una columna del Kanban no tiene tareas
function crearMensajeVacio(mensaje) {
  return `
    <div class="d-flex flex-column align-items-center justify-content-center text-center p-4 border border-dashed rounded-3 my-auto text-sub opacity-75" style="min-height: 150px;">
      <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="currentColor" class="bi bi-inbox mb-2 text-secondary opacity-50" viewBox="0 0 16 16">
        <path d="M4.98 4a.5.5 0 0 0-.39.188L1.54 8H6a.5.5 0 0 1 .5.5 1.5 1.5 0 1 0 3 0A.5.5 0 0 1 10 8h4.46l-3.05-3.812A.5.5 0 0 0 11.02 4zm-1.17-.437A1.5 1.5 0 0 1 4.98 3h6.04a1.5 1.5 0 0 1 1.17.563l3.7 4.625a1 1 0 0 1 .11.812l-1 4.5A1 1 0 0 1 14 14H2a1 1 0 0 1-.98-.813l-1-4.5a1 1 0 0 1 .11-.812zM2.08 9l.8 3.6A.5.5 0 0 0 3.36 13h9.28a.5.5 0 0 0 .48-.4l.8-3.6H10.8a2.5 2.5 0 0 1-4.6 0z"/>
      </svg>
      <span class="small fw-medium">${mensaje}</span>
    </div>
  `;
}

// Pintamos las tarjetas en las 3 columnas del tablero Kanban
async function renderizarTareasKanban() {
  const proyectoId = obtenerIdProyectoUrl();
  const todasLasTareas = await cargarTareas();

  const tareasProyecto = todasLasTareas.filter((t) => {
    const idProy = t.projectId || (t.proyecto && t.proyecto.id);
    return !idProy || Number(idProy) === Number(proyectoId);
  });

  const colPorHacer = document.getElementById("columnaPorHacer");
  const colEnCurso = document.getElementById("columnaEnCurso");
  const colCompletadas = document.getElementById("columnaCompletadas");

  if (!colPorHacer || !colEnCurso || !colCompletadas) return;

  colPorHacer.innerHTML = "";
  colEnCurso.innerHTML = "";
  colCompletadas.innerHTML = "";

  // Filtramos por el integrante seleccionado
  let filtradas = tareasProyecto;
  if (filtroIntegranteActual !== "todos") {
    filtradas = tareasProyecto.filter((t) => {
      let nomAsig = "";
      if (t.asignado && typeof t.asignado === "object") {
        nomAsig = `${t.asignado.nombre || ""} ${t.asignado.apellido || ""}`
          .trim()
          .toLowerCase();
      } else if (typeof t.asignado === "string") {
        nomAsig = t.asignado.toLowerCase();
      }
      const buscado = filtroIntegranteActual.toLowerCase();
      return nomAsig.includes(buscado) || buscado.includes(nomAsig);
    });
  }

  let conteoPorHacer = 0;
  let conteoEnCurso = 0;
  let conteoCompletadas = 0;

  filtradas.forEach((tarea) => {
    // 1. Color de prioridad
    const prioridad = (
      tarea.priority ||
      tarea.prioridad ||
      "media"
    ).toLowerCase();
    const mapaPrioridad = {
      baja: { clase: "bg-success-subtle text-success", label: "Baja" },
      media: { clase: "bg-warning-subtle text-warning", label: "Media" },
      alta: { clase: "bg-danger-subtle text-danger", label: "Alta" },
    };
    const infoPrioridad = mapaPrioridad[prioridad] || mapaPrioridad.media;

    // 2. Columna correspondiente según el estado
    let estado = "por-hacer";
    const estadoRaw = String(tarea.estado || "")
      .toLowerCase()
      .replace(/_/g, "-");
    if (estadoRaw === "en-curso" || estadoRaw === "encurso") {
      estado = "en-curso";
    } else if (
      estadoRaw === "completada" ||
      estadoRaw === "completado" ||
      tarea.completada ||
      tarea.completed
    ) {
      estado = "completada";
    }

    // 3. Responsable asignado (si no tiene, mostramos al líder para que no salga "EQ")
    let nombreAsignado = "";
    if (tarea.asignado) {
      if (
        typeof tarea.asignado === "string" &&
        tarea.asignado.trim() &&
        tarea.asignado.toLowerCase() !== "equipo"
      ) {
        nombreAsignado = tarea.asignado;
      } else if (typeof tarea.asignado === "object") {
        nombreAsignado =
          `${tarea.asignado.nombre || ""} ${tarea.asignado.apellido || ""}`.trim() ||
          tarea.asignado.nombre ||
          "";
      }
    } else if (tarea.asignadoNombre) {
      nombreAsignado = tarea.asignadoNombre;
    }

    const miembrosProyecto = obtenerMiembrosProyecto();
    if (!nombreAsignado || nombreAsignado.toLowerCase() === "equipo") {
      const lider = miembrosProyecto.find(
        (m) => m.rol === "Líder" || m.rol === "LIDER",
      );
      nombreAsignado =
        lider && lider.nombre ? lider.nombre : "Líder del Proyecto";
    }

    const iniciales = generarIniciales(nombreAsignado);
    const fechaLimite =
      tarea.fechaLimite || tarea.dueDate || tarea.fechaEntrega || "";
    const estaVencida =
      estado !== "completada" && verificarFechaVencida(fechaLimite);
    const fechaTexto = formatearFechaEntrega(fechaLimite);

    // Verificamos si el usuario actual puede cambiar el estado de esta tarea
    const usuarioActual = obtenerUsuarioActual();
    const esLider = verificarSiEsLider();
    let esMiTarea = false;

    if (usuarioActual) {
      const miId = usuarioActual.id;
      const miCorreo = (
        usuarioActual.correo ||
        usuarioActual.email ||
        ""
      ).toLowerCase();
      const miNombre =
        `${usuarioActual.nombre || ""} ${usuarioActual.apellido || ""}`
          .trim()
          .toLowerCase();

      if (tarea.asignado) {
        if (typeof tarea.asignado === "object") {
          const idAsig = tarea.asignado.id;
          const correoAsig = (
            tarea.asignado.correo ||
            tarea.asignado.email ||
            ""
          ).toLowerCase();
          const nomAsig =
            `${tarea.asignado.nombre || ""} ${tarea.asignado.apellido || ""}`
              .trim()
              .toLowerCase();
          if (miId && idAsig && Number(idAsig) === Number(miId))
            esMiTarea = true;
          if (miCorreo && correoAsig && correoAsig === miCorreo)
            esMiTarea = true;
          if (
            nomAsig &&
            (nomAsig === miNombre ||
              nomAsig.includes(miNombre) ||
              miNombre.includes(nomAsig))
          )
            esMiTarea = true;
        } else if (typeof tarea.asignado === "string") {
          const nomAsig = tarea.asignado.trim().toLowerCase();
          if (
            nomAsig &&
            (nomAsig === miNombre ||
              nomAsig.includes(miNombre) ||
              miNombre.includes(nomAsig))
          )
            esMiTarea = true;
        }
      } else if (tarea.asignadoNombre) {
        const nomAsig = tarea.asignadoNombre.trim().toLowerCase();
        if (
          nomAsig &&
          (nomAsig === miNombre ||
            nomAsig.includes(miNombre) ||
            miNombre.includes(nomAsig))
        )
          esMiTarea = true;
      }
    }

    const asignado =
      tarea.asignado && typeof tarea.asignado === "object"
        ? tarea.asignado
        : null;
    const idAsignado = asignado && (asignado.usuarioId || asignado.id);
    const correoAsignado = String(
      (asignado && (asignado.correo || asignado.email)) || "",
    ).toLowerCase();
    const nombreNormalizado = nombreAsignado.trim().toLowerCase();
    const miembroAsignado = miembrosProyecto.find((miembro) => {
      const idMiembro = miembro.usuarioId || miembro.id;
      const correoMiembro = String(
        miembro.correo || miembro.email || "",
      ).toLowerCase();
      const nombreMiembro = `${miembro.nombre || ""} ${miembro.apellido || miembro.apellidos || ""}`
        .trim()
        .toLowerCase();
      return (
        (idAsignado && idMiembro && Number(idAsignado) === Number(idMiembro)) ||
        (correoAsignado && correoMiembro === correoAsignado) ||
        nombreMiembro === nombreNormalizado ||
        String(miembro.nombre || "").trim().toLowerCase() ===
          nombreNormalizado
      );
    });
    const rolAsignado = String(
      (asignado && asignado.rol) || (miembroAsignado && miembroAsignado.rol) || "",
    );
    const esAsignadoLider =
      ["lider", "líder"].includes(rolAsignado.trim().toLowerCase()) ||
      nombreNormalizado === "líder del proyecto";
    const colorAvatar = obtenerColorAvatar(esMiTarea || esAsignadoLider);

    // Cada usuario solo puede cambiar el estado de su propia tarea asignada (el líder tampoco puede cambiar tareas de otros)
    const puedeCambiarEstado = esMiTarea;
    const puedeEliminar = esLider || esMiTarea;

    // 4. Opciones del menú de 3 puntos para mover la tarea (solo si es su tarea)
    let menuMover = "";
    if (puedeCambiarEstado) {
      if (estado !== "por-hacer") {
        menuMover += `<li><a class="dropdown-item" href="#" onclick="moverTarea(${tarea.id}, 'por-hacer'); return false;">Mover a Por Hacer</a></li>`;
      }
      if (estado !== "en-curso") {
        menuMover += `<li><a class="dropdown-item" href="#" onclick="moverTarea(${tarea.id}, 'en-curso'); return false;">Mover a En Curso</a></li>`;
      }
      if (estado !== "completada") {
        menuMover += `<li><a class="dropdown-item" href="#" onclick="moverTarea(${tarea.id}, 'completada'); return false;">Mover a Completada</a></li>`;
      }
    }

    // 5. Botón de acción rápida para avanzar con un solo clic (exclusivo para el asignado)
    let botonRapido = "";
    if (puedeCambiarEstado) {
      if (estado === "por-hacer") {
        botonRapido = `
          <button type="button" class="btn btn-sm btn-outline-primary rounded-3 py-0 px-2 fw-semibold" style="font-size: 0.73rem;" onclick="moverTarea(${tarea.id}, 'en-curso')" title="Iniciar tarea">
            Iniciar &rarr;
          </button>
        `;
      } else if (estado === "en-curso") {
        botonRapido = `
          <button type="button" class="btn btn-sm btn-outline-success rounded-3 py-0 px-2 fw-semibold" style="font-size: 0.73rem;" onclick="moverTarea(${tarea.id}, 'completada')" title="Marcar completada">
            &check; Finalizar
          </button>
        `;
      } else {
        botonRapido = `
          <span class="badge bg-success-subtle text-success rounded-pill fw-medium" style="font-size: 0.72rem;">
            &check; Lista
          </span>
        `;
      }
    } else {
      if (estado === "por-hacer") {
        botonRapido = `
          <span class="badge bg-light text-secondary border border-custom rounded-pill fw-medium" style="font-size: 0.72rem;" title="Asignada a ${escaparHtml(nombreAsignado)}">
            Pendiente
          </span>
        `;
      } else if (estado === "en-curso") {
        botonRapido = `
          <span class="badge bg-primary-subtle text-primary rounded-pill fw-medium" style="font-size: 0.72rem;" title="En progreso por ${escaparHtml(nombreAsignado)}">
            En curso
          </span>
        `;
      } else {
        botonRapido = `
          <span class="badge bg-success-subtle text-success rounded-pill fw-medium" style="font-size: 0.72rem;">
            &check; Lista
          </span>
        `;
      }
    }

    const tarjeta = document.createElement("div");
    tarjeta.className =
      "card card-tarea border-0 rounded-3 shadow-sm p-3 bg-white mb-2";
    tarjeta.innerHTML = `
      <div class="d-flex justify-content-between align-items-center gap-2 mb-2">
        <div class="d-flex align-items-center gap-1 flex-wrap">
          <span class="badge ${infoPrioridad.clase} rounded-pill px-2 py-1 small fw-semibold">
            ${infoPrioridad.label}
          </span>
          ${
            fechaTexto
              ? `<span class="badge ${estaVencida ? "bg-danger-subtle text-danger" : "bg-light text-sub border border-custom"} rounded-pill px-2 py-1 small fw-normal d-inline-flex align-items-center gap-1">
                  <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" fill="currentColor" class="bi bi-clock" viewBox="0 0 16 16">
                    <path d="M8 3.5a.5.5 0 0 0-1 0V9a.5.5 0 0 0 .252.434l3.5 2a.5.5 0 0 0 .496-.868L8 8.71z"/>
                    <path d="M8 16A8 8 0 1 0 8 0a8 8 0 0 0 0 16m7-8A7 7 0 1 1 1 8a7 7 0 0 1 14 0"/>
                  </svg>
                  <span>${escaparHtml(fechaTexto)}</span>
                </span>`
              : ""
          }
        </div>

        ${
          puedeCambiarEstado || puedeEliminar
            ? `<div class="dropdown">
                <button class="btn btn-sm btn-light border-0 p-1 lh-1 rounded-circle text-sub" type="button" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Opciones de entregable">
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="currentColor" class="bi bi-three-dots-vertical" viewBox="0 0 16 16">
                    <path d="M9.5 13a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0m0-5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0m0-5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0"/>
                  </svg>
                </button>
                <ul class="dropdown-menu dropdown-menu-end shadow-sm border-custom py-1 small">
                  ${menuMover}
                  ${puedeCambiarEstado && puedeEliminar ? '<li><hr class="dropdown-divider my-1"></li>' : ""}
                  ${puedeEliminar ? `<li><a class="dropdown-item text-danger" href="#" onclick="eliminarTarea(${tarea.id}); return false;">Eliminar tarea</a></li>` : ""}
                </ul>
              </div>`
            : ""
        }
      </div>

      <h6 class="fw-bold text-main mb-1 fs-6">${escaparHtml(tarea.title || tarea.titulo)}</h6>
      ${
        tarea.descripcion
          ? `<p class="text-sub small mb-3 line-clamp-2">${escaparHtml(tarea.descripcion)}</p>`
          : `<div class="mb-2"></div>`
      }

      <div class="d-flex align-items-center justify-content-between pt-2 border-top border-custom mt-auto">
        <div class="d-flex align-items-center gap-2 text-truncate" title="Asignado a: ${escaparHtml(nombreAsignado)}">
          <div class="rounded-circle text-white d-flex align-items-center justify-content-center fw-bold flex-shrink-0 shadow-xs" style="width: 24px; height: 24px; font-size: 0.68rem; background-color: ${colorAvatar};">
            ${iniciales}
          </div>
          <span class="small fw-semibold text-main text-truncate" style="max-width: 120px; font-size: 0.8rem;">
            ${escaparHtml(nombreAsignado)}
          </span>
        </div>
        <div>${botonRapido}</div>
      </div>
    `;

    if (estado === "por-hacer") {
      colPorHacer.appendChild(tarjeta);
      conteoPorHacer++;
    } else if (estado === "en-curso") {
      colEnCurso.appendChild(tarjeta);
      conteoEnCurso++;
    } else {
      colCompletadas.appendChild(tarjeta);
      conteoCompletadas++;
    }
  });

  // Mostramos el mensaje si la columna está vacía
  if (conteoPorHacer === 0)
    colPorHacer.innerHTML = crearMensajeVacio("Sin tareas por hacer");
  if (conteoEnCurso === 0)
    colEnCurso.innerHTML = crearMensajeVacio("Sin tareas en curso");
  if (conteoCompletadas === 0)
    colCompletadas.innerHTML = crearMensajeVacio("Sin tareas completadas");

  // Contadores de tareas y barra de progreso
  const badgePorHacer = document.getElementById("badgeContadorPorHacer");
  const badgeEnCurso = document.getElementById("badgeContadorEnCurso");
  const badgeCompletadas = document.getElementById("badgeContadorCompletadas");
  const elTotal = document.getElementById("contadorTotalTareas");

  if (badgePorHacer) badgePorHacer.textContent = conteoPorHacer;
  if (badgeEnCurso) badgeEnCurso.textContent = conteoEnCurso;
  if (badgeCompletadas) badgeCompletadas.textContent = conteoCompletadas;

  const totalTareas = tareasProyecto.length;
  if (elTotal) {
    elTotal.textContent =
      filtroIntegranteActual === "todos"
        ? `${totalTareas} ${totalTareas === 1 ? "tarea en total" : "tareas en total"}`
        : `${filtradas.length} de ${totalTareas} tareas (${filtroIntegranteActual})`;
  }

  const tareasListas = tareasProyecto.filter((t) => {
    const st = String(t.estado || "")
      .toLowerCase()
      .replace(/_/g, "-");
    return t.completada || t.completed || st === "completada";
  }).length;

  const porcentaje =
    totalTareas > 0 ? Math.round((tareasListas / totalTareas) * 100) : 0;
  const barraProgreso = document.getElementById("progressBarProyecto");
  const textoProgreso = document.getElementById("porcentajeProgreso");

  if (barraProgreso) barraProgreso.style.width = `${porcentaje}%`;
  if (textoProgreso) textoProgreso.textContent = `${porcentaje}%`;
}

// Botones de filtro: Todas, Mis tareas o selector de integrantes
function configurarFiltrosTablero() {
  const selectFiltro = document.getElementById("filtroIntegranteTablero");
  const btnMisTareas = document.getElementById("btnMisTareas");
  const btnTodas = document.getElementById("btnFiltroTodas");

  function alternarBotones(activo, inactivo) {
    if (activo) {
      activo.classList.add("active");
      activo.classList.remove("text-sub");
    }
    if (inactivo) {
      inactivo.classList.remove("active");
      inactivo.classList.add("text-sub");
    }
  }

  if (btnTodas) {
    btnTodas.addEventListener("click", () => {
      filtroIntegranteActual = "todos";
      alternarBotones(btnTodas, btnMisTareas);
      if (selectFiltro) selectFiltro.value = "todos";
      renderizarTareasKanban();
    });
  }

  if (btnMisTareas) {
    btnMisTareas.addEventListener("click", () => {
      const usuario = obtenerUsuarioActual();
      const miNombre = usuario
        ? `${usuario.nombre || ""} ${usuario.apellido || usuario.apellidos || ""}`.trim() ||
          usuario.nombre
        : "";

      if (!miNombre) return;
      filtroIntegranteActual = miNombre;
      alternarBotones(btnMisTareas, btnTodas);

      if (selectFiltro) {
        let encontrado = false;
        for (let opt of selectFiltro.options) {
          if (
            opt.value !== "todos" &&
            (opt.value.toLowerCase().includes(miNombre.toLowerCase()) ||
              miNombre.toLowerCase().includes(opt.value.toLowerCase()))
          ) {
            selectFiltro.value = opt.value;
            encontrado = true;
            break;
          }
        }
        if (!encontrado) selectFiltro.value = "todos";
      }

      renderizarTareasKanban();
    });
  }

  if (selectFiltro) {
    selectFiltro.addEventListener("change", (e) => {
      const valor = e.target.value;
      filtroIntegranteActual = valor;

      const usuario = obtenerUsuarioActual();
      const miNombre = usuario
        ? `${usuario.nombre || ""} ${usuario.apellido || usuario.apellidos || ""}`.trim() ||
          usuario.nombre
        : "";

      if (valor === "todos") {
        alternarBotones(btnTodas, btnMisTareas);
      } else if (
        miNombre &&
        (valor.toLowerCase().includes(miNombre.toLowerCase()) ||
          miNombre.toLowerCase().includes(valor.toLowerCase()))
      ) {
        alternarBotones(btnMisTareas, btnTodas);
      } else {
        if (btnTodas) {
          btnTodas.classList.remove("active");
          btnTodas.classList.add("text-sub");
        }
        if (btnMisTareas) {
          btnMisTareas.classList.remove("active");
          btnMisTareas.classList.add("text-sub");
        }
      }

      renderizarTareasKanban();
    });
  }
}

// Formulario para crear una tarea: bloquea fechas pasadas y asigna responsable
function configurarFormularioNuevaTarea() {
  const form = document.getElementById("formCrearTarea");
  if (!form) return;

  const modalEl = document.getElementById("modalCrearTarea");
  const inputFecha = document.getElementById("inputFechaLimiteTarea");

  const actualizarFechaMinima = () => {
    if (inputFecha) inputFecha.min = obtenerFechaHoy();
  };

  actualizarFechaMinima();

  if (inputFecha) {
    inputFecha.addEventListener("change", () => {
      const fechaPasada = inputFecha.value && inputFecha.value < obtenerFechaHoy();
      inputFecha.classList.toggle("is-invalid", Boolean(fechaPasada));
      if (!fechaPasada) return;

      inputFecha.focus();
    });
  }

  if (modalEl) {
    modalEl.addEventListener("show.bs.modal", () => {
      poblarSelectoresMiembros();
      actualizarFechaMinima();

      if (inputFecha && !inputFecha.value) {
        const proy = window.proyectoActual;
        const hoy = obtenerFechaHoy();
        if (proy && proy.fechaEntrega && proy.fechaEntrega >= hoy) {
          inputFecha.value = proy.fechaEntrega;
        } else {
          const sugerida = new Date();
          sugerida.setDate(sugerida.getDate() + 7);
          const anio = sugerida.getFullYear();
          const mes = String(sugerida.getMonth() + 1).padStart(2, "0");
          const dia = String(sugerida.getDate()).padStart(2, "0");
          inputFecha.value = `${anio}-${mes}-${dia}`;
        }
      }
    });
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const inputTitulo = document.getElementById("inputTituloTarea");
    const inputFechaLimite = document.getElementById("inputFechaLimiteTarea");
    const selectPrioridad = document.getElementById("selectPrioridadTarea");
    const selectResponsable = document.getElementById("selectResponsableTarea");
    const textareaDesc = document.getElementById("textareaDescripcionTarea");

    const titulo = inputTitulo ? inputTitulo.value.trim() : "";
    if (!titulo) return;

    const fechaSeleccionada = inputFechaLimite ? inputFechaLimite.value : "";
    const hoy = obtenerFechaHoy();

    if (!fechaSeleccionada) {
      alert("Por favor selecciona una fecha de entrega.");
      return;
    }

    if (fechaSeleccionada < hoy) {
      alert("La fecha de entrega debe ser de hoy en adelante.");
      if (inputFechaLimite) inputFechaLimite.focus();
      return;
    }

    const proyectoId = obtenerIdProyectoUrl();
    let prioridad = selectPrioridad
      ? selectPrioridad.value.toUpperCase()
      : "MEDIA";
    if (prioridad === "CRITICA") prioridad = "ALTA";
    if (!["ALTA", "MEDIA", "BAJA"].includes(prioridad)) prioridad = "MEDIA";

    const ahora = new Date();
    const creacionIso = new Date(
      ahora.getTime() - ahora.getTimezoneOffset() * 60000,
    )
      .toISOString()
      .slice(0, 19);

    const nombreResp = selectResponsable ? selectResponsable.value : "";
    const miembros = obtenerMiembrosProyecto();
    const miembro = miembros.find((m) => m.nombre === nombreResp);
    const idUsuarioAsignado =
      miembro && miembro.usuarioId
        ? miembro.usuarioId
        : obtenerUsuarioActual()?.id || 1;

    const nuevaTareaDto = {
      proyecto: { id: proyectoId },
      projectId: proyectoId,
      titulo: titulo,
      descripcion: textareaDesc ? textareaDesc.value.trim() : "",
      prioridad: prioridad,
      estado: "POR_HACER",
      fechaLimite: fechaSeleccionada,
      fechaCreacion: creacionIso,
      completada: false,
      asignado: { id: idUsuarioAsignado },
    };

    try {
      await crearTareaApi(nuevaTareaDto, proyectoId);

      await renderizarTareasKanban();
      if (typeof window.renderizarTablaMiembros === "function") {
        await window.renderizarTablaMiembros();
      }

      form.reset();

      if (modalEl && window.bootstrap) {
        bootstrap.Modal.getOrCreateInstance(modalEl).hide();
      }
    } catch (err) {
      console.error("Error al conectar con Spring Boot:", err);
      alert("No se pudo conectar con el servidor Spring Boot.");
    }
  });
}

// Inicialización al cargar la página de tareas
document.addEventListener("DOMContentLoaded", async () => {
  configurarFormularioNuevaTarea();

  const usuario = obtenerUsuarioActual();
  if (usuario) {
    const primerNombre = (usuario.nombre || "Usuario").trim().split(" ")[0];
    const apellidos = usuario.apellido || usuario.apellidos || "";
    const nombreCompleto =
      `${primerNombre} ${apellidos}`.trim() || primerNombre;
    const iniciales = obtenerInicialesUsuario(usuario);

    const elNombre = document.getElementById("nombreUsuarioSidebar");
    const elAvatar = document.getElementById("avatarUsuario");
    const elAvatarIniciales = document.getElementById("sidebarAvatarIniciales");

    // Ponemos el nombre en el sidebar
    if (elNombre) {
      elNombre.textContent = primerNombre;
      elNombre.title = nombreCompleto;
    }

    // Si existe imagen de avatar (ui-avatars con iniciales directas)
    if (elAvatar) {
      elAvatar.src = `https://ui-avatars.com/api/?background=118ab2&color=fff&name=${encodeURIComponent(iniciales)}`;
      elAvatar.alt = nombreCompleto;
    }

    // Si existe círculo de iniciales
    if (elAvatarIniciales) {
      elAvatarIniciales.textContent = iniciales;
      elAvatarIniciales.style.backgroundColor = "#118ab2";
      elAvatarIniciales.style.color = "#ffffff";
    }
  }

  await cargarInfoProyecto();
  await cargarMiembrosProyecto();
  const esLider = verificarSiEsLider();
  document
    .querySelectorAll('[data-bs-target="#modalCrearTarea"]')
    .forEach((boton) => boton.classList.toggle("d-none", !esLider));
  poblarSelectoresMiembros();
  configurarFiltrosTablero();
  await renderizarTareasKanban();
});

window.moverTarea = moverTarea;
window.eliminarTarea = eliminarTarea;
window.renderTareasKanban = renderizarTareasKanban;
window.poblarSelectoresMiembrosTareas = poblarSelectoresMiembros;
window.getURLProjectId = obtenerIdProyectoUrl;
window.obtenerIdProyectoUrl = obtenerIdProyectoUrl;
window.loadTasks = cargarTareas;
window.cargarTareas = cargarTareas;
