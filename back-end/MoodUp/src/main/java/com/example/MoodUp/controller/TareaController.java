package com.example.MoodUp.controller;

import com.example.MoodUp.model.Tarea;
import com.example.MoodUp.model.EstadoTarea;
import com.example.MoodUp.service.TareaService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/tareas")
public class TareaController {
    private final TareaService tareaService;

    public TareaController(TareaService tareaService) {
        this.tareaService = tareaService;
    }

    // GET /api/tareas/proyecto/{proyectoId}
    @GetMapping("/proyecto/{proyectoId}")
    public List<Tarea> listarPorProyecto(@PathVariable Long proyectoId) {
        return tareaService.listarPorProyecto(proyectoId);
    }

    // GET /api/tareas/{id}
    @GetMapping("/{id}")
    public Tarea buscarPorId(@PathVariable Long id) {
        return tareaService.buscarPorId(id);
    }

    // POST /api/tareas
    @PostMapping
    public ResponseEntity<Tarea> crear(@RequestBody Tarea tarea) {
        return ResponseEntity.status(HttpStatus.CREATED).body(tareaService.crear(tarea));
    }

    // PUT /api/tareas/{id}/estado
    @PutMapping("/{id}/estado")
    public Tarea cambiarEstado(@PathVariable Long id, @RequestParam EstadoTarea nuevoEstado) {
        return tareaService.cambiarEstado(id, nuevoEstado);
    }

    // DELETE /api/tareas/{id}
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        tareaService.eliminar(id);
        return ResponseEntity.noContent().build();
    }
}
