package com.example.MoodUp.controller;

import com.example.MoodUp.model.MiembroProyecto;
import com.example.MoodUp.model.Proyecto;
import com.example.MoodUp.model.Usuario;
import com.example.MoodUp.model.RolProyecto;
import com.example.MoodUp.service.MiembroProyectoService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/miembros")
public class MiembroProyectoController {
    private final MiembroProyectoService miembroProyectoService;

    public MiembroProyectoController(MiembroProyectoService miembroProyectoService) {
        this.miembroProyectoService = miembroProyectoService;
    }

    // GET /api/miembros/proyecto/{proyectoId}
    @GetMapping("/proyecto/{proyectoId}")
    public List<MiembroProyecto> listarPorProyecto(@PathVariable Long proyectoId) {
        return miembroProyectoService.listarPorProyecto(proyectoId);
    }

    // POST /api/miembros
    @PostMapping
    public ResponseEntity<MiembroProyecto> agregarMiembro(
            @RequestParam Long proyectoId,
            @RequestParam Long usuarioId,
            @RequestParam(defaultValue = "MIEMBRO") RolProyecto rol) {
        Proyecto p = new Proyecto();
        p.setId(proyectoId);
        Usuario u = new Usuario();
        u.setId(usuarioId);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(miembroProyectoService.agregarMiembro(p, u, rol));
    }

    // PUT /api/miembros/transferir-lider
    @PutMapping("/transferir-lider")
    public ResponseEntity<Void> transferirLiderazgo(
            @RequestParam Long proyectoId,
            @RequestParam Long nuevoLiderUsuarioId) {
        miembroProyectoService.transferirLiderazgo(proyectoId, nuevoLiderUsuarioId);
        return ResponseEntity.ok().build();
    }

    // DELETE /api/miembros/proyecto/{proyectoId}/usuario/{usuarioId}
    @DeleteMapping("/proyecto/{proyectoId}/usuario/{usuarioId}")
    public ResponseEntity<Void> eliminarMiembro(
            @PathVariable Long proyectoId,
            @PathVariable Long usuarioId) {
        miembroProyectoService.eliminarMiembro(proyectoId, usuarioId);
        return ResponseEntity.noContent().build();
    }
}
