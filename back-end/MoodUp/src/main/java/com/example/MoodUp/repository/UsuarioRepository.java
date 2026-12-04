package com.example.MoodUp.repository;

import com.example.MoodUp.model.Usuario;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface UsuarioRepository extends JpaRepository<Usuario, Long> {

    // buscar usuario por correo
    Optional<Usuario> findByCorreo(String correo);

    // verificar si el correo ya existe
    boolean existsByCorreo(String correo);
}