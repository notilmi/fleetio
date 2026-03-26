package org.ilmi.fleetioconsumer.persistence.repository;

import org.ilmi.fleetioconsumer.model.Truck;
import org.jspecify.annotations.NonNull;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface TruckRepository extends JpaRepository<@NonNull Truck, @NonNull UUID> {
}
