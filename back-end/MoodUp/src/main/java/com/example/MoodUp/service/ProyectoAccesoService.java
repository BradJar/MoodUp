package com.example.MoodUp.service;

import com.example.MoodUp.model.MiembroProyecto;
import com.example.MoodUp.model.RolProyecto;
import com.example.MoodUp.model.Usuario;
import com.example.MoodUp.repository.MiembroProyectoRepository;
import com.example.MoodUp.repository.UsuarioRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ProyectoAccesoService {

    private final UsuarioRepository usuarioRepository;
    private final MiembroProyectoRepository miembroProyectoRepository;

    public ProyectoAccesoService(UsuarioRepository usuarioRepository,
                                 MiembroProyectoRepository miembroProyectoRepository) {
        this.usuarioRepository = usuarioRepository;
        this.miembroProyectoRepository = miembroProyectoRepository;
    }

    /** Obtiene el usuario autenticado a partir del JWT en el SecurityContext. */
    @Transactional(readOnly = true)
    public Usuario obtenerUsuarioActual() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || "anonymousUser".equals(auth.getPrincipal())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Usuario no autenticado.");
        }
        return usuarioRepository.findByCorreo(auth.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Usuario no encontrado."));
    }

    /** Verifica que el usuario autenticado pertenezca al proyecto (LIDER o MIEMBRO). */
    @Transactional(readOnly = true)
    public MiembroProyecto verificarMiembro(Long proyectoId) {
        Usuario actual = obtenerUsuarioActual();
        return miembroProyectoRepository.findByProyectoIdAndUsuarioId(proyectoId, actual.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.FORBIDDEN, "No perteneces a este proyecto."));
    }

    /** Verifica que el usuario autenticado sea LIDER del proyecto. */
    @Transactional(readOnly = true)
    public MiembroProyecto verificarLider(Long proyectoId) {
        MiembroProyecto membresia = verificarMiembro(proyectoId);
        if (membresia.getRol() != RolProyecto.LIDER) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Solo el líder del proyecto puede realizar esta acción.");
        }
        return membresia;
    }
}
