package com.example.MoodUp.service;

import com.example.MoodUp.model.MiembroProyecto;
import com.example.MoodUp.model.Proyecto;
import com.example.MoodUp.model.RegistroEmocional;
import com.example.MoodUp.model.RolProyecto;
import com.example.MoodUp.model.Usuario;
import com.example.MoodUp.repository.ProyectoRepository;
import com.example.MoodUp.repository.RegistroEmocionalRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;

@Service
public class RegistroEmocionalService {
    private final RegistroEmocionalRepository registroEmocionalRepository;
    private final ProyectoRepository proyectoRepository;
    private final ProyectoAccesoService proyectoAccesoService;

    public RegistroEmocionalService(RegistroEmocionalRepository registroEmocionalRepository,
                                    ProyectoRepository proyectoRepository,
                                    ProyectoAccesoService proyectoAccesoService) {
        this.registroEmocionalRepository = registroEmocionalRepository;
        this.proyectoRepository = proyectoRepository;
        this.proyectoAccesoService = proyectoAccesoService;
    }

    // CREATE: Cualquier miembro del proyecto puede registrar su propia emoción
    @Transactional
    public RegistroEmocional crear(RegistroEmocional registro) {
        if (registro.getProyecto() == null || registro.getProyecto().getId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El registro debe pertenecer a un proyecto.");
        }
        Long proyectoId = registro.getProyecto().getId();
        MiembroProyecto membresia = proyectoAccesoService.verificarMiembro(proyectoId);
        Proyecto proyecto = proyectoRepository.findById(proyectoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Proyecto no encontrado."));

        registro.setProyecto(proyecto);
        registro.setUsuario(membresia.getUsuario());
        registro.setFechaRegistro(LocalDate.now());
        return registroEmocionalRepository.save(registro);
    }

    // UPDATE: Solo el autor puede modificar su propio registro emocional
    @Transactional
    public RegistroEmocional actualizar(Long id, RegistroEmocional datos) {
        RegistroEmocional registro = buscarPropiedad(id);
        registro.setEmocion(datos.getEmocion());
        registro.setComentario(datos.getComentario());
        registro.setFechaRegistro(LocalDate.now());
        return registroEmocionalRepository.save(registro);
    }

    // READ: El LIDER ve las emociones de todo el equipo; un MIEMBRO solo ve las suyas (privacidad)
    @Transactional(readOnly = true)
    public List<RegistroEmocional> listarPorProyecto(Long proyectoId) {
        MiembroProyecto membresia = proyectoAccesoService.verificarMiembro(proyectoId);
        if (membresia.getRol() == RolProyecto.LIDER) {
            return registroEmocionalRepository.findByProyectoId(proyectoId);
        }
        return registroEmocionalRepository.findByProyectoIdAndUsuarioId(proyectoId, membresia.getUsuario().getId());
    }

    // READ: Buscar por id (LIDER puede ver cualquiera del proyecto; MIEMBRO solo los suyos)
    @Transactional(readOnly = true)
    public RegistroEmocional buscarPorId(Long id) {
        RegistroEmocional registro = registroEmocionalRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No existe el registro emocional con id: " + id));
        MiembroProyecto membresia = proyectoAccesoService.verificarMiembro(registro.getProyecto().getId());
        if (membresia.getRol() != RolProyecto.LIDER
                && !registro.getUsuario().getId().equals(membresia.getUsuario().getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "No puedes ver las emociones de otros miembros.");
        }
        return registro;
    }

    // DELETE: Solo el autor puede eliminar su propio registro emocional
    @Transactional
    public void eliminar(Long id) {
        RegistroEmocional registro = buscarPropiedad(id);
        registroEmocionalRepository.delete(registro);
    }

    private RegistroEmocional buscarPropiedad(Long id) {
        RegistroEmocional registro = registroEmocionalRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No existe el registro emocional con id: " + id));
        Usuario actual = proyectoAccesoService.verificarMiembro(registro.getProyecto().getId()).getUsuario();
        if (!registro.getUsuario().getId().equals(actual.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Solo puedes modificar o eliminar tus propios registros emocionales.");
        }
        return registro;
    }
}
