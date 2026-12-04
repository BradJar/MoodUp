(() => {
  const claveEstado = "moodup_sidebar_collapsed";
  const boton = document.getElementById("btnColapsarSidebar");
  const estadoGuardado = localStorage.getItem(claveEstado) === "true";

  document.body.classList.toggle("sidebar-collapsed", estadoGuardado);
  if (!boton) return;

  const actualizarAccesibilidad = (colapsado) => {
    boton.setAttribute("aria-expanded", String(!colapsado));
    boton.setAttribute(
      "aria-label",
      colapsado ? "Expandir menú lateral" : "Contraer menú lateral",
    );
    boton.title = colapsado ? "Expandir menú lateral" : "Contraer menú lateral";
  };

  actualizarAccesibilidad(estadoGuardado);

  boton.addEventListener("click", () => {
    const colapsado = document.body.classList.toggle("sidebar-collapsed");
    localStorage.setItem(claveEstado, String(colapsado));
    actualizarAccesibilidad(colapsado);
  });
})();

document.addEventListener("DOMContentLoaded", () => {
  const menu = document.getElementById("menuNavegacion");
  if (!menu || menu.querySelector("#navLinkAdmin")) return;
  if (window.location.pathname.toLowerCase().endsWith("/admin.html")) return;

  const usuarioGuardado = localStorage.getItem("moodup_user");
  if (!usuarioGuardado) return;

  let usuario;
  try {
    usuario = JSON.parse(usuarioGuardado);
  } catch (error) {
    console.error("No se pudo leer el usuario guardado:", error);
    return;
  }
  if (!usuario || typeof usuario !== "object") return;

  const roles = Array.isArray(usuario.roles) ? usuario.roles : [];
  const esAdmin =
    roles.includes("ROLE_ADMIN") ||
    roles.includes("ADMIN") ||
    usuario.rol === "ADMIN";
  if (!esAdmin) return;

  const item = document.createElement("li");
  item.className = "nav-item";
  item.innerHTML = `
    <a href="admin.html" class="nav-link d-flex align-items-center gap-2" id="navLinkAdmin">
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-shield-lock" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M5.338.056a.5.5 0 0 0-.635.058L1.605 3.212a.5.5 0 0 0-.147.354v3.383c0 3.81 2.67 6.87 6.372 8.95a.5.5 0 0 0 .49 0c3.702-2.08 6.372-5.14 6.372-8.95V3.566a.5.5 0 0 0-.147-.354L11.297.114a.5.5 0 0 0-.635-.058L8 1.382zM8 2.51l2.934-1.64 2.268 2.395V6.95c0 3.13-2.123 5.76-5.202 7.57-3.08-1.81-5.202-4.44-5.202-7.57V3.265L5.066.87z"/>
        <path d="M8 4a2 2 0 0 0-2 2v1.1a1.5 1.5 0 0 0-1 1.4v2a1.5 1.5 0 0 0 1.5 1.5h3A1.5 1.5 0 0 0 11 10.5v-2a1.5 1.5 0 0 0-1-1.4V6a2 2 0 0 0-2-2m-1 2a1 1 0 1 1 2 0v1H7zm-.5 2.5a.5.5 0 0 1 .5-.5h2a.5.5 0 0 1 .5.5v2a.5.5 0 0 1-.5.5H7a.5.5 0 0 1-.5-.5z"/>
      </svg>
      <span>Panel Admin</span>
    </a>
  `;
  menu.appendChild(item);
});
