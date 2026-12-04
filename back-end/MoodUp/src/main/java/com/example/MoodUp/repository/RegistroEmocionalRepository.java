package com.example.MoodUp.repository;

import com.example.MoodUp.model.RegistroEmocional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface RegistroEmocionalRepository extends JpaRepository<RegistroEmocional, Long> {

    // Listar todos los registros emocionales del equipo en un proyecto
    List<RegistroEmocional> findByProyectoId(Long proyectoId);

    // Listar solo los registros emocionales de un usuario específico en un proyecto
    List<RegistroEmocional> findByProyectoIdAndUsuarioId(Long proyectoId, Long usuarioId);
}
