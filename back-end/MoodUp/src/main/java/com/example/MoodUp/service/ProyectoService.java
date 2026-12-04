package com.example.MoodUp.service;

import com.example.MoodUp.model.MiembroProyecto;
import com.example.MoodUp.model.Proyecto;
import com.example.MoodUp.model.RolProyecto;
import com.example.MoodUp.model.Usuario;
import com.example.MoodUp.repository.MiembroProyectoRepository;
import com.example.MoodUp.repository.ProyectoRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class ProyectoService {

    private final ProyectoRepository proyectoRepository;
    private final MiembroProyectoRepository miembroProyectoRepository;
    private final ProyectoAccesoService proyectoAccesoService;

    public ProyectoService(ProyectoRepository proyectoRepository,
                           MiembroProyectoRepository miembroProyectoRepository,
                           ProyectoAccesoService proyectoAccesoService) {
        this.proyectoRepository = proyectoRepository;
        this.miembroProyectoRepository = miembroProyectoRepository;
        this.proyectoAccesoService = proyectoAccesoService;
    }

    // CREATE: Guardar un nuevo proyecto y asignar automáticamente al creador como LIDER
    @Transactional
    public Proyecto crear(Proyecto proyecto) {
        Usuario creador = proyectoAccesoService.obtenerUsuarioActual();
        if (proyecto.getActivo() == null) {
            proyecto.setActivo(true);
        }
        Proyecto guardado = proyectoRepository.save(proyecto);

        MiembroProyecto lider = new MiembroProyecto();
        lider.setProyecto(guardado);
        lider.setUsuario(creador);
        lider.setRol(RolProyecto.LIDER);
        miembroProyectoRepository.save(lider);

        return guardado;
    }

    // READ: Listar solo los proyectos donde participa el usuario autenticado
    @Transactional(readOnly = true)
    public List<Proyecto> listar() {
        Usuario actual = proyectoAccesoService.obtenerUsuarioActual();
        return miembroProyectoRepository.findByUsuarioId(actual.getId()).stream()
                .map(MiembroProyecto::getProyecto)
                .toList();
    }

    // READ: Buscar proyecto por su id (solo miembros del proyecto)
    @Transactional(readOnly = true)
    public Proyecto buscarPorId(Long id) {
        proyectoAccesoService.verificarMiembro(id);
        return proyectoRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("No existe el proyecto con id: " + id));
    }

    // DELETE: Eliminar proyecto por id (solo el LIDER)
    @Transactional
    public void eliminar(Long id) {
        proyectoAccesoService.verificarLider(id);
        Proyecto proyecto = proyectoRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("No existe el proyecto con id: " + id));
        proyectoRepository.delete(proyecto);
    }
}
