package com.example.MoodUp.repository;

import com.example.MoodUp.model.Tarea;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TareaRepository extends JpaRepository<Tarea, Long> {

    // Listar todas las tareas de un proyecto
    List<Tarea> findByProyectoId(Long proyectoId);
}
