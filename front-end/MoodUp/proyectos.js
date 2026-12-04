var API_BASE = window.API_BASE_URL || "http://localhost:8080/api";
var API_PROYECTOS = window.API_PROYECTOS || `${API_BASE}/proyectos`;
var API_TAREAS = window.API_TAREAS || `${API_BASE}/tareas`;
var API_MIEMBROS = window.API_MIEMBROS || `${API_BASE}/miembros`;
var CLAVE_ALMACENAMIENTO_USUARIO =
  window.CLAVE_ALMACENAMIENTO_USUARIO || "moodup_user";

let proyectoAEliminarId = null;

// 1. Verificamos si hay sesión iniciada, si no va al login
function obtenerUsuarioAutenticado() {
  const datosUsuarioRaw = localStorage.getItem("moodup_user");
  if (!datosUsuarioRaw) {
    window.location.href = "login.html";
    return null;
  }
  try {
    return JSON.parse(datosUsuarioRaw);
  } catch (error) {
    window.location.href = "login.html";
    return null;
  }
}

// Alias para obtener el usuario activo
function obtenerUsuarioActual() {
  return obtenerUsuarioAutenticado();
}

// Cierra la sesión activa borrando el localStorage
function manejarCierreSesion(evento) {
  if (evento) evento.preventDefault();
  localStorage.removeItem("moodup_user");
  window.location.href = "login.html";
}

// Crear: guarda un nuevo proyecto (el backend vincula al creador como líder)
async function crearProyectoApi(datosNuevoProyecto) {
  const respuesta = await fetch(API_PROYECTOS, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(datosNuevoProyecto),
  });

  if (!respuesta.ok) {
    throw new Error(`Error HTTP ${respuesta.status}`);
  }

  return await respuesta.json();
}

// Leer: obtiene los proyectos donde participa el usuario actual
async function cargarProyectos() {
  const usuario = obtenerUsuarioAutenticado();

  if (!usuario) {
    return [];
  }

  try {
    const respuesta = await fetch(API_PROYECTOS);

    if (!respuesta.ok) {
      throw new Error(`Error HTTP ${respuesta.status}`);
    }

    const todos = await respuesta.json();

    if (!Array.isArray(todos)) {
      return [];
    }

    // Filtramos para mostrar únicamente proyectos donde el usuario es integrante
    const proyectosUsuario = await Promise.all(
      todos.map(async (proyecto) => {
        try {
          const resMiembros = await fetch(
            `${API_MIEMBROS}/proyecto/${proyecto.id}`,
          );

          if (resMiembros.ok) {
            const miembros = await resMiembros.json();

            if (Array.isArray(miembros)) {
              const pertenece = miembros.some((m) => {
                const u = m.usuario || {};

                const coincideId =
                  usuario.id && Number(u.id) === Number(usuario.id);

                const coincideCorreo =
                  usuario.correo &&
                  (u.correo || "").toLowerCase() ===
                    (usuario.correo || "").toLowerCase();

                const coincideEmail =
                  usuario.email &&
                  (u.correo || u.email || "").toLowerCase() ===
                    (usuario.email || "").toLowerCase();

                return coincideId || coincideCorreo || coincideEmail;
              });

              if (pertenece) {
                return proyecto;
              }
            }
          }
        } catch (e) {
          console.error("Error al verificar integrantes del proyecto:", e);
        }

        return null;
      }),
    );

    return proyectosUsuario.filter(Boolean);
  } catch (error) {
    console.error("Error al cargar proyectos desde Spring Boot:", error);
    return [];
  }
}

// Leer: obtiene las tareas del proyecto para calcular el avance
async function cargarTareasProyecto(idProyecto) {
  try {
    const respuesta = await fetch(`${API_TAREAS}/proyecto/${idProyecto}`);

    if (!respuesta.ok) {
      return [];
    }

    return await respuesta.json();
  } catch (error) {
    return [];
  }
}

// Leer: obtiene los miembros del proyecto para mostrar sus iniciales
async function cargarMiembrosProyecto(idProyecto) {
  try {
    const respuesta = await fetch(`${API_MIEMBROS}/proyecto/${idProyecto}`);

    if (!respuesta.ok) {
      return [];
    }

    return await respuesta.json();
  } catch (error) {
    return [];
  }
}

// Eliminar: borra un proyecto por su id
async function eliminarProyecto(idProyecto) {
  try {
    const respuesta = await fetch(`${API_PROYECTOS}/${idProyecto}`, {
      method: "DELETE",
    });

    if (!respuesta.ok) {
      throw new Error("Error al eliminar");
    }

    await renderizarCatalogoProyectos();
  } catch (error) {
    console.error("Error al eliminar proyecto:", error);
    alert("No se pudo eliminar el proyecto en la base de datos.");
  }
}

// Funciones para la interfaz y renderizado

// 3. Formato de textos y fechas legibles
function escaparHtml(cadena) {
  if (!cadena) return "";
  const contenedor = document.createElement("div");
  contenedor.textContent = cadena;
  return contenedor.innerHTML;
}

function obtenerFechaHoyLocal() {
  const fecha = new Date();
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

// Convierte 2026-10-30 en "30 oct. 2026"
function formatearFechaHumana(fechaTexto) {
  if (!fechaTexto) return "Sin fecha";
  try {
    const partes = fechaTexto.split("-");
    if (partes.length === 3) {
      const meses = [
        "ene",
        "feb",
        "mar",
        "abr",
        "may",
        "jun",
        "jul",
        "ago",
        "sep",
        "oct",
        "nov",
        "dic",
      ];
      const dia = parseInt(partes[2], 10);
      const indiceMes = parseInt(partes[1], 10) - 1;
      const anio = partes[0];
      if (indiceMes >= 0 && indiceMes < 12) {
        return `${dia} ${meses[indiceMes]}. ${anio}`;
      }
    }
    return fechaTexto;
  } catch (e) {
    return fechaTexto;
  }
}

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

// 4. Mostramos el nombre y el avatar con iniciales en el sidebar
function renderizarEncabezadoUsuario(usuario) {
  const elementoNombreSidebar =
    document.getElementById("sidebarNombreUsuario") ||
    document.getElementById("nombreUsuarioSidebar");
  const elementoCorreoSidebar = document.getElementById("sidebarCorreoUsuario");
  const elementoAvatar = document.getElementById("avatarUsuario");
  const elementoAvatarIniciales = document.getElementById(
    "sidebarAvatarIniciales",
  );

  const primerNombre = usuario.nombre ? usuario.nombre.trim() : "Usuario";
  const apellidos = usuario.apellido || usuario.apellidos || "";
  const nombreCompleto = `${primerNombre} ${apellidos}`.trim() || primerNombre;
  const iniciales = obtenerInicialesUsuario(usuario);

  if (elementoNombreSidebar) {
    elementoNombreSidebar.textContent = primerNombre;
    elementoNombreSidebar.title = nombreCompleto;
  }
  if (elementoCorreoSidebar && usuario.correo) {
    elementoCorreoSidebar.textContent = usuario.correo;
  }

  if (elementoAvatar) {
    elementoAvatar.src = `https://ui-avatars.com/api/?background=118ab2&color=fff&name=${encodeURIComponent(iniciales)}`;
    elementoAvatar.alt = nombreCompleto;
  }

  if (elementoAvatarIniciales) {
    elementoAvatarIniciales.textContent = iniciales;
    elementoAvatarIniciales.style.backgroundColor = "#118ab2";
    elementoAvatarIniciales.style.color = "#ffffff";
  }
}

// 5. Mostramos todas las tarjetas de proyectos con sus filtros
async function renderizarCatalogoProyectos() {
  const contenedorGrid = document.getElementById("gridProyectos");
  const elementoEstadoVacio = document.getElementById("emptyStateProyectos");
  const insigniaContador = document.getElementById("badgeContadorProyectos");

  if (!contenedorGrid) return;

  const campoBusqueda = document.getElementById("inputBuscarProyecto");
  const selectorPrioridad = document.getElementById("selectFiltroPrioridad");

  const terminoBusqueda = campoBusqueda
    ? campoBusqueda.value.trim().toLowerCase()
    : "";
  const prioridadSeleccionada = selectorPrioridad
    ? selectorPrioridad.value
    : "todas";

  // Traemos los proyectos desde el servidor
  const todosLosProyectos = await cargarProyectos();

  // Filtramos por texto escrito o nivel de prioridad
  const proyectosFiltrados = todosLosProyectos.filter((proyecto) => {
    const nombre = (proyecto.nombre || "").toLowerCase();
    const curso = (proyecto.curso || proyecto.materia || "").toLowerCase();
    const coincideBusqueda =
      nombre.includes(terminoBusqueda) || curso.includes(terminoBusqueda);
    const coincidePrioridad =
      prioridadSeleccionada === "todas" ||
      (proyecto.prioridad || "media").toLowerCase() ===
        prioridadSeleccionada.toLowerCase();
    return coincideBusqueda && coincidePrioridad;
  });

  if (insigniaContador) {
    const total = proyectosFiltrados.length;
    insigniaContador.textContent = `${total} ${total === 1 ? "activo" : "activos"}`;
  }

  contenedorGrid
    .querySelectorAll(".proyecto-card-col")
    .forEach((tarjeta) => tarjeta.remove());

  if (proyectosFiltrados.length === 0) {
    if (elementoEstadoVacio) elementoEstadoVacio.classList.remove("d-none");
    return;
  }

  if (elementoEstadoVacio) elementoEstadoVacio.classList.add("d-none");

  const paletaColoresAvatares = [
    "#118AB2",
    "#06D6A0",
    "#FFD166",
    "#EF476F",
    "#073B4C",
  ];

  // Calculamos el avance de tareas y los integrantes de cada proyecto
  const promesasTarjetas = proyectosFiltrados.map(async (proyecto) => {
    const tareasProyecto = await cargarTareasProyecto(proyecto.id);
    const miembrosProyecto = await cargarMiembrosProyecto(proyecto.id);

    const totalTareas = tareasProyecto.length;
    const tareasCompletadas = tareasProyecto.filter(
      (t) =>
        t.completada ||
        String(t.estado || "")
          .toLowerCase()
          .replace(/_/g, "-") === "completada",
    ).length;

    const porcentajeProgreso =
      totalTareas > 0 ? Math.round((tareasCompletadas / totalTareas) * 100) : 0;

    const prioridad = (proyecto.prioridad || "media").toLowerCase();
    const clasePuntoPrioridad =
      prioridad === "alta"
        ? "bg-danger"
        : prioridad === "baja"
          ? "bg-success"
          : "bg-warning";

    const nombreCurso = proyecto.curso || proyecto.materia || "General";
    const fechaEntregaHumana = formatearFechaHumana(proyecto.fechaEntrega);

    // Mostramos los círculos de los primeros 3 miembros con sus iniciales
    let htmlAvatares = "";
    if (miembrosProyecto.length > 0) {
      htmlAvatares = `<div class="d-inline-flex align-items-center ms-2">`;
      miembrosProyecto.slice(0, 3).forEach((miembro, indice) => {
        const u = miembro.usuario || miembro;
        const nombreM = u.nombre || "U";
        const iniciales = nombreM
          .trim()
          .split(" ")
          .map((pal) => pal[0])
          .join("")
          .substring(0, 2)
          .toUpperCase();

        const color =
          paletaColoresAvatares[indice % paletaColoresAvatares.length];

        htmlAvatares += `
          <div 
            class="rounded-circle text-white d-flex align-items-center justify-content-center fw-bold border border-2 border-white shadow-xs"
            style="width: 24px; height: 24px; font-size: 0.65rem; background-color: ${color}; margin-left: ${indice === 0 ? "0" : "-6px"}; z-index: ${5 - indice};"
            title="${escaparHtml(nombreM)} (${escaparHtml(miembro.rol || "Miembro")})"
          >
            ${iniciales}
          </div>
        `;
      });
      if (miembrosProyecto.length > 3) {
        htmlAvatares += `
          <div 
            class="rounded-circle bg-light text-main border border-2 border-white d-flex align-items-center justify-content-center fw-bold shadow-xs"
            style="width: 24px; height: 24px; font-size: 0.62rem; margin-left: -6px; z-index: 1;"
          >
            +${miembrosProyecto.length - 3}
          </div>
        `;
      }
      htmlAvatares += `</div>`;
    }

    const textoProgreso =
      totalTareas > 0
        ? `${tareasCompletadas} de ${totalTareas} entregables listos`
        : "Sin entregables asignados";

    const fechaSuspension = proyecto.suspendidoHasta
      ? new Date(proyecto.suspendidoHasta)
      : null;
    const estaSuspendidoTemporal = Boolean(
      fechaSuspension &&
      !isNaN(fechaSuspension.getTime()) &&
      fechaSuspension > new Date(),
    );
    const estaBloqueado = proyecto.activo === false && !estaSuspendidoTemporal;

    const badgeModeracion = estaSuspendidoTemporal
      ? `<span class="badge bg-danger-subtle text-danger rounded-pill fw-semibold flex-shrink-0">Suspendido</span>`
      : estaBloqueado
        ? `<span class="badge bg-danger-subtle text-danger rounded-pill fw-semibold flex-shrink-0">Bloqueado</span>`
        : "";

    return `
    <div class="col-12 col-md-6 col-xl-4 proyecto-card-col">
      <div class="card h-100 border-0 rounded-3 shadow-sm bg-white p-4 d-flex flex-column justify-content-between">
        <div>
          <div class="d-flex align-items-center justify-content-between gap-2 mb-2">
            <span class="text-sub small text-uppercase tracking-wider fw-semibold" style="font-size: 0.72rem; letter-spacing: 0.05em;">
              ${escaparHtml(nombreCurso)}
            </span>
            <span class="d-inline-flex align-items-center gap-1 small text-sub" style="font-size: 0.78rem;">
              <span class="rounded-circle ${clasePuntoPrioridad} d-inline-block" style="width: 7px; height: 7px;"></span>
              Prioridad ${escaparHtml(prioridad.charAt(0).toUpperCase() + prioridad.slice(1))}
            </span>
          </div>

          <div class="d-flex align-items-start justify-content-between gap-2 mb-2">
            <h5 class="fw-bold text-main mb-0">${escaparHtml(proyecto.nombre)}</h5>
            ${badgeModeracion}
          </div>
          <p class="text-sub small mb-3 text-truncate" style="min-height: 20px;">
            ${proyecto.descripcion ? escaparHtml(proyecto.descripcion) : '<span class="fst-italic opacity-75">Sin descripción añadida</span>'}
          </p>

          <div class="mb-3">
            <div class="d-flex justify-content-between align-items-center small mb-1">
              <span class="text-sub fw-medium" style="font-size: 0.78rem;">${textoProgreso}</span>
              <span class="fw-bold text-main" style="font-size: 0.8rem;">${porcentajeProgreso}%</span>
            </div>
            <div class="progress bg-light" style="height: 6px;" role="progressbar" aria-valuenow="${porcentajeProgreso}" aria-valuemin="0" aria-valuemax="100">
              <div class="progress-bar bg-brand" style="width: ${porcentajeProgreso}%;"></div>
            </div>
          </div>
        </div>

        <div class="pt-3 border-top border-custom d-flex align-items-center justify-content-between gap-2">
          <div class="d-flex align-items-center">
            <span class="text-sub small d-flex align-items-center gap-1" style="font-size: 0.8rem;">
              <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" fill="currentColor" class="bi bi-calendar3 text-brand" viewBox="0 0 16 16">
                <path d="M14 0H2a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V2a2 2 0 0 0-2-2M1 3.857C1 3.384 1.448 3 2 3h12c.552 0 1 .384 1 .857v10.286c0 .473-.448.857-1 .857H2c-.552 0-1-.384-1-.857z"/>
                <path d="M6.5 7a1 1 0 1 0 0-2 1 1 0 0 0 0 2m3 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2m3 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2m-9 3a1 1 0 1 0 0-2 1 1 0 0 0 0 2m3 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2m3 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2m-9 3a1 1 0 1 0 0-2 1 1 0 0 0 0 2m3 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2m3 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2"/>
              </svg>
              ${fechaEntregaHumana}
            </span>
            ${htmlAvatares}
          </div>

          <div class="d-flex align-items-center gap-2">
            <a href="proyecto-detalle.html?id=${proyecto.id}" class="btn btn-moodup-secondary text-decoration-none d-inline-flex align-items-center">
              Ingresar
            </a>
            <button 
              type="button" 
              class="btn btn-sm btn-light border-0 hover-danger rounded-circle p-2 lh-1" 
              onclick="solicitarEliminarProyecto(${proyecto.id}, '${escaparHtml(proyecto.nombre)}')" 
              title="Eliminar proyecto"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" fill="currentColor" class="bi bi-trash3" viewBox="0 0 16 16">
                <path d="M6.5 1h3a.5.5 0 0 1 .5.5v1H6v-1a.5.5 0 0 1 .5-.5M11 2.5v-1A1.5 1.5 0 0 0 9.5 0h-3A1.5 1.5 0 0 0 5 1.5v1H1.5a.5.5 0 0 0 0 1h.538l.853 10.66A2 2 0 0 0 4.885 16h6.23a2 2 0 0 0 1.994-1.84l.853-10.66h.538a.5.5 0 0 0 0-1zm1.958 1-.846 10.58a1 1 0 0 1-.997.92h-6.23a1 1 0 0 1-.997-.92L3.042 3.5zm-7.487 1a.5.5 0 0 1 .528.47l.5 8.5a.5.5 0 0 1-.998.06L5 5.03a.5.5 0 0 1 .47-.53Zm5.058 0a.5.5 0 0 1 .47.53l-.5 8.5a.5.5 0 1 1-.998-.06l.5-8.5a.5.5 0 0 1 .528-.47M8 4.5a.5.5 0 0 1 .5.5v8.5a.5.5 0 0 1-1 0V5a.5.5 0 0 1 .5-.5"/>
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
  });

  const resultadosTarjetas = await Promise.all(promesasTarjetas);
  let htmlTarjetas = resultadosTarjetas.join("");

  // Tarjeta vacía con borde punteado para crear nuevo proyecto
  if (!terminoBusqueda && prioridadSeleccionada === "todas") {
    htmlTarjetas += `
      <div class="col-12 col-md-6 col-xl-4 proyecto-card-col">
        <div 
          class="card h-100 rounded-3 p-4 d-flex flex-column align-items-center justify-content-center text-center bg-transparent card-nuevo-proyecto-dashed"
          role="button"
          data-bs-toggle="modal"
          data-bs-target="#nuevoProyectoModal"
          style="min-height: 220px; cursor: pointer;"
        >
          <div class="rounded-circle p-3 mb-3 d-flex align-items-center justify-content-center" style="background-color: rgba(17, 138, 178, 0.08); width: 48px; height: 48px;">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" class="bi bi-plus-lg text-brand" viewBox="0 0 16 16">
              <path fill-rule="evenodd" d="M8 2a.5.5 0 0 1 .5.5v5h5a.5.5 0 0 1 0 1h-5v5a.5.5 0 0 1-1 0v-5h-5a.5.5 0 0 1 0-1h5v-5A.5.5 0 0 1 8 2"/>
            </svg>
          </div>
          <span class="fw-bold text-main fs-6 mb-1">Nuevo Proyecto</span>
          <span class="text-sub small" style="font-size: 0.8rem;">Organiza entregables y metas con tu equipo</span>
        </div>
      </div>
    `;
  }

  contenedorGrid.insertAdjacentHTML("beforeend", htmlTarjetas);
}

// 6. Abre el modal de confirmación antes de eliminar el proyecto
window.solicitarEliminarProyecto = function (id, nombre) {
  proyectoAEliminarId = id;
  const textoModal = document.getElementById("textoConfirmacionEliminar");
  if (textoModal) {
    textoModal.innerHTML = `¿Estás seguro de que deseas eliminar el proyecto <strong>${nombre}</strong>?`;
  }

  const modalEl = document.getElementById("modalEliminarProyecto");

  if (modalEl && window.bootstrap) {
    const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    modal.show();
  }
};

function configurarConfirmacionEliminar() {
  const botonConfirmar = document.getElementById(
    "btnConfirmarEliminarProyecto",
  );
  if (!botonConfirmar) return;

  botonConfirmar.addEventListener("click", async () => {
    if (proyectoAEliminarId) {
      await eliminarProyecto(proyectoAEliminarId);
      proyectoAEliminarId = null;
      const modalEl = document.getElementById("modalEliminarProyecto");
      const modal = bootstrap.Modal.getInstance(modalEl);
      if (modal) modal.hide();
    }
  });
}

// 7. Formulario para guardar un proyecto y vincular al creador como líder
function configurarFormularioProyecto() {
  const formulario = document.getElementById("formNuevoProyecto");
  const campoFecha = document.getElementById("fechaEntregaProyecto");
  const modalEl = document.getElementById("nuevoProyectoModal");
  const toastEl = document.getElementById("creacionProyecto");

  // La fecha mínima de entrega debe ser hoy en adelante
  if (campoFecha) {
    campoFecha.min = obtenerFechaHoyLocal();
  }

  if (modalEl) {
    modalEl.addEventListener("show.bs.modal", () => {
      if (campoFecha) {
        campoFecha.min = obtenerFechaHoyLocal();
      }
    });
  }

  if (!formulario) return;

  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();

    const nombre = document.getElementById("nombreProyecto")?.value.trim();
    const curso = (
      document.getElementById("materiaProyecto")?.value ||
      document.getElementById("cursoProyecto")?.value ||
      ""
    ).trim();
    const fechaEntrega = document.getElementById("fechaEntregaProyecto")?.value;
    const prioridad = document.getElementById("prioridadProyecto")?.value;
    const descripcion =
      document.getElementById("descripcionProyecto")?.value.trim() || "";

    if (!nombre || !fechaEntrega || !prioridad) return;

    if (fechaEntrega < obtenerFechaHoyLocal()) {
      alert(
        "La fecha de entrega debe ser de hoy para adelante. No se permiten fechas pasadas.",
      );
      if (campoFecha) campoFecha.focus();
      return;
    }

    const fechaActual = new Date();
    const fechaCreacionISO = new Date(
      fechaActual.getTime() - fechaActual.getTimezoneOffset() * 60000,
    )
      .toISOString()
      .slice(0, 19);

    const datosNuevoProyecto = {
      nombre,
      curso: curso || "General",
      fechaEntrega,
      prioridad: prioridad.toUpperCase(),
      descripcion,
      fechaCreacion: fechaCreacionISO,
    };

    try {
      await crearProyectoApi(datosNuevoProyecto);

      formulario.reset();

      if (modalEl && window.bootstrap) {
        const modalInstance =
          bootstrap.Modal.getInstance(modalEl) ||
          bootstrap.Modal.getOrCreateInstance(modalEl);
        if (modalInstance) modalInstance.hide();
      }

      if (toastEl && window.bootstrap) {
        const toast = new bootstrap.Toast(toastEl);
        toast.show();
      }

      await renderizarCatalogoProyectos();
    } catch (error) {
      console.error("Error al conectar con Spring Boot:", error);
      alert("No se pudo conectar con el servidor.");
    }
  });
}

// Escuchamos el buscador y el selector de prioridad
function configurarFiltros() {
  const campoBusqueda = document.getElementById("inputBuscarProyecto");
  const selectorPrioridad = document.getElementById("selectFiltroPrioridad");

  if (campoBusqueda)
    campoBusqueda.addEventListener("input", renderizarCatalogoProyectos);
  if (selectorPrioridad)
    selectorPrioridad.addEventListener("change", renderizarCatalogoProyectos);
}

// 8. Inicialización de la página de proyectos
document.addEventListener("DOMContentLoaded", async () => {
  const usuario = obtenerUsuarioAutenticado();
  if (!usuario) return;

  renderizarEncabezadoUsuario(usuario);
  await renderizarCatalogoProyectos();
  configurarFormularioProyecto();
  configurarFiltros();
  configurarConfirmacionEliminar();

  const botonCerrarSesion = document.getElementById("btnCerrarSesion");
  if (botonCerrarSesion) {
    botonCerrarSesion.addEventListener("click", manejarCierreSesion);
  }
});

// Compatibilidad retroactiva
window.getAuthenticatedUser = obtenerUsuarioAutenticado;
window.handleLogout = manejarCierreSesion;
window.loadProjects = cargarProyectos;
window.loadProjectTasks = cargarTareasProyecto;
window.loadProjectMembers = cargarMiembrosProyecto;
window.deleteProject = eliminarProyecto;
window.renderProjectsCatalog = renderizarCatalogoProyectos;
