// Endpoint público de login: valida correo/contrasena contra la tabla usuarios.
// Si son correctos devuelve un JWT; si no, 401. Todo lo demás exige ese token.
package com.example.MoodUp.controller;

import com.example.MoodUp.model.Usuario;
import com.example.MoodUp.repository.UsuarioRepository;
import com.example.MoodUp.service.JwtService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    public record LoginRequest(String correo, String contrasena) {}

    public record LoginResponse(
            String token,
            String tipo,
            Long id,
            String nombre,
            String apellido,
            String correo,
            String rol,
            List<String> roles
    ) {}

    public record ErrorResponse(String error) {}

    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final UsuarioRepository usuarioRepository;

    public AuthController(AuthenticationManager authenticationManager,
                          JwtService jwtService,
                          UsuarioRepository usuarioRepository) {
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
        this.usuarioRepository = usuarioRepository;
    }

    // POST /api/auth/login
    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest request) {
        try {
            Authentication auth = authenticationManager.authenticate(
                    UsernamePasswordAuthenticationToken.unauthenticated(request.correo(), request.contrasena()));
            // Solo los ROLE_*: Spring Security agrega también factores internos que no deben ir en el token
            List<String> roles = auth.getAuthorities().stream()
                    .map(GrantedAuthority::getAuthority)
                    .filter(a -> a.startsWith("ROLE_"))
                    .toList();
            Usuario usuario = usuarioRepository.findByCorreo(auth.getName())
                    .orElseThrow(() -> new UsernameNotFoundException("Usuario no encontrado: " + auth.getName()));
            String token = jwtService.generarToken(usuario.getCorreo(), roles);
            return ResponseEntity.ok(new LoginResponse(
                    token,
                    "Bearer",
                    usuario.getId(),
                    usuario.getNombre(),
                    usuario.getApellido(),
                    usuario.getCorreo(),
                    usuario.getRol(),
                    roles
            ));
        } catch (AuthenticationException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(new ErrorResponse("Credenciales inválidas"));
        }
    }
}
