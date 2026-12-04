package com.example.MoodUp.service;

import com.example.MoodUp.model.MiembroProyecto;
import com.example.MoodUp.model.Proyecto;
import com.example.MoodUp.model.RolProyecto;
import com.example.MoodUp.model.Usuario;
import com.example.MoodUp.repository.MiembroProyectoRepository;
import com.example.MoodUp.repository.ProyectoRepository;
import com.example.MoodUp.repository.UsuarioRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class MiembroProyectoService {

    private final MiembroProyectoRepository miembroProyectoRepository;
    private final ProyectoRepository proyectoRepository;
    private final UsuarioRepository usuarioRepository;
    private final ProyectoAccesoService proyectoAccesoService;

    public MiembroProyectoService(MiembroProyectoRepository miembroProyectoRepository,
                                  ProyectoRepository proyectoRepository,
                                  UsuarioRepository usuarioRepository,
                                  ProyectoAccesoService proyectoAccesoService) {
        this.miembroProyectoRepository = miembroProyectoRepository;
        this.proyectoRepository = proyectoRepository;
        this.usuarioRepository = usuarioRepository;
        this.proyectoAccesoService = proyectoAccesoService;
    }

    // CREATE: Agregar un miembro al proyecto (solo el LIDER puede hacerlo, siempre como MIEMBRO)
    @Transactional
    public MiembroProyecto agregarMiembro(Proyecto proyecto, Usuario usuario, RolProyecto rol) {
        proyectoAccesoService.verificarLider(proyecto.getId());

        if (rol == RolProyecto.LIDER) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Los nuevos integrantes se agregan como MIEMBRO; usa transferir-lider para cambiar de líder.");
        }

        if (miembroProyectoRepository.findByProyectoIdAndUsuarioId(proyecto.getId(), usuario.getId()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El usuario ya es integrante de este proyecto.");
        }

        Proyecto proyectoBD = proyectoRepository.findById(proyecto.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Proyecto no encontrado."));
        Usuario usuarioBD = usuarioRepository.findById(usuario.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Usuario no encontrado."));

        MiembroProyecto nuevoMiembro = new MiembroProyecto();
        nuevoMiembro.setProyecto(proyectoBD);
        nuevoMiembro.setUsuario(usuarioBD);
        nuevoMiembro.setRol(RolProyecto.MIEMBRO);
        return miembroProyectoRepository.save(nuevoMiembro);
    }

    // READ: Listar integrantes de un proyecto (solo miembros del proyecto)
    @Transactional(readOnly = true)
    public List<MiembroProyecto> listarPorProyecto(Long proyectoId) {
        proyectoAccesoService.verificarMiembro(proyectoId);
        return miembroProyectoRepository.findByProyectoId(proyectoId);
    }

    // UPDATE: Transferir el rol de Líder a otro integrante (el líder actual pasa a MIEMBRO)
    @Transactional
    public void transferirLiderazgo(Long proyectoId, Long nuevoLiderUsuarioId) {
        MiembroProyecto liderActual = proyectoAccesoService.verificarLider(proyectoId);

        if (liderActual.getUsuario().getId().equals(nuevoLiderUsuarioId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ya eres el líder de este proyecto.");
        }

        MiembroProyecto nuevoLider = miembroProyectoRepository.findByProyectoIdAndUsuarioId(proyectoId, nuevoLiderUsuarioId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "El usuario no pertenece a este proyecto."));

        liderActual.setRol(RolProyecto.MIEMBRO);
        miembroProyectoRepository.save(liderActual);

        nuevoLider.setRol(RolProyecto.LIDER);
        miembroProyectoRepository.save(nuevoLider);
    }

    // DELETE: Expulsar a un miembro del proyecto (solo el LIDER; no puede expulsarse a sí mismo sin transferir liderazgo)
    @Transactional
    public void eliminarMiembro(Long proyectoId, Long usuarioId) {
        MiembroProyecto liderActual = proyectoAccesoService.verificarLider(proyectoId);

        if (liderActual.getUsuario().getId().equals(usuarioId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "El líder no puede eliminarse sin transferir primero su liderazgo.");
        }

        MiembroProyecto miembro = miembroProyectoRepository.findByProyectoIdAndUsuarioId(proyectoId, usuarioId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "El integrante no pertenece al proyecto."));
        miembroProyectoRepository.delete(miembro);
    }
}
