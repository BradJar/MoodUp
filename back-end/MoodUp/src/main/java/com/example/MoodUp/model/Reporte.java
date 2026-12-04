package com.example.MoodUp.model;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "reportes")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Reporte {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // "USUARIO" o "PROYECTO"
    @Column(nullable = false, length = 20)
    private String tipo;

    @Column(name = "objetivo_id", nullable = false)
    private Long objetivoId;

    @Column(name = "objetivo_nombre", length = 150)
    private String objetivoNombre;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "reportado_por_id", nullable = false)
    private Usuario reportadoPor;

    @Column(nullable = false, length = 120)
    private String motivo;

    @Column(columnDefinition = "TEXT")
    private String descripcion;

    @Column(nullable = false, length = 20)
    private String estado = "PENDIENTE";

    @Column(name = "nota_admin", columnDefinition = "TEXT")
    private String notaAdmin;

    @Column(name = "fecha_creacion", nullable = false, updatable = false)
    private LocalDateTime fechaCreacion = LocalDateTime.now();
}