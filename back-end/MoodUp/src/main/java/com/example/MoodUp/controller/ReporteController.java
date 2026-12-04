package com.example.MoodUp.controller;

import com.example.MoodUp.model.Reporte;
import com.example.MoodUp.service.ReporteService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/reportes")
public class ReporteController {

    private final ReporteService reporteService;

    public ReporteController(ReporteService reporteService) {
        this.reporteService = reporteService;
    }

    // GET /api/reportes  o  GET /api/reportes?estado=PENDIENTE
    @GetMapping
    public List<Reporte> listar(@RequestParam(required = false) String estado) {
        return reporteService.listar(estado);
    }

    // GET /api/reportes/{id}
    @GetMapping("/{id}")
    public Reporte buscarPorId(@PathVariable Long id) {
        return reporteService.buscarPorId(id);
    }

    // POST /api/reportes
    @PostMapping
    public ResponseEntity<Reporte> crear(@RequestBody Reporte reporte) {
        return ResponseEntity.status(HttpStatus.CREATED).body(reporteService.crear(reporte));
    }

    // PUT /api/reportes/{id}/estado?nuevoEstado=RESUELTO&notaAdmin=...
    @PutMapping("/{id}/estado")
    public Reporte actualizarEstado(@PathVariable Long id,
                                    @RequestParam String nuevoEstado,
                                    @RequestParam(required = false) String notaAdmin) {
        return reporteService.actualizarEstado(id, nuevoEstado, notaAdmin);
    }

    // DELETE /api/reportes/{id}
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        reporteService.eliminar(id);
        return ResponseEntity.noContent().build();
    }

    // POST /api/reportes/{id}/sancionar?tipoSancion=TEMPORAL&semanas=2&notaAdmin=...
    @PostMapping("/{id}/sancionar")
    public Reporte sancionar(@PathVariable Long id,
                             @RequestParam String tipoSancion,
                             @RequestParam(required = false) Integer semanas,
                             @RequestParam(required = false) String notaAdmin) {
        return reporteService.aplicarSancion(id, tipoSancion, semanas, notaAdmin);
    }

    // POST /api/reportes/{id}/reactivar
    @PostMapping("/{id}/reactivar")
    public Reporte reactivar(@PathVariable Long id) {
        return reporteService.reactivarObjetivo(id);
    }
}