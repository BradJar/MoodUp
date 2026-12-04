package com.example.MoodUp.service;

import com.example.MoodUp.model.EstadoTarea;
import com.example.MoodUp.model.Proyecto;
import com.example.MoodUp.model.Tarea;
import com.example.MoodUp.repository.ProyectoRepository;
import com.example.MoodUp.repository.TareaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class TareaService {
    private final TareaRepository tareaRepository;
    private final ProyectoRepository proyectoRepository;
    private final ProyectoAccesoService proyectoAccesoService;

    public TareaService(TareaRepository tareaRepository,
                        ProyectoRepository proyectoRepository,
                        ProyectoAccesoService proyectoAccesoService) {
        this.tareaRepository = tareaRepository;
        this.proyectoRepository = proyectoRepository;
        this.proyectoAccesoService = proyectoAccesoService;
    }

    // CREATE: Solo el LIDER puede crear nuevas tareas en el proyecto
    @Transactional
    public Tarea crear(Tarea tarea) {
        if (tarea.getProyecto() == null || tarea.getProyecto().getId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La tarea debe pertenecer a un proyecto.");
        }
        Long proyectoId = tarea.getProyecto().getId();
        proyectoAccesoService.verificarLider(proyectoId);

        Proyecto p = proyectoRepository.findById(proyectoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Proyecto no encontrado."));
        tarea.setProyecto(p);

        if (tarea.getFechaCreacion() == null) {
            tarea.setFechaCreacion(LocalDateTime.now());
        }

        return tareaRepository.save(tarea);
    }

    // READ: Listar todas las tareas de un proyecto (cualquier miembro del proyecto)
    @Transactional(readOnly = true)
    public List<Tarea> listarPorProyecto(Long proyectoId) {
        proyectoAccesoService.verificarMiembro(proyectoId);
        return tareaRepository.findByProyectoId(proyectoId);
    }

    // READ: Buscar tarea por su id (cualquier miembro del proyecto)
    @Transactional(readOnly = true)
    public Tarea buscarPorId(Long id) {
        Tarea tarea = tareaRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No existe la tarea con id: " + id));
        proyectoAccesoService.verificarMiembro(tarea.getProyecto().getId());
        return tarea;
    }

    // UPDATE: Cambiar de estado una tarea (LIDER y MIEMBROs del proyecto)
    @Transactional
    public Tarea cambiarEstado(Long id, EstadoTarea nuevoEstado) {
        Tarea tarea = buscarPorId(id);
        tarea.setEstado(nuevoEstado);
        tarea.setCompletada(nuevoEstado == EstadoTarea.COMPLETADA);
        return tareaRepository.save(tarea);
    }

    // DELETE: Eliminar una tarea por id (solo el LIDER)
    @Transactional
    public void eliminar(Long id) {
        Tarea tarea = tareaRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No existe la tarea con id: " + id));
        proyectoAccesoService.verificarLider(tarea.getProyecto().getId());
        tareaRepository.delete(tarea);
    }
}
