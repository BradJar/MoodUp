var API_BASE = window.API_BASE_URL || "http://localhost:8080/api";
var API_PROYECTOS = window.API_PROYECTOS || `${API_BASE}/proyectos`;
var API_TAREAS = window.API_TAREAS || `${API_BASE}/tareas`;
var API_EMOCIONES = window.API_EMOCIONES || `${API_BASE}/emociones`;
var API_MIEMBROS = window.API_MIEMBROS || `${API_BASE}/miembros`;

var CLAVE_ALMACENAMIENTO_USUARIO = "moodup_user";

// Trae los datos del usuario en sesión o lo redirige al login
function obtenerUsuarioAutenticado() {
  const usuarioRaw = localStorage.getItem(CLAVE_ALMACENAMIENTO_USUARIO);
  if (!usuarioRaw) {
    window.location.href = "login.html";
    return null;
  }
  try {
    return JSON.parse(usuarioRaw);
  } catch (error) {
    window.location.href = "login.html";
    return null;
  }
}

// Alias para obtener el usuario activo
function obtenerUsuarioActual() {
  return obtenerUsuarioAutenticado();
}

// Cierra la sesión activa
function manejarCierreSesion(evento) {
  if (evento) evento.preventDefault();
  localStorage.removeItem(CLAVE_ALMACENAMIENTO_USUARIO);
  window.location.href = "login.html";
}



// Crear: guarda un nuevo proyecto (el backend vincula al creador como líder)
async function crearProyectoDashboardApi(datosNuevoProyecto) {
  const respuesta = await fetch(API_PROYECTOS, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(datosNuevoProyecto),
  });

  if (!respuesta.ok) {
    throw new Error("Error al guardar proyecto en la base de datos.");
  }

  return await respuesta.json();
}


// Actualizar: marca una tarea como completada en la base de datos
async function completarTarea(idTarea) {
  try {
    await fetch(`${API_TAREAS}/${idTarea}/estado?nuevoEstado=COMPLETADA`, {
      method: "PUT",
    });

    await actualizarVistaDashboard();
  } catch (error) {
    console.error("Error al completar tarea en la base de datos:", error);
  }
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
      throw new Error(`HTTP ${respuesta.status}`);
    }

    const todos = await respuesta.json();

    if (!Array.isArray(todos)) {
      return [];
    }

    // Verificamos si el usuario actual es líder o miembro del proyecto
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
    console.error("Error al cargar proyectos:", error);
    return [];
  }
}


// Leer: obtiene las tareas de todos los proyectos en paralelo
async function cargarTareasParaProyectos(listaProyectos) {
  try {
    const promesas = listaProyectos.map((proyecto) =>
      fetch(`${API_TAREAS}/proyecto/${proyecto.id}`)
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []),
    );

    const resultados = await Promise.all(promesas);

    return resultados.flat();
  } catch (error) {
    return [];
  }
}


// Leer: obtiene las emociones de todos los proyectos en paralelo
async function cargarEmocionesParaProyectos(listaProyectos) {
  try {
    const promesas = listaProyectos.map((proyecto) =>
      fetch(`${API_EMOCIONES}/proyecto/${proyecto.id}`)
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []),
    );

    const resultados = await Promise.all(promesas);

    return resultados.flat();
  } catch (error) {
    return [];
  }
}

// Funciones para métricas, gráficos e interfaz

// Fecha de hoy en formato YYYY-MM-DD
function obtenerFechaHoyLocal() {
  const fecha = new Date();
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

// Color del punto indicador según la prioridad
function obtenerPuntoPrioridad(prioridad) {
  const prioridadLimpia = (prioridad || "media").toLowerCase();
  switch (prioridadLimpia) {
    case "alta":
    case "critica":
      return { dot: "bg-danger", label: "Alta" };
    case "baja":
      return { dot: "bg-success", label: "Baja" };
    case "media":
    default:
      return { dot: "bg-warning", label: "Media" };
  }
}

// Ícono SVG y texto según el estado anímico
function obtenerIconoPulso(emocion) {
  const emocionLimpia = (emocion || "").toLowerCase();
  switch (emocionLimpia) {
    case "motivado":
      return {
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" fill="currentColor" class="bi bi-emoji-laughing text-primary" viewBox="0 0 16 16"><path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16"/><path d="M12.331 9.5a1 1 0 0 1 0 1A5 5 0 0 1 8 13a5 5 0 0 1-4.33-2.5A1 1 0 0 1 4.535 9h6.93a1 1 0 0 1 .866.5M7 6.5c0 .828-.448 0-1 0s-1 .828-1 0S5.448 5 6 5s1 .672 1 1.5m4 0c0 .828-.448 0-1 0s-1 .828-1 0S9.448 5 10 5s1 .672 1 1.5"/></svg>`,
        label: "Motivado",
      };
    case "tranquilo":
      return {
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" fill="currentColor" class="bi bi-emoji-smile text-success" viewBox="0 0 16 16"><path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16"/><path d="M4.285 9.567a.5.5 0 0 1 .683.183A3.5 3.5 0 0 0 8 11.5a3.5 3.5 0 0 0 3.032-1.75.5.5 0 1 1 .866.5A4.5 4.5 0 0 1 8 12.5a4.5 4.5 0 0 1-3.898-2.25.5.5 0 0 1 .183-.683M7 6.5C7 7.328 6.552 8 6 8s-1-.672-1-1.5S5.448 5 6 5s1 .672 1 1.5m4 0c0 .828-.448 1.5-1 1.5s-1-.672-1-1.5S9.448 5 10 5s1 .672 1 1.5"/></svg>`,
        label: "Tranquilo",
      };
    case "neutral":
      return {
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" fill="currentColor" class="bi bi-emoji-neutral text-secondary" viewBox="0 0 16 16"><path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16"/><path d="M4 10.5a.5.5 0 0 0 .5.5h7a.5.5 0 0 0 0-1h-7a.5.5 0 0 0-.5.5m3-4C7 5.672 6.552 5 6 5s-1 .672-1 1.5S5.448 8 6 8s1-.672 1-1.5m4 0c0-.828-.448-1.5-1-1.5s-1 .672-1 1.5S9.448 8 10 8s1-.672 1-1.5"/></svg>`,
        label: "Neutral",
      };
    case "abrumado":
      return {
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" fill="currentColor" class="bi bi-emoji-grimace text-warning" viewBox="0 0 16 16"><path d="M7 6.25c0 .69-.448 1.25-1 1.25s-1-.56-1-1.25S5.448 5 6 5s1 .56 1 1.25m3 1.25c.552 0 1-.56 1-1.25S10.552 5 10 5s-1 .56-1 1.25.448 1.25 1 1.25m2.98 3.25A1.5 1.5 0 0 1 11.5 12h-7a1.5 1.5 0 0 1-1.48-1.747v-.003A1.5 1.5 0 0 1 4.5 9h7a1.5 1.5 0 0 1 1.48 1.747zm-8.48.75h.25v-.75H3.531a1 1 0 0 0 .969.75m7 0a1 1 0 0 0 .969-.75H11.25v.75zm.969-1.25a1 1 0 0 0-.969-.75h-.25v.75zM4.5 9.5a1 1 0 0 0-.969.75H4.75V9.5zm1.75 2v-.75h-1v.75zm.5 0h1v-.75h-1zm1.5 0h1v-.75h-1zm1.5 0h1v-.75h-1zm1-2h-1v.75h1zm-1.5 0h-1v.75h1zm-1.5 0h-1v.75h1zm-1.5 0h-1v.75h1z"/><path d="M8 16A8 8 0 1 0 8 0a8 8 0 0 0 0 16m0-1A7 7 0 1 1 8 1a7 7 0 0 1 0 14"/></svg>`,
        label: "Abrumado",
      };
    case "desmotivado":
      return {
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" fill="currentColor" class="bi bi-emoji-frown text-purple" viewBox="0 0 16 16"><path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16"/><path d="M4.285 12.433a.5.5 0 0 0 .683-.183A3.5 3.5 0 0 1 8 10.5c1.295 0 2.426.703 3.032 1.75a.5.5 0 0 0 .866-.5A4.5 4.5 0 0 0 8 9.5a4.5 4.5 0 0 0-3.898 2.25.5.5 0 0 0 .183.683M7 6.5C7 7.328 6.552 8 6 8s-1-.672-1-1.5S5.448 5 6 5s1 .672 1 1.5m4 0c0 .828-.448 1.5-1 1.5s-1-.672-1-1.5S9.448 5 10 5s1 .672 1 1.5"/></svg>`,
        label: "Desmotivado",
      };
    case "frustrado":
      return {
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" fill="currentColor" class="bi bi-emoji-tear text-danger" viewBox="0 0 16 16"><path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16"/><path d="M6.831 11.43A3.1 3.1 0 0 1 8 11.196c.916 0 1.607.408 2.25.826.212.138.424-.069.282-.277-.564-.83-1.558-2.049-2.532-2.049-.53 0-1.066.361-1.536.824q.126.27.232.535.069.174.135.373ZM6 11.333C6 12.253 5.328 13 4.5 13S3 12.254 3 11.333c0-.706.882-2.29 1.294-2.99a.238.238 0 0 1 .412 0c.412.7 1.294 2.284 1.294 2.99M7 6.5C7 7.328 6.552 8 6 8s-1-.672-1-1.5S5.448 5 6 5s1 .672 1 1.5m4 0c0 .828-.448 1.5-1 1.5s-1-.672-1-1.5S9.448 5 10 5s1 .672 1 1.5m-1.5-3A.5.5 0 0 1 10 3c1.162 0 2.35.584 2.947 1.776a.5.5 0 1 1-.894.448C11.649 4.416 10.838 4 10 4a.5.5 0 0 1-.5-.5M7 3.5a.5.5 0 0 0-.5-.5c-1.162 0-2.35.584-2.947 1.776a.5.5 0 1 0 .894.448C4.851 4.416 5.662 4 6.5 4a.5.5 0 0 0 .5-.5"/></svg>`,
        label: "Frustrado",
      };
    default:
      return {
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="currentColor" class="bi bi-activity text-sub opacity-50" viewBox="0 0 16 16"><path fill-rule="evenodd" d="M6 2a.5.5 0 0 1 .47.33L10 12.036l1.53-4.208A.5.5 0 0 1 12 7.5h3.5a.5.5 0 0 1 0 1h-3.15l-1.88 5.17a.5.5 0 0 1-.94 0L6 3.964 4.47 8.171A.5.5 0 0 1 4 8.5H.5a.5.5 0 0 1 0-1h3.15l1.88-5.17A.5.5 0 0 1 6 2"/></svg>`,
        label: "Sin reportes",
      };
  }
}

// Convierte la fecha en formato legible (ej: 14 nov. 2026)
function formatearFecha(cadenaFecha) {
  if (!cadenaFecha) return "";
  try {
    const partes = cadenaFecha.split("-").map(Number);
    if (partes.length !== 3) return cadenaFecha;
    const objetoFecha = new Date(partes[0], partes[1] - 1, partes[2]);
    return objetoFecha.toLocaleDateString("es-ES", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch (error) {
    return cadenaFecha;
  }
}

// Comprueba si la fecha límite ya pasó comparando con hoy
function verificarFechaVencida(cadenaFecha) {
  if (!cadenaFecha) return false;
  try {
    const partes = cadenaFecha.split("-").map(Number);
    if (partes.length !== 3) return false;
    const fechaLimite = new Date(
      partes[0],
      partes[1] - 1,
      partes[2],
      23,
      59,
      59,
    );
    return fechaLimite < new Date();
  } catch (error) {
    return false;
  }
}

function escaparHtml(cadena) {
  if (!cadena) return "";
  const elementoDiv = document.createElement("div");
  elementoDiv.textContent = cadena;
  return elementoDiv.innerHTML;
}

function obtenerBadgePrioridad(prioridad) {
  const estilos = {
    alta: "bg-danger-subtle text-danger",
    media: "bg-warning-subtle text-warning",
    baja: "bg-success-subtle text-success",
  };
  const etiquetas = {
    alta: "Alta",
    media: "Media",
    baja: "Baja",
  };
  const clave = (prioridad || "").toLowerCase();
  return `<span class="badge ${estilos[clave] || "bg-secondary-subtle text-secondary"} rounded-pill text-capitalize">${etiquetas[clave] || prioridad}</span>`;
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

// Comprueba si una tarea está asignada al usuario activo
function esTareaDelUsuario(tarea, usuario) {
  if (!tarea || !usuario) return false;

  const miId = usuario.id;
  const miCorreo = (usuario.correo || usuario.email || "").toLowerCase();
  const miNombreCompleto = `${usuario.nombre || ""} ${usuario.apellido || usuario.apellidos || ""}`.trim().toLowerCase();
  const miPrimerNombre = (usuario.nombre || "").trim().toLowerCase().split(" ")[0];

  if (tarea.asignado) {
    if (typeof tarea.asignado === "object") {
      const idAsig = tarea.asignado.id;
      const correoAsig = (tarea.asignado.correo || tarea.asignado.email || "").toLowerCase();
      const nomAsig = `${tarea.asignado.nombre || ""} ${tarea.asignado.apellido || tarea.asignado.apellidos || ""}`.trim().toLowerCase();

      if (miId && idAsig && Number(idAsig) === Number(miId)) return true;
      if (miCorreo && correoAsig && correoAsig === miCorreo) return true;
      if (nomAsig && (nomAsig === miNombreCompleto || nomAsig.includes(miNombreCompleto) || miNombreCompleto.includes(nomAsig))) return true;
      if (miPrimerNombre && nomAsig && (nomAsig === miPrimerNombre || nomAsig.startsWith(miPrimerNombre + " ") || nomAsig.endsWith(" " + miPrimerNombre))) return true;
    } else if (typeof tarea.asignado === "string") {
      const nomAsig = tarea.asignado.trim().toLowerCase();
      if (nomAsig && (nomAsig === miNombreCompleto || nomAsig.includes(miNombreCompleto) || miNombreCompleto.includes(nomAsig))) return true;
      if (miPrimerNombre && nomAsig && (nomAsig === miPrimerNombre || nomAsig.startsWith(miPrimerNombre + " ") || nomAsig.endsWith(" " + miPrimerNombre))) return true;
    }
  } else if (tarea.asignadoNombre) {
    const nomAsig = tarea.asignadoNombre.trim().toLowerCase();
    if (nomAsig && (nomAsig === miNombreCompleto || nomAsig.includes(miNombreCompleto) || miNombreCompleto.includes(nomAsig))) return true;
    if (miPrimerNombre && nomAsig && (nomAsig === miPrimerNombre || nomAsig.startsWith(miPrimerNombre + " ") || nomAsig.endsWith(" " + miPrimerNombre))) return true;
  }

  return false;
}

// 2. Mostramos el nombre y el avatar en el saludo y en el sidebar
function renderizarEncabezadoUsuario(usuario) {
  const nombreSidebar =
    document.getElementById("sidebarNombreUsuario") ||
    document.getElementById("nombreUsuarioSidebar");
  const nombreSaludo = document.getElementById("nombreUsuarioSaludo");
  const correoSidebar = document.getElementById("sidebarCorreoUsuario");
  const avatar = document.getElementById("avatarUsuario");
  const avatarIniciales = document.getElementById("sidebarAvatarIniciales");

  const primerNombre = usuario.nombre ? usuario.nombre.trim() : "Usuario";
  const apellidos = usuario.apellidos || usuario.apellido || "";
  const nombreCompleto = `${primerNombre} ${apellidos}`.trim();
  const correo = usuario.correo || usuario.email || "";
  const iniciales = obtenerInicialesUsuario(usuario);

  if (nombreSidebar) nombreSidebar.textContent = primerNombre;
  if (nombreSaludo) nombreSaludo.textContent = primerNombre;
  if (correoSidebar && correo) correoSidebar.textContent = correo;

  if (avatar) {
    const fondoColor = "118AB2";
    avatar.src = `https://ui-avatars.com/api/?background=${fondoColor}&color=fff&name=${encodeURIComponent(iniciales)}`;
    avatar.alt = nombreCompleto;
  }

  if (avatarIniciales) {
    avatarIniciales.textContent = iniciales;
    avatarIniciales.style.backgroundColor = "#118AB2";
    avatarIniciales.style.color = "#FFFFFF";
  }
}

// 3. Calculamos los números de arriba (proyectos, tareas pendientes, listas y pulso)
function renderizarIndicadoresClaveDashboard(
  listaProyectos,
  listaTareas,
  listaEmociones,
) {
  const kpiProyectos = document.getElementById("kpiProyectosActivos");
  const kpiPendientes = document.getElementById("kpiTareasPendientes");
  const kpiCompletadas = document.getElementById("kpiTareasCompletadas");
  const badgeTotalTareas = document.getElementById("badgeTotalTareas");
  const kpiPulso = document.getElementById("kpiPulsoEquipos");
  const kpiPulsoDetalle = document.getElementById("kpiPulsoDetalle");

  const usuarioActivo = obtenerUsuarioAutenticado();
  const misTareas = listaTareas.filter((t) => esTareaDelUsuario(t, usuarioActivo));

  const tareasPendientes = misTareas.filter(
    (t) =>
      !t.completada && t.estado !== "COMPLETADA" && t.estado !== "completada",
  );
  const tareasCompletadas = misTareas.filter(
    (t) =>
      t.completada || t.estado === "COMPLETADA" || t.estado === "completada",
  );

  if (kpiProyectos) kpiProyectos.textContent = listaProyectos.length;
  if (kpiPendientes) kpiPendientes.textContent = tareasPendientes.length;
  if (kpiCompletadas) kpiCompletadas.textContent = tareasCompletadas.length;
  if (badgeTotalTareas) {
    badgeTotalTareas.textContent = `${tareasPendientes.length} ${tareasPendientes.length === 1 ? "pendiente" : "pendientes"}`;
  }

  // Si no hay emociones ponemos 100%, si hay calculamos el porcentaje de bienestar
  if (listaEmociones.length === 0) {
    if (kpiPulso)
      kpiPulso.textContent = listaProyectos.length > 0 ? "100%" : "-";
    if (kpiPulsoDetalle) kpiPulsoDetalle.textContent = "Sin reportes anímicos";
  } else {
    const reportesPositivos = listaEmociones.filter((em) => {
      const nombreEmocion = (em.emocion || "").toLowerCase();
      return nombreEmocion === "motivado" || nombreEmocion === "tranquilo";
    }).length;
    const porcentajePositivo = Math.round(
      (reportesPositivos / listaEmociones.length) * 100,
    );

    if (kpiPulso) kpiPulso.textContent = `${porcentajePositivo}%`;
    if (kpiPulsoDetalle) {
      kpiPulsoDetalle.textContent =
        porcentajePositivo >= 70
          ? "Clima óptimo de equipo"
          : porcentajePositivo >= 40
            ? "Clima estable"
            : "Alerta de sobrecarga";
    }
  }
}

// 4. Mostramos las tarjetas de los proyectos con su progreso y fecha de entrega
function renderizarProyectosDashboard(
  listaProyectos,
  listaTareas,
  listaEmociones,
) {
  const contenedorProyectos =
    document.getElementById("contenedorProyectosResumen") ||
    document.getElementById("listaProyectosDashboard");
  const elementoEstadoVacio =
    document.getElementById("emptyStateProyectos") ||
    document.getElementById("emptyStateProyectosDashboard");

  if (!contenedorProyectos) return;

  contenedorProyectos
    .querySelectorAll(".proyecto-row-item")
    .forEach((el) => el.remove());

  if (listaProyectos.length === 0) {
    if (elementoEstadoVacio) elementoEstadoVacio.classList.remove("d-none");
    return;
  }

  if (elementoEstadoVacio) elementoEstadoVacio.classList.add("d-none");

  const htmlProyectos = listaProyectos
    .map((proyecto) => {
      const tareasProyecto = listaTareas.filter(
        (t) => t.proyecto?.id === proyecto.id || t.projectId === proyecto.id,
      );
      const totalTareas = tareasProyecto.length;
      const completadas = tareasProyecto.filter(
        (t) =>
          t.completada ||
          t.estado === "COMPLETADA" ||
          t.estado === "completada",
      ).length;
      const porcentajeProgreso =
        totalTareas > 0 ? Math.round((completadas / totalTareas) * 100) : 0;

      // Color de la prioridad
      const prioridadRaw = (proyecto.prioridad || "media").toLowerCase();
      let claseBadgePrioridad = "bg-warning-subtle text-warning";
      let textoPrioridad = "Media";
      if (prioridadRaw === "alta" || prioridadRaw === "critica") {
        claseBadgePrioridad = "bg-danger-subtle text-danger";
        textoPrioridad = "Alta";
      } else if (prioridadRaw === "baja") {
        claseBadgePrioridad = "bg-success-subtle text-success";
        textoPrioridad = "Baja";
      }

      // Último estado anímico reportado en el proyecto
      const emocionesProyecto = listaEmociones.filter(
        (e) => e.proyecto?.id === proyecto.id || e.projectId === proyecto.id,
      );
      const ultimaEmocion =
        emocionesProyecto.length > 0
          ? emocionesProyecto[emocionesProyecto.length - 1].emocion
          : "Neutral";

      let claseBadgeEmocion = "bg-warning-subtle text-warning";
      const emocionLimpia = (ultimaEmocion || "").toLowerCase();
      if (emocionLimpia === "motivado") {
        claseBadgeEmocion = "bg-primary-subtle text-primary";
      } else if (emocionLimpia === "tranquilo") {
        claseBadgeEmocion = "bg-success-subtle text-success";
      } else if (emocionLimpia === "frustrado") {
        claseBadgeEmocion = "bg-danger-subtle text-danger";
      } else if (emocionLimpia === "desmotivado") {
        claseBadgeEmocion = "bg-secondary-subtle text-secondary";
      }

      const nombreCurso = proyecto.curso || proyecto.materia || "General";
      const fechaFormateada =
        formatearFecha(proyecto.fechaEntrega) || "Sin fecha";

      return `
        <div class="card border-0 rounded-3 p-4 bg-white shadow-sm proyecto-row-item mb-3">
          <div class="d-flex align-items-center justify-content-between mb-3">
            <div class="d-flex align-items-center gap-2 flex-wrap">
              <span class="badge bg-primary-subtle text-primary rounded-pill px-3 py-1 fw-semibold small">
                ${escaparHtml(nombreCurso)}
              </span>
              <span class="badge ${claseBadgePrioridad} rounded-pill px-3 py-1 fw-semibold small">
                ${textoPrioridad}
              </span>
            </div>
            <div>
              <span class="badge ${claseBadgeEmocion} rounded-pill px-3 py-1 fw-semibold small">
                ${escaparHtml(ultimaEmocion)}
              </span>
            </div>
          </div>

          <h4 class="h5 fw-bold text-main mb-3">
            ${escaparHtml(proyecto.nombre)}
          </h4>

          <div class="mb-3">
            <div class="d-flex justify-content-between align-items-center mb-1">
              <span class="small text-sub">Progreso general</span>
              <span class="small fw-bold text-main">
                ${porcentajeProgreso}% <span class="text-sub fw-normal">(${completadas}/${totalTareas} tareas)</span>
              </span>
            </div>
            <div class="progress" style="height: 6px;">
              <div class="progress-bar bg-brand" role="progressbar" style="width: ${porcentajeProgreso}%;"></div>
            </div>
          </div>

          <div class="d-flex align-items-center justify-content-between pt-1">
            <div class="d-flex align-items-center gap-2 text-sub small">
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="currentColor" class="bi bi-calendar4 text-brand" viewBox="0 0 16 16">
                <path d="M3.5 0a.5.5 0 0 1 .5.5V1h8V.5a.5.5 0 0 1 1 0V1h1a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2h1V.5a.5.5 0 0 1 .5-.5M2 2a1 1 0 0 0-1 1v1h14V3a1 1 0 0 0-1-1zm13 3H1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1z"/>
              </svg>
              <span>Entrega: <strong class="text-main">${fechaFormateada}</strong></span>
            </div>
            <a href="proyecto-detalle.html?id=${proyecto.id}" class="text-brand fw-semibold text-decoration-none small d-inline-flex align-items-center gap-1">
              Ver tablero &rarr;
            </a>
          </div>
        </div>
      `;
    })
    .join("");

  contenedorProyectos.insertAdjacentHTML("beforeend", htmlProyectos);
}

// 5. Lista de tareas prioritarias (únicamente las asignadas al usuario activo)
function renderizarTareasDashboard(listaTareas, listaProyectos) {
  const contenedorTareas =
    document.getElementById("contenedorTareasResumen") ||
    document.getElementById("listaTareasDashboard");
  const elementoEstadoVacio =
    document.getElementById("emptyStateTareas") ||
    document.getElementById("emptyStateTareasDashboard");

  if (!contenedorTareas) return;

  contenedorTareas
    .querySelectorAll(".tarea-row-item")
    .forEach((el) => el.remove());

  const usuarioActivo = obtenerUsuarioAutenticado();

  // Filtramos estrictamente las tareas que pertenecen al usuario activo
  const misTareas = listaTareas.filter((t) => esTareaDelUsuario(t, usuarioActivo));

  const tareasPendientes = misTareas.filter(
    (t) =>
      !t.completada && t.estado !== "COMPLETADA" && t.estado !== "completada",
  );

  const badgeTotalTareas = document.getElementById("badgeTotalTareas");
  if (badgeTotalTareas) {
    badgeTotalTareas.textContent = `${tareasPendientes.length} ${tareasPendientes.length === 1 ? "pendiente" : "pendientes"}`;
  }

  if (tareasPendientes.length === 0) {
    if (elementoEstadoVacio) elementoEstadoVacio.classList.remove("d-none");
    return;
  }

  if (elementoEstadoVacio) elementoEstadoVacio.classList.add("d-none");

  // Mostramos las primeras 6 tareas pendientes del usuario activo
  const htmlTareas = tareasPendientes
    .slice(0, 6)
    .map((tarea) => {
      const proyectoAsociado = listaProyectos.find(
        (p) => p.id === (tarea.proyecto?.id || tarea.projectId),
      );
      const nombreProyecto = proyectoAsociado
        ? proyectoAsociado.nombre
        : "Proyecto";
      const fechaFormateada = formatearFecha(
        tarea.fechaLimite || tarea.dueDate,
      );
      const estaVencida = verificarFechaVencida(
        tarea.fechaLimite || tarea.dueDate,
      );

      return `
        <div class="tarea-row-item p-3 border-bottom border-custom bg-white d-flex align-items-center justify-content-between gap-3">
          <div class="d-flex align-items-center gap-3 min-w-0">
            <input 
              class="form-check-input flex-shrink-0 mt-0" 
              type="checkbox" 
              data-task-id="${tarea.id}" 
              id="task-${tarea.id}"
              title="Marcar como completada"
            >
            <div class="min-w-0">
              <label class="form-check-label fw-semibold text-main text-truncate d-block mb-0" for="task-${tarea.id}" style="cursor: pointer;">
                ${escaparHtml(tarea.titulo || tarea.title)}
              </label>
              <div class="d-flex align-items-center gap-2 small text-sub mt-1">
                <span class="badge bg-light text-main border border-custom rounded-pill py-0 px-2">${escaparHtml(nombreProyecto)}</span>
                <span>&bull;</span>
                <span class="${estaVencida ? "text-danger fw-semibold" : ""}">
                  ${estaVencida ? "Venció:" : "Vence:"} ${escaparHtml(fechaFormateada)}
                </span>
              </div>
            </div>
          </div>
          <div class="flex-shrink-0">
            ${obtenerBadgePrioridad(tarea.prioridad || tarea.priority)}
          </div>
        </div>
      `;
    })
    .join("");

  contenedorTareas.insertAdjacentHTML("beforeend", htmlTareas);

  // Al marcar el checkbox llamamos al backend para completar la tarea
  contenedorTareas.querySelectorAll(".form-check-input").forEach((checkbox) => {
    checkbox.addEventListener("change", async (evento) => {
      const idTarea = Number(evento.target.dataset.taskId);
      await completarTarea(idTarea);
    });
  });
}



// 6. Recarga todo el dashboard en conjunto
async function actualizarVistaDashboard() {
  const listaProyectos = await cargarProyectos();
  const listaTareas = await cargarTareasParaProyectos(listaProyectos);
  const listaEmociones = await cargarEmocionesParaProyectos(listaProyectos);

  renderizarIndicadoresClaveDashboard(
    listaProyectos,
    listaTareas,
    listaEmociones,
  );
  renderizarProyectosDashboard(listaProyectos, listaTareas, listaEmociones);
  renderizarTareasDashboard(listaTareas, listaProyectos);
}

// 7. Formulario para crear un proyecto y vincular al usuario como líder
function configurarFormularioProyecto() {
  const formulario = document.getElementById("formNuevoProyecto");
  const elementoModal = document.getElementById("nuevoProyectoModal");
  const elementoToast = document.getElementById("creacionProyecto");
  const inputFecha = document.getElementById("fechaEntregaProyecto");

  if (inputFecha) inputFecha.min = obtenerFechaHoyLocal();

  if (elementoModal) {
    elementoModal.addEventListener("show.bs.modal", () => {
      if (inputFecha) inputFecha.min = obtenerFechaHoyLocal();
    });
  }

  if (!formulario) return;

  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();

    const nombre = document.getElementById("nombreProyecto")?.value.trim();
    const materia = document.getElementById("materiaProyecto")?.value.trim();
    const fechaEntrega = document.getElementById("fechaEntregaProyecto")?.value;
    const prioridad = document.getElementById("prioridadProyecto")?.value;
    const descripcion =
      document.getElementById("descripcionProyecto")?.value.trim() || "";

    if (!nombre || !fechaEntrega || !prioridad) return;

    if (fechaEntrega < obtenerFechaHoyLocal()) {
      alert("La fecha de entrega debe ser de hoy en adelante. No se permiten fechas pasadas.");
      if (inputFecha) inputFecha.focus();
      return;
    }

    const ahora = new Date();
    const fechaCreacionIso = new Date(
      ahora.getTime() - ahora.getTimezoneOffset() * 60000,
    )
      .toISOString()
      .slice(0, 19);

    const datosNuevoProyecto = {
      nombre,
      curso: materia || "General",
      fechaEntrega,
      prioridad: prioridad.toUpperCase(),
      descripcion,
      fechaCreacion: fechaCreacionIso,
    };

    try {
      await crearProyectoDashboardApi(datosNuevoProyecto);

      formulario.reset();

      if (elementoModal && window.bootstrap) {
        bootstrap.Modal.getInstance(elementoModal)?.hide();
      }

      if (elementoToast && window.bootstrap) {
        bootstrap.Toast.getOrCreateInstance(elementoToast, {
          delay: 4000,
        }).show();
      }

      await actualizarVistaDashboard();
    } catch (error) {
      console.error("Error al conectar con Spring Boot:", error);
      alert(
        "No se pudo conectar con el servidor Spring Boot (http://localhost:8080).",
      );
    }
  });
}

// 8. Inicialización al cargar la página
document.addEventListener("DOMContentLoaded", async () => {
  const usuarioAutenticado = obtenerUsuarioAutenticado();
  if (!usuarioAutenticado) return;

  renderizarEncabezadoUsuario(usuarioAutenticado);
  await actualizarVistaDashboard();
  configurarFormularioProyecto();

  const botonCerrarSesion = document.getElementById("btnCerrarSesion");
  if (botonCerrarSesion) {
    botonCerrarSesion.addEventListener("click", manejarCierreSesion);
  }
});
