(function () {
  const ICONS = {
    "shield-lock": `
      <svg xmlns="http://www.w3.org/2000/svg" width="30" height="30" fill="currentColor" class="bi bi-shield-lock" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M5.338 1.59a61 61 0 0 0-2.837.856.48.48 0 0 0-.328.39c-.554 4.157.726 7.19 2.253 9.188a10.7 10.7 0 0 0 2.287 2.233c.346.244.652.42.893.533q.18.085.293.118a1 1 0 0 0 .101.025 1 1 0 0 0 .1-.025q.114-.034.294-.118c.24-.113.547-.29.893-.533a10.7 10.7 0 0 0 2.287-2.233c1.527-1.997 2.807-5.031 2.253-9.188a.48.48 0 0 0-.328-.39c-.651-.213-1.75-.56-2.837-.855C9.552 1.29 8.531 1.067 8 1.067c-.53 0-1.552.223-2.662.524zM5.072.56C6.157.265 7.31 0 8 0s1.843.265 2.928.56c1.11.3 2.229.655 2.887.87a1.54 1.54 0 0 1 1.044 1.262c.596 4.477-.787 7.795-2.465 9.99a11.8 11.8 0 0 1-2.517 2.453 7 7 0 0 1-1.048.625c-.28.132-.581.24-.829.24s-.548-.108-.829-.24a7 7 0 0 1-1.048-.625 11.8 11.8 0 0 1-2.517-2.453C1.928 10.487.545 7.169 1.141 2.692A1.54 1.54 0 0 1 2.185 1.43 63 63 0 0 1 5.072.56"/>
        <path d="M9.5 6.5a1.5 1.5 0 0 1-1 1.415l.385 1.99a.5.5 0 0 1-.491.595h-.788a.5.5 0 0 1-.49-.595l.384-1.99a1.5 1.5 0 1 1 2-1.415"/>
      </svg>`,
    "slash-circle": `
      <svg xmlns="http://www.w3.org/2000/svg" width="30" height="30" fill="currentColor" class="bi bi-slash-circle" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16"/>
        <path d="M11.354 4.646a.5.5 0 0 0-.708 0l-6 6a.5.5 0 0 0 .708.708l6-6a.5.5 0 0 0 0-.708"/>
      </svg>`,
    compass: `
      <svg xmlns="http://www.w3.org/2000/svg" width="30" height="30" fill="currentColor" class="bi bi-compass" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M8 16.016a7.5 7.5 0 0 0 1.962-14.74A1 1 0 0 0 9 0H7a1 1 0 0 0-.962 1.276A7.5 7.5 0 0 0 8 16.016m6.5-7.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0"/>
        <path d="m6.94 7.44 4.95-2.83-2.83 4.95-4.949 2.83 2.828-4.95z"/>
      </svg>`,
    "exclamation-triangle": `
      <svg xmlns="http://www.w3.org/2000/svg" width="30" height="30" fill="currentColor" class="bi bi-exclamation-triangle" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M7.938 2.016A.13.13 0 0 1 8.002 2a.13.13 0 0 1 .063.016.15.15 0 0 1 .054.057l6.857 11.667c.036.06.035.124.002.183a.2.2 0 0 1-.054.06.1.1 0 0 1-.066.017H1.146a.1.1 0 0 1-.066-.017.2.2 0 0 1-.054-.06.18.18 0 0 1 .002-.183L7.884 2.073a.15.15 0 0 1 .054-.057m1.044-.45a1.13 1.13 0 0 0-1.96 0L.165 13.233c-.457.778.091 1.767.98 1.767h13.713c.889 0 1.438-.99.98-1.767z"/>
        <path d="M7.002 12a1 1 0 1 1 2 0 1 1 0 0 1-2 0M7.1 5.995a.905.905 0 1 1 1.8 0l-.35 3.507a.552.552 0 0 1-1.1 0z"/>
      </svg>`,
  };

  function tieneSesionActiva() {
    const token = localStorage.getItem("moodup_token");
    const rawUser = localStorage.getItem("moodup_user");
    if (!token || !rawUser) return false;
    try {
      const parsed = JSON.parse(rawUser);
      return Boolean(parsed && typeof parsed === "object");
    } catch {
      return false;
    }
  }

  const haySesion = tieneSesionActiva();

  const CONFIG_ERRORES = {
    401: {
      code: "401",
      title: "Sesión requerida",
      description:
        "No has iniciado sesión o tu sesión expiró. Inicia sesión para acceder a esta sección.",
      technical: "HTTP 401 · UNAUTHORIZED",
      badgeClass: "bg-warning-subtle text-warning",
      icon: "shield-lock",
      primaryLabel: "Iniciar sesión",
      primaryHref: "login.html",
    },
    403: {
      code: "403",
      title: "Acceso denegado",
      description:
        "No tienes permisos de administrador para acceder a este panel.",
      technical: "HTTP 403 · FORBIDDEN",
      badgeClass: "bg-danger-subtle text-danger",
      icon: "slash-circle",
      primaryLabel: haySesion ? "Volver a mi Dashboard" : "Iniciar sesión",
      primaryHref: haySesion ? "dashboard.html" : "login.html",
    },
    404: {
      code: "404",
      title: "Página no encontrada",
      description:
        "El recurso o proyecto que buscas no existe o fue eliminado.",
      technical: "HTTP 404 · NOT_FOUND",
      badgeClass: "bg-primary-subtle text-primary",
      icon: "compass",
      primaryLabel: haySesion ? "Volver al Dashboard" : "Ir al inicio",
      primaryHref: haySesion ? "dashboard.html" : "index.html",
    },
    500: {
      code: "500",
      title: "Error del servidor",
      description:
        "Ocurrió un problema inesperado al conectar con MoodUp. Inténtalo nuevamente en unos momentos.",
      technical: "HTTP 500 · INTERNAL_SERVER_ERROR",
      badgeClass: "bg-danger-subtle text-danger",
      icon: "exclamation-triangle",
      primaryLabel: "Reintentar",
      primaryHref: haySesion ? "dashboard.html" : "index.html",
      isRetry: true,
    },
  };

  document.addEventListener("DOMContentLoaded", () => {
    const params = new URLSearchParams(window.location.search);
    const rawCode = (params.get("code") || "404").trim();
    const customMsg = (params.get("msg") || "").trim();

    const config = CONFIG_ERRORES[rawCode] || CONFIG_ERRORES["404"];

    document.title = `MoodUp - Error ${config.code}`;

    const badgeEl = document.getElementById("errorBadge");
    const codeEl = document.getElementById("errorCode");
    const titleEl = document.getElementById("errorTitle");
    const descEl = document.getElementById("errorDescription");
    const techEl = document.getElementById("errorTechnical");
    const primaryBtn = document.getElementById("btnPrimaryAction");
    const secondaryBtn = document.getElementById("btnSecondaryAction");

    if (badgeEl) {
      badgeEl.className = `rounded-circle d-inline-flex align-items-center justify-content-center ${config.badgeClass}`;
      badgeEl.innerHTML = ICONS[config.icon];
    }

    if (codeEl) codeEl.textContent = config.code;
    if (titleEl) titleEl.textContent = config.title;
    if (descEl) descEl.textContent = customMsg || config.description;
    if (techEl) techEl.textContent = config.technical;

    if (primaryBtn) {
      primaryBtn.textContent = config.primaryLabel;
      primaryBtn.href = config.primaryHref;
      if (config.isRetry) {
        primaryBtn.addEventListener("click", (e) => {
          if (document.referrer && !document.referrer.includes("error.html")) {
            e.preventDefault();
            window.location.href = document.referrer;
          }
        });
      }
    }

    if (secondaryBtn) {
      const puedeVolverAtras =
        window.history.length > 1 &&
        Boolean(document.referrer) &&
        !document.referrer.includes("error.html");

      if (puedeVolverAtras) {
        secondaryBtn.textContent = "Volver atrás";
        secondaryBtn.addEventListener("click", () => {
          window.history.back();
        });
      } else {
        secondaryBtn.textContent = "Ir al inicio";
        secondaryBtn.addEventListener("click", () => {
          window.location.href = "index.html";
        });
      }
    }
  });
})();
