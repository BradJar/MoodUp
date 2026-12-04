package com.example.MoodUp.repository;

import com.example.MoodUp.model.MiembroProyecto;
import com.example.MoodUp.model.RolProyecto;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface MiembroProyectoRepository extends JpaRepository<MiembroProyecto, Long> {

    // Listar todos los integrantes de un proyecto
    List<MiembroProyecto> findByProyectoId(Long proyectoId);

    // Buscar si un usuario específico ya pertenece al proyecto
    Optional<MiembroProyecto> findByProyectoIdAndUsuarioId(Long proyectoId, Long usuarioId);

    // Saber quién es el Líder actual del proyecto
    Optional<MiembroProyecto> findByProyectoIdAndRol(Long proyectoId, RolProyecto rol);

    // Listar todas las membresías de un usuario (para saber en qué proyectos participa)
    List<MiembroProyecto> findByUsuarioId(Long usuarioId);
}
