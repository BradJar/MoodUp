var API_BASE = window.API_BASE_URL || "http://localhost:8080/api";
var API_EMOCIONES = window.API_EMOCIONES || `${API_BASE}/emociones`;
var API_MIEMBROS = window.API_MIEMBROS || `${API_BASE}/miembros`;

var CLAVE_ALMACENAMIENTO_USUARIO = window.CLAVE_ALMACENAMIENTO_USUARIO || "moodup_user";

// Sacamos el ID del proyecto de la URL
function obtenerIdProyectoActual() {
  if (typeof window.getURLProjectId === "function") {
    return window.getURLProjectId();
  }
  const parametrosUrl = new URLSearchParams(window.location.search);
  const idParametro = Number(parametrosUrl.get("id"));
  return idParametro || 1;
}



// Guardar: registra una nueva emoción o actualiza la existente
async function guardarEstadoEmocionalApi(
  proyectoId,
  usuarioId,
  usuarioCorreo,
  usuarioNombre,
  emocionSeleccionada,
  comentariosTexto,
) {
  // 1. Revisamos si ya tiene registro para saber si hacer PUT o POST
  const respuesta = await fetch(`${API_EMOCIONES}/proyecto/${proyectoId}`);

  const listaEmociones = respuesta.ok ? await respuesta.json() : [];

  const registroExistente = listaEmociones.find(
    (em) =>
      (em.usuario && em.usuario.id === usuarioId) ||
      (em.usuario && em.usuario.correo === usuarioCorreo) ||
      em.usuario === usuarioNombre,
  );

  const ahora = new Date();

  const creadoEnIso = new Date(
    ahora.getTime() - ahora.getTimezoneOffset() * 60000,
  )
    .toISOString()
    .slice(0, 19);

  const hoyFechaIso = creadoEnIso.slice(0, 10);

  let respuestaGuardado;

  if (registroExistente && registroExistente.id) {
    // Si ya existía, lo actualizamos con PUT
    respuestaGuardado = await fetch(
      `${API_EMOCIONES}/${registroExistente.id}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          emocion: emocionSeleccionada,
          comentario: comentariosTexto,
          fechaRegistro: hoyFechaIso,
        }),
      },
    );
  } else {
    // Si no existía, lo creamos nuevo con POST
    respuestaGuardado = await fetch(API_EMOCIONES, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        proyecto: { id: proyectoId },
        usuario: { id: usuarioId },
        emocion: emocionSeleccionada,
        comentario: comentariosTexto,
        fechaRegistro: hoyFechaIso,
        creadoEn: creadoEnIso,
      }),
    });
  }

  return respuestaGuardado;
}


// Leer: obtiene todas las emociones registradas en el proyecto
async function cargarEmocionesProyecto(proyectoId) {
  try {
    const respuesta = await fetch(`${API_EMOCIONES}/proyecto/${proyectoId}`);

    if (respuesta.ok) {
      return await respuesta.json();
    }
  } catch (error) {
    console.error("Error al cargar emociones:", error);
  }

  return [];
}


// Leer: obtiene los integrantes para verificar si el usuario es líder
async function cargarMiembrosParaPulso(proyectoId) {
  try {
    const respuesta = await fetch(`${API_MIEMBROS}/proyecto/${proyectoId}`);

    if (respuesta.ok) {
      return await respuesta.json();
    }
  } catch (error) {
    console.error("Error al cargar miembros para el pulso:", error);
  }

  return [];
}


// Configuración visual e interfaz

// Estilos, colores e íconos para cada emoción
const CONFIGURACION_EMOCIONES = {
  Motivado: {
    claseBadge: "bg-primary-subtle text-primary border border-primary-subtle",
    claseColor: "text-primary",
    colorFondo: "rgba(17, 138, 178, 0.1)",
    tipoClima: "positivo",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="currentColor" class="bi bi-emoji-laughing" viewBox="0 0 16 16">
  <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16"/>
  <path d="M12.331 9.5a1 1 0 0 1 0 1A5 5 0 0 1 8 13a5 5 0 0 1-4.33-2.5A1 1 0 0 1 4.535 9h6.93a1 1 0 0 1 .866.5M7 6.5c0 .828-.448 0-1 0s-1 .828-1 0S5.448 5 6 5s1 .672 1 1.5m4 0c0 .828-.448 0-1 0s-1 .828-1 0S9.448 5 10 5s1 .672 1 1.5"/>
</svg>`,
  },
  Tranquilo: {
    claseBadge: "bg-success-subtle text-success border border-success-subtle",
    claseColor: "text-success",
    colorFondo: "rgba(6, 214, 160, 0.12)",
    tipoClima: "positivo",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="currentColor" class="bi bi-emoji-smile" viewBox="0 0 16 16">
  <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16"/>
  <path d="M4.285 9.567a.5.5 0 0 1 .683.183A3.5 3.5 0 0 0 8 11.5a3.5 3.5 0 0 0 3.032-1.75.5.5 0 1 1 .866.5A4.5 4.5 0 0 1 8 12.5a4.5 4.5 0 0 1-3.898-2.25.5.5 0 0 1 .183-.683M7 6.5C7 7.328 6.552 8 6 8s-1-.672-1-1.5S5.448 5 6 5s1 .672 1 1.5m4 0c0 .828-.448 1.5-1 1.5s-1-.672-1-1.5S9.448 5 10 5s1 .672 1 1.5"/>
</svg>`,
  },
  Neutral: {
    claseBadge:
      "bg-secondary-subtle text-secondary border border-secondary-subtle",
    claseColor: "text-secondary",
    colorFondo: "rgba(100, 116, 139, 0.1)",
    tipoClima: "neutral",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="currentColor" class="bi bi-emoji-neutral" viewBox="0 0 16 16">
  <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16"/>
  <path d="M4 10.5a.5.5 0 0 0 .5.5h7a.5.5 0 0 0 0-1h-7a.5.5 0 0 0-.5.5m3-4C7 5.672 6.552 5 6 5s-1 .672-1 1.5S5.448 8 6 8s1-.672 1-1.5m4 0c0-.828-.448-1.5-1-1.5s-1 .672-1 1.5S9.448 8 10 8s1-.672 1-1.5"/>
</svg>`,
  },
  Abrumado: {
    claseBadge: "bg-warning-subtle text-warning border border-warning-subtle",
    claseColor: "text-warning",
    colorFondo: "rgba(255, 209, 102, 0.15)",
    tipoClima: "alerta",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="currentColor" class="bi bi-emoji-grimace" viewBox="0 0 16 16">
  <path d="M7 6.25c0 .69-.448 1.25-1 1.25s-1-.56-1-1.25S5.448 5 6 5s1 .56 1 1.25m3 1.25c.552 0 1-.56 1-1.25S10.552 5 10 5s-1 .56-1 1.25.448 1.25 1 1.25m2.98 3.25A1.5 1.5 0 0 1 11.5 12h-7a1.5 1.5 0 0 1-1.48-1.747v-.003A1.5 1.5 0 0 1 4.5 9h7a1.5 1.5 0 0 1 1.48 1.747zm-8.48.75h.25v-.75H3.531a1 1 0 0 0 .969.75m7 0a1 1 0 0 0 .969-.75H11.25v.75zm.969-1.25a1 1 0 0 0-.969-.75h-.25v.75zM4.5 9.5a1 1 0 0 0-.969.75H4.75V9.5zm1.75 2v-.75h-1v.75zm.5 0h1v-.75h-1zm1.5 0h1v-.75h-1zm1.5 0h1v-.75h-1zm1-2h-1v.75h1zm-1.5 0h-1v.75h1zm-1.5 0h-1v.75h1zm-1.5 0h-1v.75h1z"/>
  <path d="M8 16A8 8 0 1 0 8 0a8 8 0 0 0 0 16m0-1A7 7 0 1 1 8 1a7 7 0 0 1 0 14"/>
</svg>`,
  },
  Desmotivado: {
    claseBadge: "bg-secondary-subtle text-muted border border-secondary-subtle",
    claseColor: "text-muted",
    colorFondo: "rgba(148, 163, 184, 0.12)",
    tipoClima: "alerta",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="currentColor" class="bi bi-emoji-frown" viewBox="0 0 16 16">
  <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16"/>
  <path d="M4.285 12.433a.5.5 0 0 0 .683-.183A3.5 3.5 0 0 1 8 10.5c1.295 0 2.426.703 3.032 1.75a.5.5 0 0 0 .866-.5A4.5 4.5 0 0 0 8 9.5a4.5 4.5 0 0 0-3.898 2.25.5.5 0 0 0 .183.683M7 6.5C7 7.328 6.552 8 6 8s-1-.672-1-1.5S5.448 5 6 5s1 .672 1 1.5m4 0c0 .828-.448 1.5-1 1.5s-1-.672-1-1.5S9.448 5 10 5s1 .672 1 1.5"/>
</svg>`,
  },
  Frustrado: {
    claseBadge: "bg-danger-subtle text-danger border border-danger-subtle",
    claseColor: "text-danger",
    colorFondo: "rgba(239, 71, 111, 0.12)",
    tipoClima: "alerta",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="currentColor" class="bi bi-emoji-tear" viewBox="0 0 16 16">
  <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16"/>
  <path d="M6.831 11.43A3.1 3.1 0 0 1 8 11.196c.916 0 1.607.408 2.25.826.212.138.424-.069.282-.277-.564-.83-1.558-2.049-2.532-2.049-.53 0-1.066.361-1.536.824q.126.27.232.535.069.174.135.373ZM6 11.333C6 12.253 5.328 13 4.5 13S3 12.254 3 11.333c0-.706.882-2.29 1.294-2.99a.238.238 0 0 1 .412 0c.412.7 1.294 2.284 1.294 2.99M7 6.5C7 7.328 6.552 8 6 8s-1-.672-1-1.5S5.448 5 6 5s1 .672 1 1.5m4 0c0 .828-.448 1.5-1 1.5s-1-.672-1-1.5S9.448 5 10 5s1 .672 1 1.5m-1.5-3A.5.5 0 0 1 10 3c1.162 0 2.35.584 2.947 1.776a.5.5 0 1 1-.894.448C11.649 4.416 10.838 4 10 4a.5.5 0 0 1-.5-.5M7 3.5a.5.5 0 0 0-.5-.5c-1.162 0-2.35.584-2.947 1.776a.5.5 0 1 0 .894.448C4.851 4.416 5.662 4 6.5 4a.5.5 0 0 0 .5-.5"/>
</svg>`,
  },
};

// Evitamos inyección de HTML en los textos
function escaparHtml(cadena) {
  if (!cadena) return "";
  const elementoDiv = document.createElement("div");
  elementoDiv.textContent = cadena;
  return elementoDiv.innerHTML;
}

// Pasamos la fecha a formato legible (ej: 28 oct. 2026)
function formatearFechaHumana(cadenaFecha) {
  if (!cadenaFecha) return "Hoy";
  try {
    const partes = cadenaFecha.split("-");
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
    return cadenaFecha;
  } catch (error) {
    return cadenaFecha;
  }
}



// 1. Mostramos la última emoción que registró el usuario logueado
async function renderizarMiEstadoEmocional() {
  const usuarioRaw = localStorage.getItem(CLAVE_ALMACENAMIENTO_USUARIO);
  const usuario = usuarioRaw ? JSON.parse(usuarioRaw) : null;
  const proyectoId = obtenerIdProyectoActual();

  const todasLasEmociones = await cargarEmocionesProyecto(proyectoId);

  const miRegistro = usuario
    ? todasLasEmociones.find(
        (e) =>
          (e.usuario && e.usuario.id === usuario.id) ||
          (e.usuario &&
            (e.usuario.correo || e.usuario.email) ===
              (usuario.correo || usuario.email)) ||
          e.usuario === usuario.nombre,
      )
    : null;

  const contenedorIcono = document.getElementById("miEmocionContenedorIcono");
  const elementoNombre = document.getElementById("miEmocionNombre");
  const elementoDescripcion = document.getElementById("miEmocionDescripcion");
  const elementoFecha = document.getElementById("miEmocionFecha");

  if (miRegistro && miRegistro.emocion) {
    const nombreEmocionFormato =
      miRegistro.emocion.charAt(0).toUpperCase() +
      miRegistro.emocion.slice(1).toLowerCase();

    const config =
      CONFIGURACION_EMOCIONES[nombreEmocionFormato] ||
      CONFIGURACION_EMOCIONES["Motivado"];

    if (contenedorIcono) {
      contenedorIcono.innerHTML = config.svg;
      contenedorIcono.style.backgroundColor = config.colorFondo;
      const elementoSvg = contenedorIcono.querySelector("svg");
      if (elementoSvg) {
        elementoSvg.setAttribute("width", "26");
        elementoSvg.setAttribute("height", "26");
        elementoSvg.classList.add(...config.claseColor.split(" "));
      }
    }

    if (elementoNombre) {
      elementoNombre.textContent = nombreEmocionFormato;
      elementoNombre.className = `badge rounded-pill fw-semibold ${config.claseBadge}`;
    }

    const textoReflexion =
      miRegistro.comentario ||
      miRegistro.notasReflexion ||
      miRegistro.descripcion ||
      "";
    if (elementoDescripcion) {
      if (textoReflexion && textoReflexion.trim()) {
        elementoDescripcion.innerHTML = `<span class="fst-italic text-main">“${escaparHtml(textoReflexion)}”</span>`;
      } else {
        elementoDescripcion.innerHTML = `<span class="text-sub fst-italic">Sin comentarios adicionales.</span>`;
      }
    }

    if (elementoFecha) {
      elementoFecha.textContent = formatearFechaHumana(
        miRegistro.fechaRegistro || miRegistro.fecha,
      );
    }
  } else {
    // Si no ha registrado aún su emoción en la base de datos
    if (contenedorIcono) {
      contenedorIcono.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="currentColor" class="bi bi-emoji-smile text-secondary opacity-50" viewBox="0 0 16 16"><path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16"/><path d="M4.285 9.567a.5.5 0 0 1 .683.183A3.5 3.5 0 0 0 8 11.5a3.5 3.5 0 0 0 3.032-1.75.5.5 0 1 1 .866.5A4.5 4.5 0 0 1 8 12.5a4.5 4.5 0 0 1-3.898-2.25.5.5 0 0 1 .183-.683M7 6.5C7 7.328 6.552 8 6 8s-1-.672-1-1.5S5.448 5 6 5s1 .672 1 1.5m4 0c0 .828-.448 1.5-1 1.5s-1-.672-1-1.5S9.448 5 10 5s1 .672 1 1.5"/></svg>`;
      contenedorIcono.style.backgroundColor = "rgba(100, 116, 139, 0.08)";
    }
    if (elementoNombre) {
      elementoNombre.textContent = "Sin registrar";
      elementoNombre.className = "badge rounded-pill fw-semibold bg-secondary-subtle text-secondary";
    }
    if (elementoDescripcion) {
      elementoDescripcion.innerHTML = `<span class="text-sub fst-italic">Aún no has registrado tu balance emocional en este proyecto.</span>`;
    }
    if (elementoFecha) {
      elementoFecha.textContent = "--";
    }
  }
}

// 2. Mostramos el pulso de todo el equipo en la tabla (exclusivo para el líder)
async function renderizarPulsoEquipo() {
  const proyectoId = obtenerIdProyectoActual();
  const tablaPulso = document.getElementById("tablaPulsoIntegrantes");
  const badgeClima = document.getElementById("badgeClimaGeneralEquipo");
  const contenedorChips = document.getElementById("resumenChipsEmociones");
  const panelLider = document.getElementById("panelPulsoEquipoLider");
  const panelPrivado = document.getElementById("panelPulsoEquipoPrivado");
  const seccionPulsoLider = document.getElementById("seccionPulsoLider");

  // Traemos los integrantes del proyecto desde Spring Boot
  let miembros = [];
  const miembrosRaw = await cargarMiembrosParaPulso(proyectoId);
  if (Array.isArray(miembrosRaw)) {
    miembros = miembrosRaw.map((m) => {
      const u = m.usuario || {};
      return {
        id: m.id,
        usuarioId: u.id,
        nombre: `${u.nombre || "Usuario"} ${u.apellido || ""}`.trim(),
        correo: u.correo || "",
        rol: m.rol === "LIDER" || m.rol === "Líder" ? "Líder" : "Miembro",
      };
    });
  }

  // Verificamos si el usuario en sesión es el líder del proyecto
  const usuarioRaw = localStorage.getItem(CLAVE_ALMACENAMIENTO_USUARIO);
  const usuarioActual = usuarioRaw ? JSON.parse(usuarioRaw) : null;
  const miId = usuarioActual?.id;
  const miCorreo = (usuarioActual?.correo || usuarioActual?.email || "").toLowerCase();

  const registroMiembro = miembros.find((m) => {
    return (miId && m.usuarioId === miId) || (miCorreo && (m.correo || "").toLowerCase() === miCorreo);
  });
  const esLider = registroMiembro ? (registroMiembro.rol === "Líder") : false;

  // Si no es líder, protegemos la privacidad del equipo
  if (!esLider) {
    if (panelLider) panelLider.classList.add("d-none");
    if (panelPrivado) panelPrivado.classList.remove("d-none");
    return;
  } else {
    if (panelLider) panelLider.classList.remove("d-none");
    if (panelPrivado) panelPrivado.classList.add("d-none");
  }

  if (!tablaPulso) return;

  const todasLasEmociones = await cargarEmocionesProyecto(proyectoId);

  tablaPulso.innerHTML = "";

  if (miembros.length === 0) {
    tablaPulso.innerHTML = `
      <tr>
        <td colspan="4" class="text-center py-4 text-sub small">
          No hay integrantes registrados en el equipo.
        </td>
      </tr>
    `;
    if (badgeClima) badgeClima.textContent = "Sin datos";
    if (contenedorChips) contenedorChips.innerHTML = "";
    return;
  }

  let contadorPositivo = 0;
  let contadorNeutral = 0;
  let contadorAlerta = 0;

  miembros.forEach((miembro) => {
    // Buscamos si el integrante ya tiene una emoción guardada
    const registro = todasLasEmociones.find(
      (e) =>
        (e.usuario && e.usuario.id === miembro.usuarioId) ||
        (e.usuario && e.usuario.correo === miembro.correo) ||
        (e.usuario && e.usuario.nombre === miembro.nombre) ||
        e.usuario === miembro.nombre,
    );

    let nombreEmocion = "Sin registrar";
    let config = null;
    let descripcionTexto = `<span class="text-sub fst-italic small">Sin notas de sobrecarga</span>`;
    let fechaFormateada = "--";

    if (registro && registro.emocion) {
      const emocionRaw = registro.emocion;
      nombreEmocion =
        emocionRaw.charAt(0).toUpperCase() + emocionRaw.slice(1).toLowerCase();
      config =
        CONFIGURACION_EMOCIONES[nombreEmocion] ||
        CONFIGURACION_EMOCIONES["Neutral"];

      if (config.tipoClima === "positivo") contadorPositivo++;
      else if (config.tipoClima === "neutral") contadorNeutral++;
      else contadorAlerta++;

      const comentario = registro.comentario || registro.descripcion || "";
      descripcionTexto = comentario
        ? `<span class="text-main small">“${escaparHtml(comentario)}”</span>`
        : `<span class="text-sub fst-italic small">Sin comentarios adicionales</span>`;

      fechaFormateada = formatearFechaHumana(
        registro.fechaRegistro || registro.fecha,
      );
    }

    const iniciales = (miembro.nombre || "U")
      .trim()
      .split(" ")
      .map((p) => p[0])
      .join("")
      .substring(0, 2)
      .toUpperCase();

    const filaTabla = document.createElement("tr");
    filaTabla.className = "border-bottom border-light";
    filaTabla.innerHTML = `
      <td class="ps-3 py-3" style="min-width: 180px;">
        <div class="d-flex align-items-center gap-2 text-truncate">
          <div
            class="rounded-circle text-white d-flex align-items-center justify-content-center fw-bold flex-shrink-0 shadow-xs"
            style="width: 34px; height: 34px; font-size: 0.78rem; background-color: ${miembro.rol === "Líder" ? "#118AB2" : "#64748b"};"
          >
            ${iniciales}
          </div>
          <div class="text-truncate">
            <span class="d-block fw-bold text-main small text-truncate mb-0">${escaparHtml(miembro.nombre)}</span>
            <small class="text-sub d-block text-truncate" style="font-size: 0.75rem;">${escaparHtml(miembro.rol || "Miembro")}</small>
          </div>
        </div>
      </td>
      <td class="text-center py-3" style="min-width: 140px;">
        ${
          config
            ? `<span class="badge ${config.claseBadge} rounded-pill px-3 py-1 fw-semibold d-inline-flex align-items-center gap-1 shadow-xs" style="font-size: 0.75rem;">
                <span class="${config.claseColor} d-inline-flex align-items-center">${config.svg}</span>
                <span>${nombreEmocion}</span>
              </span>`
            : `<span class="badge bg-secondary-subtle text-secondary rounded-pill px-3 py-1 fw-semibold" style="font-size: 0.75rem;">Sin registrar</span>`
        }
      </td>
      <td class="py-3" style="min-width: 220px;">
        ${descripcionTexto}
      </td>
      <td class="text-end pe-3 py-3 small text-sub" style="min-width: 100px; font-size: 0.8rem;">
        ${fechaFormateada}
      </td>
    `;

    const iconoEnCelda = filaTabla.querySelector("td.text-center svg");
    if (iconoEnCelda) {
      iconoEnCelda.setAttribute("width", "13");
      iconoEnCelda.setAttribute("height", "13");
    }

    tablaPulso.appendChild(filaTabla);
  });

  // Mostramos si el equipo está con sobrecarga o en buen ritmo
  const totalRegistrados = contadorPositivo + contadorNeutral + contadorAlerta;
  if (badgeClima) {
    if (totalRegistrados === 0) {
      badgeClima.innerHTML = `<span>Sin datos registrados</span>`;
      badgeClima.className =
        "badge bg-light text-sub border border-custom rounded-pill fw-medium d-inline-flex align-items-center";
    } else if (contadorAlerta > 0) {
      badgeClima.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="currentColor" class="bi bi-exclamation-triangle-fill me-1" viewBox="0 0 16 16">
          <path d="M8.982 1.566a1.13 1.13 0 0 0-1.96 0L.165 13.233c-.457.778.091 1.767.98 1.767h13.713c.889 0 1.438-.99.98-1.767zM8 5c.535 0 .954.462.9.995l-.35 3.507a.552.552 0 0 1-1.1 0L7.1 5.995A.905.905 0 0 1 8 5m.002 6a1 1 0 1 1 0 2 1 1 0 0 1 0-2"/>
        </svg>
        <span>Carga de trabajo elevada</span>
      `;
      badgeClima.className =
        "badge bg-warning-subtle text-warning border border-warning-subtle rounded-pill fw-semibold d-inline-flex align-items-center";
    } else {
      badgeClima.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" fill="currentColor" class="bi bi-circle-fill me-1 text-success" viewBox="0 0 16 16">
          <circle cx="8" cy="8" r="8"/>
        </svg>
        <span>Clima equilibrado y saludable</span>
      `;
      badgeClima.className =
        "badge bg-success-subtle text-success border border-success-subtle rounded-pill fw-semibold d-inline-flex align-items-center";
    }
  }

  // Contador rápido de cuántos están bien y cuántos saturados
  if (contenedorChips) {
    contenedorChips.innerHTML = `
      <span class="badge bg-light text-main border border-custom rounded-pill px-2 py-1 small fw-medium d-inline-flex align-items-center gap-1" title="Integrantes con buen ritmo">
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="currentColor" class="bi bi-star-fill text-warning" viewBox="0 0 16 16">
          <path d="M3.612 15.443c-.386.198-.824-.149-.746-.592l.83-4.73L.173 6.765c-.329-.314-.158-.888.283-.95l4.898-.696L7.538.792c.197-.39.73-.39.927 0l2.184 4.327 4.898.696c.441.062.612.636.282.95l-3.522 3.356.83 4.73c.078.443-.36.79-.746.592L8 13.187l-4.389 2.256z"/>
        </svg>
        <span>${contadorPositivo} en buen ritmo</span>
      </span>
      ${
        contadorAlerta > 0
          ? `
        <span class="badge bg-danger-subtle text-danger border border-danger-subtle rounded-pill px-2 py-1 small fw-medium d-inline-flex align-items-center gap-1">
          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="currentColor" class="bi bi-exclamation-triangle-fill text-danger" viewBox="0 0 16 16">
            <path d="M8.982 1.566a1.13 1.13 0 0 0-1.96 0L.165 13.233c-.457.778.091 1.767.98 1.767h13.713c.889 0 1.438-.99.98-1.767zM8 5c.535 0 .954.462.9.995l-.35 3.507a.552.552 0 0 1-1.1 0L7.1 5.995A.905.905 0 0 1 8 5m.002 6a1 1 0 1 1 0 2 1 1 0 0 1 0-2"/>
          </svg>
          <span>${contadorAlerta} con sobrecarga</span>
        </span>
      `
          : ""
      }
    `;
  }
}

// 3. Guardar o actualizar la emoción en la base de datos
function configurarModalEmocion() {
  const formulario = document.getElementById("formActualizarEmocion");
  if (!formulario) return;

  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();

    const radioSeleccionado = document.querySelector(
      'input[name="opcionEmocion"]:checked',
    );
    const inputDescripcion = document.getElementById("inputDescripcionEmocion");
    const usuarioRaw = localStorage.getItem(CLAVE_ALMACENAMIENTO_USUARIO);
    const usuario = usuarioRaw ? JSON.parse(usuarioRaw) : null;
    const proyectoId = obtenerIdProyectoActual();

    if (!usuario) {
      alert("Debes iniciar sesión para registrar tu estado anímico.");
      return;
    }

    if (!radioSeleccionado) return;

    const emocionSeleccionada = radioSeleccionado.value.toUpperCase();
    const comentariosTexto = inputDescripcion
      ? inputDescripcion.value.trim()
      : "";

    try {
      const respuestaGuardado = await guardarEstadoEmocionalApi(
        proyectoId,
        usuario.id,
        usuario.correo,
        usuario.nombre,
        emocionSeleccionada,
        comentariosTexto
      );

      if (!respuestaGuardado.ok) {
        const errorTexto = await respuestaGuardado.text();
        console.error(
          "Error del backend al guardar emoción:",
          respuestaGuardado.status,
          errorTexto,
        );
      }

      await renderizarMiEstadoEmocional();
      await renderizarPulsoEquipo();
    } catch (error) {
      console.error("Error al guardar emoción en la base de datos:", error);
    }

    const elementoModal = document.getElementById("modalActualizarEmocion");
    if (elementoModal && window.bootstrap) {
      const modal =
        bootstrap.Modal.getInstance(elementoModal) ||
        bootstrap.Modal.getOrCreateInstance(elementoModal);
      if (modal) modal.hide();
    }
  });
}

// 4. Cargamos todo al iniciar la página
document.addEventListener("DOMContentLoaded", async () => {
  renderizarMiEstadoEmocional();
  renderizarPulsoEquipo();
  configurarModalEmocion();
});

// Funciones disponibles de forma global
window.renderMiEstadoEmocional = renderizarMiEstadoEmocional;
window.renderPulsoEquipo = renderizarPulsoEquipo;
window.CONFIG_EMOCIONES = CONFIGURACION_EMOCIONES;
