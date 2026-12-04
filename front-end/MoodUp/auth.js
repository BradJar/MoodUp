(function () {
  const fetchOriginal = window.fetch;
  const API_BASE = window.API_BASE_URL || "http://localhost:8080/api";

  window.fetch = async function (url, opciones = {}) {
    const urlStr = typeof url === "string" ? url : url.url;

    // Solo agregamos el token a peticiones hacia tu API de Spring Boot
    if (urlStr && urlStr.startsWith(API_BASE)) {
      const token =
        localStorage.getItem("moodup_token") ||
        JSON.parse(localStorage.getItem("moodup_user") || "{}").token;

      if (token) {
        opciones.headers = {
          ...(opciones.headers || {}),
          Authorization: `Bearer ${token}`,
        };
      }
    }

    const respuesta = await fetchOriginal(url, opciones);

    // Si el token expiró o es inválido, cerramos sesión y redirigimos a la página de error 401
    if (
      respuesta.status === 401 &&
      !urlStr.includes("/auth/login") &&
      !window.location.pathname.endsWith("login.html") &&
      !window.location.pathname.endsWith("error.html")
    ) {
      localStorage.removeItem("moodup_token");
      localStorage.removeItem("moodup_user");
      window.location.replace("error.html?code=401");
    }

    return respuesta;
  };

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".modal").forEach((modalEl) => {
      modalEl.addEventListener("hide.bs.modal", () => {
        if (document.activeElement) document.activeElement.blur();
      });
    });
  });
})();
