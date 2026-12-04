var CLAVE_ALMACENAMIENTO_USUARIO = "moodup_user";
var API_BASE = window.API_BASE_URL || "http://localhost:8080/api";
var API_USUARIOS = window.API_USUARIOS || `${API_BASE}/usuarios`;

// 1. Revisamos si hay sesión iniciada; si no, va al login
function obtenerUsuarioAutenticado() {
  const datosUsuarioRaw = localStorage.getItem(CLAVE_ALMACENAMIENTO_USUARIO);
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
var obtenerUsuarioActual = obtenerUsuarioAutenticado;

// Cierra la sesión activa borrando el localStorage
function manejarCierreSesion(evento) {
  if (evento) evento.preventDefault();
  localStorage.removeItem(CLAVE_ALMACENAMIENTO_USUARIO);
  window.location.href = "login.html";
}

// 2. Sacamos las iniciales del usuario para mostrarlas en su avatar
function obtenerIniciales(nombre, apellido) {
  const nombreLimpio = (nombre || "").trim();
  const apellidoLimpio = (apellido || "").trim();

  if (nombreLimpio && apellidoLimpio) {
    return (nombreLimpio[0] + apellidoLimpio[0]).toUpperCase();
  }
  if (nombreLimpio.length >= 2) {
    return nombreLimpio.substring(0, 2).toUpperCase();
  }
  if (nombreLimpio.length === 1) {
    return nombreLimpio.toUpperCase();
  }
  return "U";
}

// 3. Mostramos los datos actuales en el formulario y la barra lateral
function renderizarDatosPerfil(usuario) {
  if (!usuario) return;

  const nombreLimpio = usuario.nombre || "";
  const apellidoLimpio = usuario.apellido || usuario.apellidos || "";
  const correoLimpio = usuario.correo || usuario.email || "";
  const iniciales = obtenerIniciales(nombreLimpio, apellidoLimpio);

  // Llenamos los inputs del formulario principal
  const campoNombre = document.getElementById("nombreUsuario");
  const campoApellido = document.getElementById("apellidoUsuario");
  const campoCorreo = document.getElementById("correoUsuario");

  if (campoNombre) campoNombre.value = nombreLimpio;
  if (campoApellido) campoApellido.value = apellidoLimpio;
  if (campoCorreo) campoCorreo.value = correoLimpio;

  // Tarjeta lateral con la vista previa del perfil
  const previewNombre = document.getElementById("nombreCompletoPreview");
  const previewCorreo = document.getElementById("correoPreview");
  const previewAvatar = document.getElementById("avatarVistaPrevia");
  const displayEmailActual = document.getElementById("emailActualDisplay");

  const nombreCompleto =
    `${nombreLimpio} ${apellidoLimpio}`.trim() || nombreLimpio;

  if (previewNombre) previewNombre.textContent = nombreCompleto;
  if (previewCorreo) previewCorreo.textContent = correoLimpio;
  if (displayEmailActual) displayEmailActual.textContent = correoLimpio;

  if (previewAvatar) {
    previewAvatar.textContent = iniciales;
    previewAvatar.style.backgroundColor = "#118AB2";
    previewAvatar.style.color = "#FFFFFF";
  }

  // Nombre e iniciales en el sidebar
  const sidebarNombre = document.getElementById("nombreUsuarioSidebar");
  const sidebarAvatar = document.getElementById("sidebarAvatarIniciales");

  if (sidebarNombre) {
    sidebarNombre.textContent = nombreLimpio;
    sidebarNombre.title = nombreCompleto;
  }
  if (sidebarAvatar) {
    sidebarAvatar.textContent = iniciales;
    sidebarAvatar.style.backgroundColor = "#118AB2";
    sidebarAvatar.style.color = "#FFFFFF";
  }
}

// 4. Guardamos los cambios de nombre y apellido en localStorage y en la BD
function configurarFormularioPerfil(usuario) {
  const formulario = document.getElementById("formConfiguracion");
  const botonRestablecer = document.getElementById("btnRestablecerCambios");

  if (formulario) {
    formulario.addEventListener("submit", async (evento) => {
      evento.preventDefault();

      const campoNombre = document.getElementById("nombreUsuario");
      const campoApellido = document.getElementById("apellidoUsuario");

      const nombre = campoNombre ? campoNombre.value.trim() : "";
      const apellido = campoApellido ? campoApellido.value.trim() : "";

      if (!nombre) return;

      const usuarioActual = obtenerUsuarioAutenticado();
      if (!usuarioActual) return;

      const usuarioActualizado = {
        ...usuarioActual,
        nombre: nombre,
        apellido: apellido,
        apellidos: apellido,
      };

      // Guardamos en el navegador
      localStorage.setItem(
        CLAVE_ALMACENAMIENTO_USUARIO,
        JSON.stringify(usuarioActualizado),
      );

      // Guardamos los cambios en Spring Boot
      if (usuarioActual.id) {
        try {
          await fetch(`${API_USUARIOS}/${usuarioActual.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(usuarioActualizado),
          });
        } catch (error) {
          console.log("Aviso: actualización local guardada.");
        }
      }

      renderizarDatosPerfil(usuarioActualizado);
      mostrarToastNotificacion("Información personal actualizada con éxito.");
    });
  }

  if (botonRestablecer) {
    botonRestablecer.addEventListener("click", () => {
      const usuarioActual = obtenerUsuarioAutenticado();
      if (usuarioActual) {
        setTimeout(() => renderizarDatosPerfil(usuarioActual), 10);
      }
    });
  }
}

// 5. Flujo para cambiar el correo con código de seguridad
function configurarFlujoCorreo() {
  const botonEnviarCodigo = document.getElementById("btnEnviarCodigoActual");
  const formularioPaso1 = document.getElementById("formVerificarActual");
  const formularioPaso2 = document.getElementById("formNuevoCorreo");

  if (botonEnviarCodigo) {
    botonEnviarCodigo.addEventListener("click", () => {
      const campoCodigo = document.getElementById("codigoSeguridadActual");
      if (campoCodigo) campoCodigo.value = "123456";
      mostrarToastNotificacion("Código de seguridad: 123456");
    });
  }

  if (formularioPaso1) {
    formularioPaso1.addEventListener("submit", (evento) => {
      evento.preventDefault();
      const campoCodigo = document.getElementById("codigoSeguridadActual");
      const codigo = campoCodigo ? campoCodigo.value.trim() : "";

      if (codigo === "123456") {
        const modalPaso1El = document.getElementById("modalVerificarActual");
        const modalPaso1 = bootstrap.Modal.getInstance(modalPaso1El);
        if (modalPaso1) modalPaso1.hide();

        const modalPaso2El = document.getElementById(
          "modalIngresarNuevoCorreo",
        );
        if (modalPaso2El) {
          const modalPaso2 = bootstrap.Modal.getOrCreateInstance(modalPaso2El);
          modalPaso2.show();
        }
      } else {
        alert("Código incorrecto.");
      }
    });
  }

  if (formularioPaso2) {
    formularioPaso2.addEventListener("submit", async (evento) => {
      evento.preventDefault();
      const campoNuevo = document.getElementById("nuevoCorreoInput");
      const campoConfirmar = document.getElementById(
        "confirmarNuevoCorreoInput",
      );

      const nuevoCorreo = campoNuevo
        ? campoNuevo.value.trim().toLowerCase()
        : "";
      const confirmarCorreo = campoConfirmar
        ? campoConfirmar.value.trim().toLowerCase()
        : "";

      if (!nuevoCorreo || nuevoCorreo !== confirmarCorreo) {
        alert("Las direcciones de correo no coinciden.");
        return;
      }

      const usuarioActual = obtenerUsuarioAutenticado();
      if (!usuarioActual) return;

      const usuarioActualizado = {
        ...usuarioActual,
        correo: nuevoCorreo,
        email: nuevoCorreo,
      };

      localStorage.setItem(
        CLAVE_ALMACENAMIENTO_USUARIO,
        JSON.stringify(usuarioActualizado),
      );

      if (usuarioActual.id) {
        try {
          await fetch(`${API_USUARIOS}/${usuarioActual.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(usuarioActualizado),
          });
        } catch (error) {
          console.log("Aviso: correo actualizado localmente.");
        }
      }

      renderizarDatosPerfil(usuarioActualizado);

      const modalPaso2El = document.getElementById("modalIngresarNuevoCorreo");
      const modalPaso2 = bootstrap.Modal.getInstance(modalPaso2El);
      if (modalPaso2) modalPaso2.hide();

      formularioPaso2.reset();
      if (formularioPaso1) formularioPaso1.reset();
      mostrarToastNotificacion("Correo electrónico actualizado correctamente.");
    });
  }
}

// 6. Flujo para cambiar la contraseña validando la anterior
function configurarFlujoContrasena() {
  const formularioContrasena = document.getElementById("formCambiarPassword");
  if (!formularioContrasena) return;

  formularioContrasena.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const actual = document.getElementById("passwordActual")?.value;
    const nueva = document.getElementById("passwordNueva")?.value;
    const confirmar = document.getElementById("passwordConfirmar")?.value;

    const usuarioActual = obtenerUsuarioAutenticado();
    if (!usuarioActual) return;

    if (usuarioActual.contrasena && usuarioActual.contrasena !== actual) {
      alert("La contraseña actual es incorrecta.");
      return;
    }

    if (!nueva || nueva.length < 6) {
      alert("La nueva contraseña debe tener mínimo 6 caracteres.");
      return;
    }

    if (nueva !== confirmar) {
      alert("La confirmación de la contraseña no coincide.");
      return;
    }

    const usuarioActualizado = {
      ...usuarioActual,
      contrasena: nueva,
    };

    localStorage.setItem(
      CLAVE_ALMACENAMIENTO_USUARIO,
      JSON.stringify(usuarioActualizado),
    );

    if (usuarioActual.id) {
      try {
        await fetch(`${API_USUARIOS}/${usuarioActual.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(usuarioActualizado),
        });
      } catch (error) {
        console.log("Aviso: contraseña actualizada localmente.");
      }
    }

    const modalEl = document.getElementById("modalCambiarPassword");
    const modal = bootstrap.Modal.getInstance(modalEl);
    if (modal) modal.hide();

    formularioContrasena.reset();
    mostrarToastNotificacion("Contraseña actualizada con éxito.");
  });
}

function configurarControlesContrasena() {
  const rutaOjo =
    '<path d="M16 8s-3-5.5-8-5.5S0 8 0 8s3 5.5 8 5.5S16 8 16 8M1.173 8a13 13 0 0 1 1.66-2.043C4.12 4.668 5.88 3.5 8 3.5s3.879 1.168 5.168 2.457A13 13 0 0 1 14.828 8q-.086.13-.195.288c-.335.48-.83 1.12-1.465 1.755C11.879 11.332 10.119 12.5 8 12.5s-3.879-1.168-5.168-2.457A13 13 0 0 1 1.172 8z"/><path d="M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M4.5 8a3.5 3.5 0 1 1 7 0 3.5 3.5 0 0 1-7 0"/>';
  const rutaOjoCerrado =
    '<path d="M13.359 11.238C15.06 9.72 16 8 16 8s-3-5.5-8-5.5a7 7 0 0 0-2.79.588l.77.771A6 6 0 0 1 8 3.5c2.12 0 3.879 1.168 5.168 2.457A13 13 0 0 1 14.828 8q-.086.13-.195.288c-.335.48-.83 1.12-1.465 1.755q-.247.248-.517.486z"/><path d="M11.297 9.176a3.5 3.5 0 0 0-4.474-4.474l.823.823a2.5 2.5 0 0 1 2.829 2.829zm-2.943 1.299.822.822a3.5 3.5 0 0 1-4.474-4.474l.823.823a2.5 2.5 0 0 0 2.829 2.829"/><path d="M3.35 5.47q-.27.24-.518.487A13 13 0 0 0 1.172 8l.195.288c.335.48.83 1.12 1.465 1.755C4.121 11.332 5.881 12.5 8 12.5c.716 0 1.39-.133 2.02-.36l.77.772A7 7 0 0 1 8 13.5C3 13.5 0 8 0 8s.939-1.721 2.641-3.238l.708.709zm10.296 8.884-12-12 .708-.708 12 12z"/>';

  document.querySelectorAll(".toggle-password").forEach((boton) => {
    const grupo = boton.closest(".input-group");
    const input = grupo?.querySelector("input");
    const icono = boton.querySelector("svg");
    if (!input || !icono) return;

    boton.addEventListener("click", () => {
      const mostrar = input.type === "password";
      input.type = mostrar ? "text" : "password";
      boton.setAttribute(
        "aria-label",
        mostrar ? "Ocultar contraseña" : "Mostrar contraseña",
      );
      icono.classList.toggle("bi-eye", !mostrar);
      icono.classList.toggle("bi-eye-slash", mostrar);
      icono.innerHTML = mostrar ? rutaOjoCerrado : rutaOjo;
    });
  });

  const inputNueva = document.getElementById("passwordNueva");
  const contenedorFuerza = document.getElementById(
    "contenedorFuerzaPassword",
  );
  if (!inputNueva || !contenedorFuerza) return;

  inputNueva.addEventListener("input", () => {
    const barra = contenedorFuerza.querySelector(".progress-bar");
    const texto = contenedorFuerza.querySelector("small");
    if (!barra || !texto) return;

    const contrasena = inputNueva.value;
    const criterios = [
      contrasena.length >= 8,
      /[A-ZÁÉÍÓÚÜÑ]/.test(contrasena),
      /\d/.test(contrasena),
      /[^\p{L}\p{N}\s]/u.test(contrasena),
    ];
    const puntuacion = criterios.filter(Boolean).length;
    const colores = ["bg-danger", "bg-warning", "bg-info", "bg-success"];
    const etiquetas = ["Débil", "Regular", "Buena", "Fuerte"];

    if (puntuacion === 0) {
      contenedorFuerza.classList.add("d-none");
      barra.style.width = "0%";
      barra.setAttribute("aria-valuenow", "0");
      barra.classList.remove(...colores);
      texto.textContent = "";
      return;
    }

    contenedorFuerza.classList.remove("d-none");
    barra.classList.remove(...colores);
    barra.classList.add(colores[puntuacion - 1]);
    barra.style.width = `${puntuacion * 25}%`;
    barra.setAttribute("aria-valuenow", String(puntuacion * 25));
    texto.textContent = etiquetas[puntuacion - 1];
  });
}

// 7. Mensaje flotante (toast) para confirmar que se guardó
function mostrarToastNotificacion(mensaje) {
  const toastEl = document.getElementById("toastConfiguracion");
  const msgEl = document.getElementById("toastMensajeConfiguracion");
  if (toastEl && window.bootstrap) {
    if (msgEl) msgEl.textContent = mensaje;
    const toast = bootstrap.Toast.getOrCreateInstance(toastEl, { delay: 3500 });
    toast.show();
  }
}

// 8. Cargamos el perfil al iniciar la página
document.addEventListener("DOMContentLoaded", () => {
  configurarControlesContrasena();

  const usuario = obtenerUsuarioAutenticado();
  if (!usuario) return;

  renderizarDatosPerfil(usuario);
  configurarFormularioPerfil(usuario);
  configurarFlujoCorreo();
  configurarFlujoContrasena();

  const botonCerrarSesion = document.getElementById("btnCerrarSesion");
  if (botonCerrarSesion) {
    botonCerrarSesion.addEventListener("click", manejarCierreSesion);
  }
});

// Funciones disponibles de forma global
window.getAuthenticatedUser = obtenerUsuarioAutenticado;
window.handleLogout = manejarCierreSesion;
window.renderizarDatosPerfil = renderizarDatosPerfil;
window.mostrarToast = mostrarToastNotificacion;
