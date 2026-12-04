var API_BASE = window.API_BASE_URL || "http://localhost:8080/api";
var API_USUARIOS = `${API_BASE}/usuarios`;
const expresionRegularCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Marcamos el error en el input si algo está mal o lo limpiamos si es válido
function establecerValidacionCampo(idCampo, mensajeError) {
  const campoInput = document.getElementById(idCampo);
  const elementoError = document.getElementById(`error-${idCampo}`);

  if (!campoInput) return;

  if (mensajeError) {
    campoInput.classList.add("is-invalid");
    campoInput.classList.remove("is-valid");
    if (elementoError) elementoError.textContent = mensajeError;
  } else {
    campoInput.classList.remove("is-invalid", "is-valid");
    if (elementoError) elementoError.textContent = "";
  }
}

// Limpiamos los estilos de error de todos los campos del formulario
function limpiarTodasLasValidaciones() {
  const identificadoresCampos = [
    "floatingName",
    "floatingLastName",
    "floatingInput",
    "floatingPassword",
    "floatingConfirmPassword",
  ];

  identificadoresCampos.forEach((id) => {
    const campo = document.getElementById(id);
    const mensaje = document.getElementById(`error-${id}`);
    if (campo) campo.classList.remove("is-invalid", "is-valid");
    if (mensaje) mensaje.textContent = "";
  });

  const casillaTerminos = document.getElementById("checkTerminos");
  const etiquetaTerminos = document.getElementById("labelTerminos");
  if (casillaTerminos) casillaTerminos.classList.remove("is-invalid");
  if (etiquetaTerminos) {
    etiquetaTerminos.classList.remove("text-danger");
    etiquetaTerminos.classList.add("text-secondary");
  }
}

// Obtenemos los valores que el usuario escribió en el formulario
function obtenerDatosFormulario() {
  return {
    nombre: document.getElementById("floatingName")?.value ?? "",
    apellidos: document.getElementById("floatingLastName")?.value ?? "",
    correo: document.getElementById("floatingInput")?.value ?? "",
    contrasena: document.getElementById("floatingPassword")?.value ?? "",
    confirmarContrasena:
      document.getElementById("floatingConfirmPassword")?.value ?? "",
    terminosAceptados:
      document.getElementById("checkTerminos")?.checked ?? false,
  };
}

// 1. Registro de nuevo usuario
if (document.getElementById("registerForm")) {
  const formularioRegistro = document.getElementById("registerForm");

  formularioRegistro.addEventListener("submit", async function (evento) {
    evento.preventDefault();

    const {
      nombre,
      apellidos,
      correo,
      contrasena,
      confirmarContrasena,
      terminosAceptados,
    } = obtenerDatosFormulario();

    limpiarTodasLasValidaciones();

    let tieneErrores = false;

    // Validamos los nombres
    if (!nombre || nombre.trim().length < 3) {
      establecerValidacionCampo(
        "floatingName",
        !nombre.trim()
          ? "Ingresa tus nombres."
          : "El nombre debe tener al menos 3 caracteres.",
      );
      tieneErrores = true;
    } else {
      establecerValidacionCampo("floatingName", "");
    }

    // Validamos los apellidos
    if (!apellidos || apellidos.trim().length < 3) {
      establecerValidacionCampo(
        "floatingLastName",
        !apellidos.trim()
          ? "Ingresa tus apellidos."
          : "Los apellidos deben tener al menos 3 caracteres.",
      );
      tieneErrores = true;
    } else {
      establecerValidacionCampo("floatingLastName", "");
    }

    // Validamos el formato del correo
    if (!correo || !expresionRegularCorreo.test(correo.trim())) {
      establecerValidacionCampo(
        "floatingInput",
        !correo.trim()
          ? "Ingresa tu correo electrónico."
          : "Ingresa un correo electrónico válido.",
      );
      tieneErrores = true;
    } else {
      establecerValidacionCampo("floatingInput", "");
    }

    // Validamos la contraseña (mínimo 6 caracteres)
    if (!contrasena || contrasena.length < 6) {
      establecerValidacionCampo(
        "floatingPassword",
        !contrasena
          ? "Ingresa una contraseña."
          : "La contraseña debe tener al menos 6 caracteres.",
      );
      tieneErrores = true;
    } else {
      establecerValidacionCampo("floatingPassword", "");
    }

    // Validamos que ambas contraseñas coincidan
    if (!confirmarContrasena) {
      establecerValidacionCampo(
        "floatingConfirmPassword",
        "Confirma tu contraseña.",
      );
      tieneErrores = true;
    } else if (confirmarContrasena !== contrasena) {
      establecerValidacionCampo(
        "floatingConfirmPassword",
        "Las contraseñas no coinciden.",
      );
      tieneErrores = true;
    } else {
      establecerValidacionCampo("floatingConfirmPassword", "");
    }

    // Validamos que acepte los términos y condiciones
    const casillaTerminos = document.getElementById("checkTerminos");
    const etiquetaTerminos = document.getElementById("labelTerminos");
    const enlacesTerminos = etiquetaTerminos
      ? etiquetaTerminos.querySelectorAll("a")
      : [];

    if (!terminosAceptados) {
      if (casillaTerminos) casillaTerminos.classList.add("is-invalid");
      if (etiquetaTerminos) {
        etiquetaTerminos.classList.remove("text-secondary");
        etiquetaTerminos.classList.add("text-danger");
      }
      enlacesTerminos.forEach((enlace) => {
        enlace.classList.remove("link-secondary");
        enlace.classList.add("link-danger");
      });
      tieneErrores = true;
    }

    const mensajeEstado = document.getElementById("registerMessage");

    if (tieneErrores) {
      if (mensajeEstado) mensajeEstado.classList.add("d-none");
      return;
    }

    const correoNormalizado = correo.trim().toLowerCase();
    const nombreLimpio = nombre.trim();
    const apellidosLimpios = apellidos.trim();

    const fechaActual = new Date();
    const fechaRegistroISO = new Date(
      fechaActual.getTime() - fechaActual.getTimezoneOffset() * 60000,
    )
      .toISOString()
      .slice(0, 19);

    const nuevoUsuario = {
      nombre: nombreLimpio,
      apellido: apellidosLimpios,
      correo: correoNormalizado,
      contrasena: contrasena,
      activo: true,
      fechaRegistro: fechaRegistroISO,
    };

    if (mensajeEstado) {
      mensajeEstado.textContent = "Conectando...";
      mensajeEstado.className =
        "alert alert-info mt-2 mb-0 py-2 px-3 small rounded-3";
      mensajeEstado.classList.remove("d-none");
    }

    try {
      const respuesta = await fetch(API_USUARIOS, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nuevoUsuario),
      });

      if (!respuesta.ok) {
        const textoError = await respuesta.text();
        if (mensajeEstado) {
          mensajeEstado.textContent = textoError.includes("registrado")
            ? "El correo ya está registrado."
            : textoError || "Error al registrar usuario.";
          mensajeEstado.className =
            "alert alert-danger mt-2 mb-2 py-2 px-3 small rounded-3";
          mensajeEstado.classList.remove("d-none");
        }
        return;
      }

      if (mensajeEstado) {
        mensajeEstado.textContent =
          "¡Cuenta registrada exitosamente! Redirigiendo...";
        mensajeEstado.className =
          "alert alert-success mt-2 mb-2 py-2 px-3 small rounded-3";
        mensajeEstado.classList.remove("d-none");
      }

      setTimeout(() => {
        window.location.href = "login.html";
      }, 1000);
    } catch (error) {
      console.error("Error al conectar con Spring Boot:", error);
      if (mensajeEstado) {
        mensajeEstado.textContent = "No se pudo conectar con el servidor";
        mensajeEstado.className =
          "alert alert-danger mt-2 mb-0 py-2 px-3 small rounded-3";
        mensajeEstado.classList.remove("d-none");
      }
    }
  });

  const casillaTerminos = document.getElementById("checkTerminos");
  if (casillaTerminos) {
    casillaTerminos.addEventListener("change", function () {
      const etiquetaTerminos = document.getElementById("labelTerminos");
      const enlacesTerminos = etiquetaTerminos
        ? etiquetaTerminos.querySelectorAll("a")
        : [];
      if (this.checked) {
        this.classList.remove("is-invalid");
        if (etiquetaTerminos) {
          etiquetaTerminos.classList.remove("text-danger");
          etiquetaTerminos.classList.add("text-secondary");
        }
        enlacesTerminos.forEach((enlace) => {
          enlace.classList.remove("link-danger");
          enlace.classList.add("link-secondary");
        });
      }
    });
  }
}

// 2. Inicio de sesión / login
if (document.getElementById("loginForm")) {
  const formularioLogin = document.getElementById("loginForm");
  const mensajeLogin = document.getElementById("loginMessage");

  formularioLogin.addEventListener("submit", async function (evento) {
    evento.preventDefault();

    const campoCorreo = document.getElementById("floatingInput");
    const campoContrasena = document.getElementById("floatingPassword");
    const correo = campoCorreo?.value?.trim().toLowerCase() ?? "";
    const contrasena = campoContrasena?.value ?? "";

    if (!correo || !contrasena) {
      if (mensajeLogin) {
        mensajeLogin.textContent = "Por favor completa todos los campos.";
        mensajeLogin.className = "alert alert-danger mb-3";
        mensajeLogin.classList.remove("d-none");
      }
      return;
    }

    if (mensajeLogin) {
      mensajeLogin.textContent =
        "Verificando credenciales en la base de datos...";
      mensajeLogin.className = "alert alert-info mb-3";
      mensajeLogin.classList.remove("d-none");
    }

    try {
      const urlLogin = `${API_BASE}/auth/login`;
      const respuesta = await fetch(urlLogin, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ correo, contrasena }),
      });

      if (!respuesta.ok) {
        if (mensajeLogin) {
          mensajeLogin.textContent = "Correo o contraseña incorrectos.";
          mensajeLogin.className = "alert alert-danger mb-3";
          mensajeLogin.classList.remove("d-none");
        }
        return;
      }

      let loginAutenticado = false;

      try {
        const datosLogin = await respuesta.json();
        loginAutenticado = true;
        if (!datosLogin || typeof datosLogin !== "object") {
          throw new Error(
            "El servidor devolvió una respuesta de inicio de sesión inválida.",
          );
        }

        const token = datosLogin.token;
        if (!token) {
          throw new Error("El servidor no devolvió un token de autenticación.");
        }

        localStorage.setItem("moodup_token", token);

        const respuestaUsuarios = await fetch(`${API_BASE}/usuarios`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!respuestaUsuarios.ok) {
          throw new Error("No se pudo cargar el perfil del usuario.");
        }

        const usuarios = await respuestaUsuarios.json();
        if (!Array.isArray(usuarios)) {
          throw new Error(
            "El servidor devolvió una lista de usuarios inválida.",
          );
        }

        const usuario = usuarios.find(
          (item) =>
            typeof item.correo === "string" &&
            item.correo.trim().toLowerCase() === correo,
        );
        if (!usuario || usuario.id == null || !usuario.nombre) {
          throw new Error(
            "No se encontró el perfil del usuario que inició sesión.",
          );
        }

        const roles = Array.isArray(datosLogin.roles) ? datosLogin.roles : [];
        const usuarioSesion = {
          id: usuario.id,
          nombre: usuario.nombre,
          apellido: usuario.apellido || usuario.apellidos || "",
          correo: usuario.correo,
          rol: usuario.rol || "",
          roles,
          token,
        };
        localStorage.setItem("moodup_user", JSON.stringify(usuarioSesion));

        const esAdmin =
          roles.includes("ROLE_ADMIN") ||
          roles.includes("ADMIN") ||
          String(usuario.rol || "").toUpperCase() === "ADMIN";

        const destino = esAdmin ? "admin.html" : "dashboard.html";

        if (mensajeLogin) {
          mensajeLogin.textContent = esAdmin
            ? `¡Bienvenido, ${usuarioSesion.nombre}! Redirigiendo al panel de administración...`
            : `¡Bienvenido, ${usuarioSesion.nombre}! Redirigiendo al dashboard...`;
          mensajeLogin.className = "alert alert-success mb-3";
          mensajeLogin.classList.remove("d-none");
        }

        setTimeout(() => {
          window.location.href = destino;
        }, 700);
      } catch (error) {
        if (loginAutenticado) {
          localStorage.removeItem("moodup_token");
          localStorage.removeItem("moodup_user");
        }
        throw error;
      }
    } catch (error) {
      console.error("Error al conectar con Spring Boot:", error);
      if (mensajeLogin) {
        mensajeLogin.textContent =
          error instanceof TypeError
            ? "No se pudo conectar con el servidor Spring Boot (http://localhost:8080). Asegúrate de que el backend esté ejecutándose."
            : error instanceof Error
              ? error.message
              : "No se pudo completar el inicio de sesión.";
        mensajeLogin.className = "alert alert-danger mb-3";
        mensajeLogin.classList.remove("d-none");
      }
    }
  });
}

// Funciones disponibles de forma global
window.setFieldValidation = establecerValidacionCampo;
window.clearAllValidations = limpiarTodasLasValidaciones;
window.getFormData = obtenerDatosFormulario;

function actualizarFuerzaContrasena(input, contenedor) {
  const barra = contenedor.querySelector(".progress-bar");
  const texto = contenedor.querySelector("small");
  if (!barra || !texto) return;

  const contrasena = input.value;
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
    contenedor.classList.add("d-none");
    barra.style.width = "0%";
    barra.setAttribute("aria-valuenow", "0");
    barra.classList.remove(...colores);
    texto.textContent = "";
    return;
  }

  contenedor.classList.remove("d-none");
  barra.classList.remove(...colores);
  barra.classList.add(colores[puntuacion - 1]);
  barra.style.width = `${puntuacion * 25}%`;
  barra.setAttribute("aria-valuenow", String(puntuacion * 25));
  texto.textContent = etiquetas[puntuacion - 1];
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

  const inputNueva = document.getElementById("floatingPassword");
  const contenedorFuerza = document.getElementById("contenedorFuerzaPassword");
  if (inputNueva && contenedorFuerza) {
    inputNueva.addEventListener("input", () =>
      actualizarFuerzaContrasena(inputNueva, contenedorFuerza),
    );
  }
}

document.addEventListener("DOMContentLoaded", configurarControlesContrasena);
