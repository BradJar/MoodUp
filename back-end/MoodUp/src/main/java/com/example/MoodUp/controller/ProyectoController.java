package com.example.MoodUp.controller;

import com.example.MoodUp.model.Proyecto;
import com.example.MoodUp.service.ProyectoService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/proyectos")
public class ProyectoController {

    private final ProyectoService proyectoService;

    public ProyectoController(ProyectoService proyectoService) {
        this.proyectoService = proyectoService;
    }

    // GET /api/proyectos
    @GetMapping
    public List<Proyecto> listar() {
        return proyectoService.listar();
    }

    // GET /api/proyectos/{id}
    @GetMapping("/{id}")
    public Proyecto buscarPorId(@PathVariable Long id) {
        return proyectoService.buscarPorId(id);
    }

    // POST /api/proyectos
    @PostMapping
    public ResponseEntity<Proyecto> crear(@RequestBody Proyecto proyecto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(proyectoService.crear(proyecto));
    }

    // DELETE /api/proyectos/{id}
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        proyectoService.eliminar(id);
        return ResponseEntity.noContent().build();
    }
}
