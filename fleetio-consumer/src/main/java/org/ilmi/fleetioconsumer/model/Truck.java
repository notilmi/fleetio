package org.ilmi.fleetioconsumer.model;

import jakarta.persistence.*;
import lombok.*;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;

import java.io.Serializable;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "trucks")
@EntityListeners(AuditingEntityListener.class)
@AllArgsConstructor
@NoArgsConstructor
@Getter
@Setter
@ToString
public class Truck implements Serializable {
    @Id
    @Column(name = "id", nullable = false, unique = true)
    private UUID truckId;

    @Column(name = "region", nullable = false)
    private String region;

    // Position
    private Double latitude;
    private Double longitude;

    @Column(name = "speedkmh")
    private Integer speedKmh;

    @Column(name = "directiondegrees")
    private Integer directionDegrees;

    @CreatedDate
    @Column(name = "created_at", nullable = false, updatable = false)
    protected LocalDateTime createdAt;

    @LastModifiedDate
    @Column(name = "updated_at", nullable = false)
    protected LocalDateTime updatedAt;

}
