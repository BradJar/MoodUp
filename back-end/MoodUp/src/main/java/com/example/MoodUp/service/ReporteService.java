package com.example.MoodUp.service;

import com.example.MoodUp.model.Proyecto;
import com.example.MoodUp.model.Reporte;
import com.example.MoodUp.model.Usuario;
import com.example.MoodUp.repository.ProyectoRepository;
import com.example.MoodUp.repository.ReporteRepository;
import com.example.MoodUp.repository.UsuarioRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

@Service
public class ReporteService {

    private static final Set<String> TIPOS_VALIDOS = Set.of("USUARIO", "PROYECTO");
    private static final Set<String> ESTADOS_VALIDOS = Set.of("PENDIENTE", "RESUELTO", "DESCARTADO");

    private final ReporteRepository reporteRepository;
    private final ProyectoAccesoService proyectoAccesoService;
    private final UsuarioRepository usuarioRepository;
    private final ProyectoRepository proyectoRepository;

    public ReporteService(ReporteRepository reporteRepository,
                          ProyectoAccesoService proyectoAccesoService,
                          UsuarioRepository usuarioRepository,
                          ProyectoRepository proyectoRepository) {
        this.reporteRepository = reporteRepository;
        this.proyectoAccesoService = proyectoAccesoService;
        this.usuarioRepository = usuarioRepository;
        this.proyectoRepository = proyectoRepository;
    }

    // CREATE: Guardar un nuevo reporte asignando automáticamente al usuario autenticado
    @Transactional
    public Reporte crear(Reporte reporte) {
        Usuario reportante = proyectoAccesoService.obtenerUsuarioActual();

        String tipo = reporte.getTipo() == null ? "" : reporte.getTipo().trim().toUpperCase();
        if (!TIPOS_VALIDOS.contains(tipo)) {
            throw new IllegalArgumentException("Tipo inválido. Usa USUARIO o PROYECTO.");
        }

        if ("USUARIO".equals(tipo) && reportante.getId().equals(reporte.getObjetivoId())) {
            throw new IllegalArgumentException("No puedes reportarte a ti mismo.");
        }

        reporte.setTipo(tipo);
        reporte.setReportadoPor(reportante);
        reporte.setEstado("PENDIENTE");
        reporte.setFechaCreacion(LocalDateTime.now());

        return reporteRepository.save(reporte);
    }

    // READ: Listar todos los reportes o filtrados por estado (solo ADMIN)
    @Transactional(readOnly = true)
    public List<Reporte> listar(String estado) {
        if (estado != null && !estado.isBlank() && !"TODOS".equalsIgnoreCase(estado)) {
            return reporteRepository.findByEstadoOrderByFechaCreacionDesc(estado.trim().toUpperCase());
        }
        return reporteRepository.findAllByOrderByFechaCreacionDesc();
    }

    // READ: Buscar reporte por su id (solo ADMIN)
    @Transactional(readOnly = true)
    public Reporte buscarPorId(Long id) {
        return reporteRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("No existe el reporte con id: " + id));
    }

    // UPDATE: Cambiar estado y agregar nota de revisión (solo ADMIN)
    @Transactional
    public Reporte actualizarEstado(Long id, String nuevoEstado, String notaAdmin) {
        String estadoNormalizado = nuevoEstado == null ? "" : nuevoEstado.trim().toUpperCase();
        if (!ESTADOS_VALIDOS.contains(estadoNormalizado)) {
            throw new IllegalArgumentException("Estado inválido. Usa PENDIENTE, RESUELTO o DESCARTADO.");
        }

        Reporte reporte = reporteRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("No existe el reporte con id: " + id));

        reporte.setEstado(estadoNormalizado);
        if (notaAdmin != null) {
            reporte.setNotaAdmin(notaAdmin.trim());
        }
        return reporteRepository.save(reporte);
    }

    // DELETE: Eliminar reporte por id (solo ADMIN)
    @Transactional
    public void eliminar(Long id) {
        Reporte reporte = reporteRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("No existe el reporte con id: " + id));
        reporteRepository.delete(reporte);
    }

    // SANCIONAR: Aplicar bloqueo permanente o suspensión temporal por semanas al usuario o proyecto reportado
    @Transactional
    public Reporte aplicarSancion(Long id, String tipoSancion, Integer semanas, String notaAdmin) {
        Reporte reporte = buscarPorId(id);
        String sancion = tipoSancion == null ? "" : tipoSancion.trim().toUpperCase();

        boolean activo;
        LocalDateTime suspendidoHasta;
        if ("PERMANENTE".equals(sancion)) {
            activo = false;
            suspendidoHasta = null;
        } else if ("TEMPORAL".equals(sancion)) {
            int semanasAplicar = (semanas == null || semanas <= 0) ? 1 : semanas;
            activo = true;
            suspendidoHasta = LocalDateTime.now().plusWeeks(semanasAplicar);
        } else {
            throw new IllegalArgumentException("Tipo de sanción inválido. Usa TEMPORAL o PERMANENTE.");
        }

        String notaLimpia = (notaAdmin != null && !notaAdmin.isBlank()) ? notaAdmin.trim() : null;
        String motivoSuspension = notaLimpia != null ? notaLimpia : reporte.getMotivo();

        aplicarEstadoObjetivo(reporte, activo, suspendidoHasta, motivoSuspension);

        if (notaLimpia != null) {
            reporte.setNotaAdmin(notaLimpia);
        }
        reporte.setEstado("RESUELTO");
        return reporteRepository.save(reporte);
    }

    // REACTIVAR: Levantar la sanción del usuario o proyecto asociado al reporte
    @Transactional
    public Reporte reactivarObjetivo(Long id) {
        Reporte reporte = buscarPorId(id);
        aplicarEstadoObjetivo(reporte, true, null, null);
        reporte.setNotaAdmin("Sanción levantada por el administrador.");
        return reporteRepository.save(reporte);
    }

    private void aplicarEstadoObjetivo(Reporte reporte,
                                       boolean activo,
                                       LocalDateTime suspendidoHasta,
                                       String motivoSuspension) {
        String tipo = reporte.getTipo() == null ? "" : reporte.getTipo().trim().toUpperCase();
        if ("USUARIO".equals(tipo)) {
            Usuario usuario = usuarioRepository.findById(reporte.getObjetivoId())
                    .orElseThrow(() -> new RuntimeException("No existe el usuario con id: " + reporte.getObjetivoId()));
            if (!activo || suspendidoHasta != null) {
                if ("ADMIN".equalsIgnoreCase(usuario.getRol())) {
                    throw new IllegalArgumentException("No se puede sancionar a un administrador.");
                }
            }
            usuario.setActivo(activo);
            usuario.setSuspendidoHasta(suspendidoHasta);
            usuario.setMotivoSuspension(motivoSuspension);
            usuarioRepository.save(usuario);
        } else if ("PROYECTO".equals(tipo)) {
            Proyecto proyecto = proyectoRepository.findById(reporte.getObjetivoId())
                    .orElseThrow(() -> new RuntimeException("No existe el proyecto con id: " + reporte.getObjetivoId()));
            proyecto.setActivo(activo);
            proyecto.setSuspendidoHasta(suspendidoHasta);
            proyecto.setMotivoSuspension(motivoSuspension);
            proyectoRepository.save(proyecto);
        } else {
            throw new IllegalArgumentException("Tipo de reporte inválido: " + reporte.getTipo());
        }
    }
}