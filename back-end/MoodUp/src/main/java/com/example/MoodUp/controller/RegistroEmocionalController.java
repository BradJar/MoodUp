package com.example.MoodUp.controller;

import com.example.MoodUp.model.RegistroEmocional;
import com.example.MoodUp.service.RegistroEmocionalService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/emociones")
public class RegistroEmocionalController {
    private final RegistroEmocionalService registroEmocionalService;

    public RegistroEmocionalController(RegistroEmocionalService registroEmocionalService) {
        this.registroEmocionalService = registroEmocionalService;
    }

    // GET /api/emociones/proyecto/{proyectoId}
    @GetMapping("/proyecto/{proyectoId}")
    public List<RegistroEmocional> listarPorProyecto(@PathVariable Long proyectoId) {
        return registroEmocionalService.listarPorProyecto(proyectoId);
    }

    // POST /api/emociones
    @PostMapping
    public ResponseEntity<RegistroEmocional> crear(@RequestBody RegistroEmocional registro) {
        return ResponseEntity.status(HttpStatus.CREATED).body(registroEmocionalService.crear(registro));
    }

    // PUT /api/emociones/{id}
    @PutMapping("/{id}")
    public RegistroEmocional actualizar(@PathVariable Long id, @RequestBody RegistroEmocional registro) {
        return registroEmocionalService.actualizar(id, registro);
    }

    // DELETE /api/emociones/{id}
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        registroEmocionalService.eliminar(id);
        return ResponseEntity.noContent().build();
    }
}
