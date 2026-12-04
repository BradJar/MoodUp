package com.example.MoodUp.service;

import com.example.MoodUp.model.Usuario;
import com.example.MoodUp.repository.UsuarioRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class UsuarioService {

    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;

    public UsuarioService(UsuarioRepository usuarioRepository, PasswordEncoder passwordEncoder) {
        this.usuarioRepository = usuarioRepository;
        this.passwordEncoder = passwordEncoder;
    }

    // CREATE: Registrar un usuario nuevo
    @Transactional
    public Usuario registrar(Usuario usuario) {
        if (usuarioRepository.existsByCorreo(usuario.getCorreo())) {
            throw new RuntimeException("El correo ya se encuentra registrado: " + usuario.getCorreo());
        }
        usuario.setContrasena(passwordEncoder.encode(usuario.getContrasena()));
        usuario.setRol("USUARIO");
        return usuarioRepository.save(usuario);
    }

    // LOGIN: Validar credenciales
    @Transactional(readOnly = true)
    public Usuario login(String correo, String contrasena) {
        Usuario usuario = usuarioRepository.findByCorreo(correo)
                .orElseThrow(() -> new RuntimeException("Correo o contraseña incorrectos."));
        if (!passwordEncoder.matches(contrasena, usuario.getContrasena())) {
            throw new RuntimeException("Correo o contraseña incorrectos.");
        }
        return usuario;
    }

    // READ: Listar todos los usuarios
    @Transactional(readOnly = true)
    public List<Usuario> listar() {
        return usuarioRepository.findAll();
    }

    // READ: Buscar por id
    @Transactional(readOnly = true)
    public Usuario buscarPorId(Long id) {
        return usuarioRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("No existe el usuario con id: " + id));
    }

    // UPDATE: Modificar datos del perfil
    @Transactional
    public Usuario actualizar(Long id, Usuario datos) {
        Usuario usuario = buscarPorId(id);
        if (datos.getNombre() != null) usuario.setNombre(datos.getNombre());
        if (datos.getApellido() != null) usuario.setApellido(datos.getApellido());
        if (datos.getCorreo() != null) usuario.setCorreo(datos.getCorreo());
        if (datos.getContrasena() != null && !datos.getContrasena().isBlank()) {
            usuario.setContrasena(passwordEncoder.encode(datos.getContrasena()));
        }
        return usuarioRepository.save(usuario);
    }

    // DELETE: Eliminar usuario por id
    @Transactional
    public void eliminar(Long id) {
        Usuario usuario = buscarPorId(id);
        usuarioRepository.delete(usuario);
    }
}
