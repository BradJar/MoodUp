var API_BASE = window.API_BASE_URL || "http://localhost:8080/api";
var API_REPORTES = `${API_BASE}/reportes`;
var API_USUARIOS = `${API_BASE}/usuarios`;
var CLAVE_ALMACENAMIENTO_USUARIO = "moodup_user";

let listaReportes = [];
let listaUsuariosAdmin = [];
let reporteSeleccionado = null;

// 1. Verifica sesión y que el usuario tenga rol ADMIN
function obtenerUsuarioAdmin() {
  const token = localStorage.getItem("moodup_token");
  const raw = localStorage.getItem(CLAVE_ALMACENAMIENTO_USUARIO);
  if (!token || !raw) {
    window.location.replace("error.html?code=401");
    return null;
  }

  try {
    const usuario = JSON.parse(raw);
    if (!usuario || typeof usuario !== "object") {
      window.location.replace("error.html?code=401");
      return null;
    }
    const roles = Array.isArray(usuario.roles)
      ? usuario.roles
      : usuario.rol
        ? [`ROLE_${usuario.rol}`]
        : [];
    const esAdmin =
      roles.includes("ROLE_ADMIN") ||
      roles.includes("ADMIN") ||
      usuario.rol === "ADMIN" ||
      usuario.rol === "ROLE_ADMIN";

    if (!esAdmin) {
      window.location.replace("error.html?code=403");
      return null;
    }

    return usuario;
  } catch (error) {
    window.location.replace("error.html?code=401");
    return null;
  }
}

// Cierra sesión limpiando token y usuario
function manejarCierreSesion(evento) {
  if (evento) evento.preventDefault();
  localStorage.removeItem("moodup_token");
  localStorage.removeItem(CLAVE_ALMACENAMIENTO_USUARIO);
  window.location.href = "login.html";
}

// 2. Utilidades de formato y seguridad
function escaparHtml(texto) {
  if (!texto) return "";
  const div = document.createElement("div");
  div.textContent = texto;
  return div.innerHTML;
}

function formatearFecha(iso) {
  if (!iso) return "--";
  const fecha = new Date(iso);
  if (isNaN(fecha.getTime())) return iso;
  return fecha.toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function obtenerIniciales(usuario) {
  if (!usuario) return "AM";
  const nombre = (usuario.nombre || "").trim();
  const apellido = (usuario.apellido || usuario.apellidos || "").trim();
  if (nombre && apellido) return (nombre[0] + apellido[0]).toUpperCase();
  if (nombre.length >= 2) return nombre.substring(0, 2).toUpperCase();
  return (nombre[0] || "A").toUpperCase();
}

function badgeEstado(estado) {
  const st = (estado || "").toUpperCase();
  if (st === "RESUELTO") {
    return `<span class="badge bg-success-subtle text-success rounded-pill px-2 py-1">Resuelto</span>`;
  }
  if (st === "DESCARTADO") {
    return `<span class="badge bg-secondary-subtle text-secondary rounded-pill px-2 py-1">Descartado</span>`;
  }
  return `<span class="badge bg-warning-subtle text-warning rounded-pill px-2 py-1">Pendiente</span>`;
}

function badgeTipo(tipo) {
  const t = (tipo || "").toUpperCase();
  if (t === "USUARIO") {
    return `<span class="badge bg-info-subtle text-info-emphasis rounded-pill px-2 py-1">Usuario</span>`;
  }
  return `<span class="badge bg-primary-subtle text-primary rounded-pill px-2 py-1">Proyecto</span>`;
}

function mostrarToast(mensaje) {
  const toastEl = document.getElementById("toastAdmin");
  const msgEl = document.getElementById("toastAdminMensaje");
  if (msgEl) msgEl.textContent = mensaje;
  if (toastEl && window.bootstrap) {
    bootstrap.Toast.getOrCreateInstance(toastEl, { delay: 3000 }).show();
  }
}

// 3. Pinta el nombre y avatar del admin en el sidebar
function renderizarPerfilSidebar(usuario) {
  const nombre = (usuario.nombre || "Admin").trim();
  const apellido = (usuario.apellido || usuario.apellidos || "").trim();
  const nombreCompleto = `${nombre} ${apellido}`.trim();
  const iniciales = obtenerIniciales(usuario);

  const elNombre = document.getElementById("nombreUsuarioSidebar");
  const elAvatar = document.getElementById("avatarUsuario");

  if (elNombre) {
    elNombre.textContent = nombre;
    elNombre.title = nombreCompleto;
  }

  if (elAvatar) {
    elAvatar.src = `https://ui-avatars.com/api/?background=118ab2&color=fff&name=${encodeURIComponent(iniciales)}`;
    elAvatar.alt = nombreCompleto;
  }
}

// 4. Carga reportes desde Spring Boot, actualiza KPIs y pinta la tabla
async function cargarReportes() {
  const tbody = document.getElementById("tablaReportesBody");
  const filtro =
    document.getElementById("filtroEstadoReportes")?.value || "PENDIENTE";

  if (!tbody) return;

  try {
    const res = await fetch(API_REPORTES);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const datos = await res.json();
    listaReportes = Array.isArray(datos) ? datos : [];

    // KPIs globales
    const pendientes = listaReportes.filter(
      (r) => r.estado === "PENDIENTE",
    ).length;
    const resueltos = listaReportes.filter(
      (r) => r.estado === "RESUELTO",
    ).length;
    const descartados = listaReportes.filter(
      (r) => r.estado === "DESCARTADO",
    ).length;

    const kpiP = document.getElementById("kpiPendientes");
    const kpiR = document.getElementById("kpiResueltos");
    const kpiD = document.getElementById("kpiDescartados");
    if (kpiP) kpiP.textContent = pendientes;
    if (kpiR) kpiR.textContent = resueltos;
    if (kpiD) kpiD.textContent = descartados;

    // Filtrado por estado
    const filtrados =
      filtro === "TODOS"
        ? listaReportes
        : listaReportes.filter((r) => r.estado === filtro);

    const badgeTotal = document.getElementById("badgeTotalReportes");
    if (badgeTotal) {
      badgeTotal.textContent = `${filtrados.length} ${filtrados.length === 1 ? "reporte" : "reportes"}`;
    }

    if (filtrados.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" class="text-center py-5 text-sub">
            No hay reportes en esta categoría.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = filtrados
      .map((r) => {
        const rep = r.reportadoPor || {};
        const nombreRep =
          `${rep.nombre || "Usuario"} ${rep.apellido || ""}`.trim();

        return `
          <tr>
            <td class="ps-3 fw-semibold text-sub">#${r.id}</td>
            <td>${badgeTipo(r.tipo)}</td>
            <td class="fw-semibold text-main">${escaparHtml(r.objetivoNombre || `ID ${r.objetivoId}`)}</td>
            <td>${escaparHtml(nombreRep)}</td>
            <td>${escaparHtml(r.motivo)}</td>
            <td class="text-sub">${formatearFecha(r.fechaCreacion)}</td>
            <td>${badgeEstado(r.estado)}</td>
            <td class="text-end pe-3">
              <button
                type="button"
                class="btn btn-moodup-secondary"
                onclick="abrirDetalleReporte(${r.id})"
              >
                Ver detalles
              </button>
            </td>
          </tr>
        `;
      })
      .join("");
  } catch (error) {
    console.error("Error al cargar reportes:", error);
    tbody.innerHTML = `
      <tr>
        <td colspan="8" class="text-center py-4 text-danger">
          No se pudieron cargar los reportes desde el servidor.
        </td>
      </tr>
    `;
  }
}

// 5. Abre el modal con el detalle completo del reporte
window.abrirDetalleReporte = function (id) {
  reporteSeleccionado = listaReportes.find((r) => Number(r.id) === Number(id));
  if (!reporteSeleccionado) return;

  const rep = reporteSeleccionado.reportadoPor || {};

  document.getElementById("detalleId").textContent = reporteSeleccionado.id;
  document.getElementById("detalleFecha").textContent = formatearFecha(
    reporteSeleccionado.fechaCreacion,
  );
  document.getElementById("detalleObjetivoNombre").textContent =
    reporteSeleccionado.objetivoNombre ||
    `ID ${reporteSeleccionado.objetivoId}`;
  document.getElementById("detalleObjetivoId").textContent =
    reporteSeleccionado.objetivoId;

  const tipoBadge = document.getElementById("detalleTipoBadge");
  tipoBadge.textContent = reporteSeleccionado.tipo;
  tipoBadge.className =
    reporteSeleccionado.tipo === "USUARIO"
      ? "badge bg-info-subtle text-info-emphasis rounded-pill"
      : "badge bg-primary-subtle text-primary rounded-pill";

  document.getElementById("detalleReportanteNombre").textContent =
    `${rep.nombre || "Usuario"} ${rep.apellido || ""}`.trim();
  document.getElementById("detalleReportanteCorreo").textContent =
    rep.correo || "";
  document.getElementById("detalleMotivo").textContent =
    reporteSeleccionado.motivo || "";
  document.getElementById("detalleDescripcion").textContent =
    reporteSeleccionado.descripcion || "Sin descripción adicional.";
  document.getElementById("inputNotaAdmin").value =
    reporteSeleccionado.notaAdmin || "";

  const btnSancion = document.getElementById("btnAplicarSancion");
  if (btnSancion) {
    btnSancion.textContent =
      reporteSeleccionado.tipo === "USUARIO"
        ? "Sancionar usuario"
        : "Sancionar proyecto";
  }

  const btnReactivar = document.getElementById("btnReactivarObjetivo");
  if (btnReactivar) {
    if (reporteSeleccionado.estado === "RESUELTO") {
      btnReactivar.classList.remove("d-none");
    } else {
      btnReactivar.classList.add("d-none");
    }
  }

  const modalEl = document.getElementById("modalDetalleReporte");
  if (modalEl && window.bootstrap) {
    bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }
};

// 6. Actualiza el estado a RESUELTO o DESCARTADO
async function actualizarEstadoReporte(nuevoEstado) {
  if (!reporteSeleccionado) return;

  const notaAdmin =
    document.getElementById("inputNotaAdmin")?.value.trim() || "";
  const url = `${API_REPORTES}/${reporteSeleccionado.id}/estado?nuevoEstado=${encodeURIComponent(nuevoEstado)}&notaAdmin=${encodeURIComponent(notaAdmin)}`;

  try {
    const res = await fetch(url, { method: "PUT" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const modalEl = document.getElementById("modalDetalleReporte");
    if (modalEl && window.bootstrap) {
      bootstrap.Modal.getInstance(modalEl)?.hide();
    }

    mostrarToast(
      `Reporte #${reporteSeleccionado.id} marcado como ${nuevoEstado}.`,
    );
    await cargarReportes();
  } catch (error) {
    console.error("Error al actualizar estado:", error);
    mostrarToast("No se pudo actualizar el estado del reporte.");
  }
}

// 6b. Modal reutilizable de confirmación (reemplaza confirm() nativo)
function confirmarAccionAdmin({
  titulo = "Confirmar acción",
  mensaje = "¿Estás seguro de continuar?",
  textoConfirmar = "Confirmar",
  claseBoton = "btn btn-moodup-danger",
  varianteIcono = "danger",
} = {}) {
  const modalEl = document.getElementById("modalConfirmarAccionAdmin");
  const tituloEl = document.getElementById("confirmModalTitulo");
  const mensajeEl = document.getElementById("confirmModalMensaje");
  const iconoEl = document.getElementById("confirmModalIcono");
  const btnConfirmar = document.getElementById("btnConfirmarAccionModal");

  if (!modalEl || !btnConfirmar || !window.bootstrap) {
    return Promise.resolve(false);
  }

  if (tituloEl) tituloEl.textContent = titulo;
  if (mensajeEl) mensajeEl.textContent = mensaje;
  btnConfirmar.textContent = textoConfirmar;
  btnConfirmar.className = claseBoton;

  if (iconoEl) {
    if (varianteIcono === "success") {
      iconoEl.className =
        "rounded-circle d-inline-flex align-items-center justify-content-center bg-success-subtle text-success mx-auto";
      iconoEl.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" fill="currentColor" class="bi bi-check-circle" viewBox="0 0 16 16">
          <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16"/>
          <path d="m10.97 4.97-.02.022-3.473 4.425-2.093-2.094a.75.75 0 0 0-1.06 1.06L6.97 11.03a.75.75 0 0 0 1.079-.02l3.992-4.99a.75.75 0 0 0-1.071-1.05"/>
        </svg>`;
    } else {
      iconoEl.className =
        "rounded-circle d-inline-flex align-items-center justify-content-center bg-danger-subtle text-danger mx-auto";
      iconoEl.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" fill="currentColor" class="bi bi-exclamation-triangle" viewBox="0 0 16 16">
          <path d="M7.938 2.016A.13.13 0 0 1 8.002 2a.13.13 0 0 1 .063.016.15.15 0 0 1 .054.057l6.857 11.667c.036.06.035.124.002.183a.2.2 0 0 1-.054.06.1.1 0 0 1-.066.017H1.146a.1.1 0 0 1-.066-.017.2.2 0 0 1-.054-.06.18.18 0 0 1 .002-.183L7.884 2.073a.15.15 0 0 1 .054-.057m1.044-.45a1.13 1.13 0 0 0-1.96 0L.165 13.233c-.457.778.091 1.767.98 1.767h13.713c.889 0 1.438-.99.98-1.767z"/>
          <path d="M7.002 12a1 1 0 1 1 2 0 1 1 0 0 1-2 0M7.1 5.995a.905.905 0 1 1 1.8 0l-.35 3.507a.552.552 0 0 1-1.1 0z"/>
        </svg>`;
    }
  }

  return new Promise((resolve) => {
    let confirmado = false;
    const modalInstance = bootstrap.Modal.getOrCreateInstance(modalEl);

    const onConfirmClick = () => {
      confirmado = true;
      modalInstance.hide();
    };

    const onHidden = () => {
      btnConfirmar.removeEventListener("click", onConfirmClick);
      modalEl.removeEventListener("hidden.bs.modal", onHidden);
      resolve(confirmado);
    };

    btnConfirmar.addEventListener("click", onConfirmClick);
    modalEl.addEventListener("hidden.bs.modal", onHidden);
    modalInstance.show();

    const backdrops = document.querySelectorAll(".modal-backdrop");
    const ultimoBackdrop = backdrops[backdrops.length - 1];
    if (ultimoBackdrop) {
      ultimoBackdrop.style.zIndex = "1060";
    }
  });
}

// 7. Elimina el reporte seleccionado
async function eliminarReporteActual() {
  if (!reporteSeleccionado) return;
  const confirmado = await confirmarAccionAdmin({
    titulo: "Eliminar reporte",
    mensaje: `¿Seguro que deseas eliminar el reporte #${reporteSeleccionado.id}? Esta acción no se puede deshacer.`,
    textoConfirmar: "Eliminar",
    claseBoton: "btn btn-moodup-danger",
    varianteIcono: "danger",
  });
  if (!confirmado) return;

  try {
    const res = await fetch(`${API_REPORTES}/${reporteSeleccionado.id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const modalEl = document.getElementById("modalDetalleReporte");
    if (modalEl && window.bootstrap) {
      bootstrap.Modal.getInstance(modalEl)?.hide();
    }

    mostrarToast(`Reporte #${reporteSeleccionado.id} eliminado.`);
    await cargarReportes();
  } catch (error) {
    console.error("Error al eliminar reporte:", error);
    mostrarToast("No se pudo eliminar el reporte.");
  }
}

// 7b. Aplica sanción temporal o permanente al objetivo del reporte
async function aplicarSancionReporte() {
  if (!reporteSeleccionado) return;

  const seleccion =
    document.getElementById("selectTipoSancion")?.value || "TEMPORAL_1";
  const notaAdmin =
    document.getElementById("inputNotaAdmin")?.value.trim() || "";

  let tipoSancion = "TEMPORAL";
  let semanas = 1;

  if (seleccion === "PERMANENTE") {
    tipoSancion = "PERMANENTE";
    semanas = 0;
  } else if (seleccion === "TEMPORAL_2") {
    semanas = 2;
  } else if (seleccion === "TEMPORAL_4") {
    semanas = 4;
  }

  const objetivoTexto =
    reporteSeleccionado.tipo === "USUARIO" ? "al usuario" : "al proyecto";
  const detalleSancion =
    tipoSancion === "PERMANENTE"
      ? "bloqueo permanente"
      : `suspensión de ${semanas} ${semanas === 1 ? "semana" : "semanas"}`;

  const confirmado = await confirmarAccionAdmin({
    titulo: "Aplicar sanción",
    mensaje: `¿Confirmas aplicar ${detalleSancion} ${objetivoTexto} del reporte #${reporteSeleccionado.id}?`,
    textoConfirmar: "Aplicar sanción",
    claseBoton: "btn btn-moodup-danger",
    varianteIcono: "danger",
  });
  if (!confirmado) {
    return;
  }

  const params = new URLSearchParams({
    tipoSancion,
    semanas: String(semanas),
    notaAdmin,
  });

  try {
    const res = await fetch(
      `${API_REPORTES}/${reporteSeleccionado.id}/sancionar?${params.toString()}`,
      { method: "POST" },
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const modalEl = document.getElementById("modalDetalleReporte");
    if (modalEl && window.bootstrap) {
      bootstrap.Modal.getInstance(modalEl)?.hide();
    }

    mostrarToast(
      `Sanción aplicada (${detalleSancion}) en reporte #${reporteSeleccionado.id}.`,
    );
    await Promise.all([cargarReportes(), cargarUsuariosAdmin()]);
  } catch (error) {
    console.error("Error al aplicar sanción:", error);
    mostrarToast("No se pudo aplicar la sanción.");
  }
}

// 7c. Reactiva el objetivo sancionado y levanta la sanción
async function reactivarObjetivoReporte() {
  if (!reporteSeleccionado) return;

  const objetivoTexto =
    reporteSeleccionado.tipo === "USUARIO" ? "al usuario" : "al proyecto";

  const confirmado = await confirmarAccionAdmin({
    titulo: "Reactivar objetivo",
    mensaje: `¿Confirmas reactivar ${objetivoTexto} y levantar la sanción del reporte #${reporteSeleccionado.id}?`,
    textoConfirmar: "Reactivar",
    claseBoton: "btn btn-moodup-primary",
    varianteIcono: "success",
  });
  if (!confirmado) {
    return;
  }

  try {
    const res = await fetch(
      `${API_REPORTES}/${reporteSeleccionado.id}/reactivar`,
      { method: "POST" },
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const modalEl = document.getElementById("modalDetalleReporte");
    if (modalEl && window.bootstrap) {
      bootstrap.Modal.getInstance(modalEl)?.hide();
    }

    mostrarToast(
      `Sanción levantada para el reporte #${reporteSeleccionado.id}.`,
    );
    await Promise.all([cargarReportes(), cargarUsuariosAdmin()]);
  } catch (error) {
    console.error("Error al reactivar objetivo:", error);
    mostrarToast("No se pudo reactivar el objetivo.");
  }
}

// 7d. Gestión de usuarios en el panel de administración
function formatearFechaCorta(iso) {
  if (!iso) return "--";
  const fecha = new Date(iso);
  if (isNaN(fecha.getTime())) return iso;
  return fecha.toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function obtenerEstadoUsuarioAdmin(usuario) {
  if (usuario && usuario.suspendidoHasta) {
    const fechaSuspension = new Date(usuario.suspendidoHasta);
    if (!isNaN(fechaSuspension.getTime()) && fechaSuspension > new Date()) {
      return "SUSPENDIDO";
    }
  }
  if (usuario && usuario.activo === false) {
    return "BLOQUEADO";
  }
  return "ACTIVO";
}

function badgeEstadoUsuario(usuario) {
  const estado = obtenerEstadoUsuarioAdmin(usuario);
  if (estado === "SUSPENDIDO") {
    return `<span class="badge bg-warning-subtle text-warning rounded-pill px-2 py-1">Suspendido hasta ${escaparHtml(formatearFechaCorta(usuario.suspendidoHasta))}</span>`;
  }
  if (estado === "BLOQUEADO") {
    return `<span class="badge bg-danger-subtle text-danger rounded-pill px-2 py-1">Bloqueado</span>`;
  }
  return `<span class="badge bg-success-subtle text-success rounded-pill px-2 py-1">Activo</span>`;
}

function obtenerRolUsuarioTexto(usuario) {
  if (!usuario) return "ESTUDIANTE";
  if (Array.isArray(usuario.roles) && usuario.roles.length > 0) {
    return usuario.roles
      .map((r) => String(r).replace(/^ROLE_/, ""))
      .join(", ");
  }
  if (usuario.rol) {
    return String(usuario.rol).replace(/^ROLE_/, "");
  }
  return "ESTUDIANTE";
}

function renderizarTablaUsuariosAdmin() {
  const tbody = document.getElementById("tablaUsuariosAdminBody");
  if (!tbody) return;

  const textoBusqueda = (
    document.getElementById("inputBuscarUsuarioAdmin")?.value || ""
  )
    .trim()
    .toLowerCase();
  const filtroEstado =
    document.getElementById("filtroEstadoUsuarioAdmin")?.value || "TODOS";

  const filtrados = listaUsuariosAdmin.filter((u) => {
    const nombreCompleto =
      `${u.nombre || ""} ${u.apellido || u.apellidos || ""}`.toLowerCase();
    const correo = (u.correo || u.email || "").toLowerCase();
    const coincideTexto =
      !textoBusqueda ||
      nombreCompleto.includes(textoBusqueda) ||
      correo.includes(textoBusqueda);

    const estadoUsuario = obtenerEstadoUsuarioAdmin(u);
    const coincideEstado =
      filtroEstado === "TODOS" || estadoUsuario === filtroEstado;

    return coincideTexto && coincideEstado;
  });

  const badgeTotal = document.getElementById("badgeTotalUsuariosAdmin");
  if (badgeTotal) {
    badgeTotal.textContent = `${filtrados.length} ${filtrados.length === 1 ? "usuario" : "usuarios"}`;
  }

  if (filtrados.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="text-center py-5 text-sub">
          No se encontraron usuarios con los filtros seleccionados.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtrados
    .map((u) => {
      const nombreCompleto =
        `${u.nombre || "Usuario"} ${u.apellido || u.apellidos || ""}`.trim();
      const correo = u.correo || u.email || "Sin correo";
      const rol = obtenerRolUsuarioTexto(u);
      const motivo =
        u.motivoSancion || u.motivoBloqueo || u.notaSancion || "—";

      return `
        <tr>
          <td class="ps-3 fw-semibold text-sub">#${u.id}</td>
          <td>
            <div class="fw-semibold text-main">${escaparHtml(nombreCompleto)}</div>
            <div class="text-sub small">${escaparHtml(correo)}</div>
          </td>
          <td>
            <span class="badge bg-light text-main border border-custom rounded-pill px-2 py-1">
              ${escaparHtml(rol)}
            </span>
          </td>
          <td>${badgeEstadoUsuario(u)}</td>
          <td class="pe-3 text-sub">${escaparHtml(motivo)}</td>
        </tr>
      `;
    })
    .join("");
}

async function cargarUsuariosAdmin() {
  const tbody = document.getElementById("tablaUsuariosAdminBody");
  if (!tbody) return;

  try {
    const res = await fetch(API_USUARIOS);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const datos = await res.json();
    listaUsuariosAdmin = Array.isArray(datos) ? datos : [];
    renderizarTablaUsuariosAdmin();
  } catch (error) {
    console.error("Error al cargar usuarios:", error);
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="text-center py-4 text-danger">
          No se pudieron cargar los usuarios desde el servidor.
        </td>
      </tr>
    `;
  }
}

// 8. Inicialización
document.addEventListener("DOMContentLoaded", async () => {
  const admin = obtenerUsuarioAdmin();
  if (!admin) return;

  renderizarPerfilSidebar(admin);
  await Promise.all([cargarReportes(), cargarUsuariosAdmin()]);

  document
    .getElementById("filtroEstadoReportes")
    ?.addEventListener("change", cargarReportes);
  document
    .getElementById("inputBuscarUsuarioAdmin")
    ?.addEventListener("input", renderizarTablaUsuariosAdmin);
  document
    .getElementById("filtroEstadoUsuarioAdmin")
    ?.addEventListener("change", renderizarTablaUsuariosAdmin);
  document
    .getElementById("btnRecargarReportes")
    ?.addEventListener("click", async () => {
      await Promise.all([cargarReportes(), cargarUsuariosAdmin()]);
      mostrarToast("Datos actualizados.");
    });
  document
    .getElementById("btnResolverReporte")
    ?.addEventListener("click", () => actualizarEstadoReporte("RESUELTO"));
  document
    .getElementById("btnDescartarReporte")
    ?.addEventListener("click", () => actualizarEstadoReporte("DESCARTADO"));
  document
    .getElementById("btnEliminarReporte")
    ?.addEventListener("click", eliminarReporteActual);
  document
    .getElementById("btnAplicarSancion")
    ?.addEventListener("click", aplicarSancionReporte);
  document
    .getElementById("btnReactivarObjetivo")
    ?.addEventListener("click", reactivarObjetivoReporte);
  document
    .getElementById("btnCerrarSesion")
    ?.addEventListener("click", manejarCierreSesion);

  // Evita la advertencia aria-hidden al cerrar el modal
  const modalEl = document.getElementById("modalDetalleReporte");
  if (modalEl) {
    modalEl.addEventListener("hide.bs.modal", () => {
      if (document.activeElement) document.activeElement.blur();
    });
  }
});
