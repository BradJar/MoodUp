// Carga los usuarios iniciales si no existen en la tabla usuarios.
// Son credenciales de DESARROLLO; cambiarlas o quitarlas antes de producción.
package com.example.MoodUp.config;

import com.example.MoodUp.model.Usuario;
import com.example.MoodUp.repository.UsuarioRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
public class DataInitializer {

    @Bean
    public CommandLineRunner crearUsuariosIniciales(UsuarioRepository usuarioRepository, PasswordEncoder encoder) {
        return args -> {
            if (usuarioRepository.findByCorreo("admin@moodup.com").isEmpty()) {
                Usuario admin = new Usuario();
                admin.setNombre("Admin");
                admin.setApellido("MoodUp");
                admin.setCorreo("admin@moodup.com");
                admin.setContrasena(encoder.encode("admin123"));
                admin.setRol("ADMIN");
                admin.setActivo(true);
                usuarioRepository.save(admin);
            }
            if (usuarioRepository.findByCorreo("usuario1@moodup.com").isEmpty()) {
                Usuario u1 = new Usuario();
                u1.setNombre("Usuario");
                u1.setApellido("Uno");
                u1.setCorreo("usuario1@moodup.com");
                u1.setContrasena(encoder.encode("user123"));
                u1.setRol("USUARIO");
                u1.setActivo(true);
                usuarioRepository.save(u1);
            }
            if (usuarioRepository.findByCorreo("usuario2@moodup.com").isEmpty()) {
                Usuario u2 = new Usuario();
                u2.setNombre("Usuario");
                u2.setApellido("Dos");
                u2.setCorreo("usuario2@moodup.com");
                u2.setContrasena(encoder.encode("user123"));
                u2.setRol("USUARIO");
                u2.setActivo(true);
                usuarioRepository.save(u2);
            }
        };
    }
}