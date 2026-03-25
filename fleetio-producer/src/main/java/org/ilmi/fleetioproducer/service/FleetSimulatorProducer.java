package org.ilmi.fleetioproducer.service;

import lombok.extern.slf4j.Slf4j;
import org.ilmi.fleetiocommon.common.config.RabbitMQConfig;
import org.ilmi.fleetiocommon.common.event.LocationPingedEvent;
import org.ilmi.fleetioproducer.data.LastKnownPosition;
import org.ilmi.fleetioproducer.data.RegionEnum;
import org.ilmi.fleetioproducer.data.RegionMap;
import org.ilmi.fleetioproducer.data.http.request.PredictByCoordsRequest;
import org.ilmi.fleetioproducer.data.http.request.PredictByLocationRequest;
import org.ilmi.fleetioproducer.data.http.response.PredictResponse;
import org.ilmi.fleetioproducer.lib.api.LocationPredictionClient;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
@Slf4j
public class FleetSimulatorProducer {
    private final RabbitTemplate rabbitTemplate;

    // Use concurrent collections because simulation runs in parallel stream
    private final List<UUID> truckIds = Collections.synchronizedList(new ArrayList<>());
    private final Map<UUID, LastKnownPosition> trucksLastKnownLocation = new ConcurrentHashMap<>(); // Map of Truck ID to Last Known Location ID
    private final Integer FLEET_COUNT = 10;


    private final LocationPredictionClient locationPredictionClient;

    public FleetSimulatorProducer(RabbitTemplate rabbitTemplate, LocationPredictionClient locationPredictionClient) {
        this.rabbitTemplate = rabbitTemplate;
        this.locationPredictionClient = locationPredictionClient;
    }

    /// Simulate speed from 60 to 120km/h
    private Integer randomSpeedKmh() {
        return (int) (Math.random() * 60) + 60;
    }

    private Integer randomDirectionDegrees() {
        return (int) (Math.random() * 361);
    }

    private Integer normalizeDirectionDegrees(Integer directionDegrees) {
        if (directionDegrees == null) {
            return randomDirectionDegrees();
        }

        return Math.floorMod(directionDegrees, 361);
    }

    private void fetchTrucks() {
        for (int i = 0; i < FLEET_COUNT; i++) {
            UUID truckId = UUID.randomUUID();
            truckIds.add(truckId);
        }
    }

    @Scheduled(fixedRate = 5000)
    public void simulateFleet() {
        log.info("Starting simulation {} ??", Instant.now().toString());

        // If prediction client isn't available, skip simulation but keep app running
        if (this.locationPredictionClient == null) {
            log.error("LocationPredictionClient is not configured. Skipping fleet simulation iterations.");
            return;
        }

        if (truckIds.isEmpty()) {
            fetchTrucks();
        }

        // Process Parallel-ish. Ensure exceptions for one truck don't stop others.
        truckIds.parallelStream().forEach(truckId -> {
            try {
                log.info("Fetching truck {} ??", truckId);

                PredictResponse result;
                Integer speed = randomSpeedKmh();
                Integer direction;

                LastKnownPosition lastKnownPosition = trucksLastKnownLocation.get(truckId);

                if (lastKnownPosition != null) {
                    direction = normalizeDirectionDegrees(lastKnownPosition.directionDegrees());

                    result = locationPredictionClient.predictByCoords(
                            new PredictByCoordsRequest(
                                    truckId.toString(),
                                    lastKnownPosition.latitude(),
                                    lastKnownPosition.longitude(),
                                    speed,
                                    direction,
                                    5
                            )
                    );
                } else {
                    direction = randomDirectionDegrees();

                    result = locationPredictionClient.predictByLocation(
                            new PredictByLocationRequest(
                                    truckId.toString(),
                                    RegionEnum.randomRegion().getDisplayName(),
                                    speed,
                                    direction,
                                    5
                            )
                    );
                }

                if (result == null) {
                    log.error("Prediction client returned null for truck {} - skipping this iteration", truckId);
                    return; // skip this truck but continue with others
                }

                // Save Last Known Position (Thread-safe due to ConcurrentHashMap)
                trucksLastKnownLocation.put(truckId, new LastKnownPosition(
                        result.predictedLatitude(),
                        result.predictedLongitude(),
                        speed,
                        normalizeDirectionDegrees(direction)
                ));

                // Format Routing Key
                String region = RegionMap.REGION_FORMAT_MAP.getOrDefault(
                        result.currentRegion().toUpperCase(),
                        "unknown.region"
                );
                String routingKey = "region." + region;

                // Create Event (No need to look up the map again, we already have speed/direction)
                LocationPingedEvent event = new LocationPingedEvent(
                        result.truckId(),
                        result.currentRegion(),
                        result.predictedLatitude(),
                        result.predictedLongitude(),
                        speed,
                        normalizeDirectionDegrees(direction),
                        Instant.now().toString()
                );

                log.info("Data sent to Queue ??: {}", event);

                // Push to RabbitMQ immediately (RabbitTemplate is thread-safe)
                rabbitTemplate.convertAndSend(
                        RabbitMQConfig.EXCHANGE_NAME,
                        routingKey,
                        event
                );
            } catch (Exception e) {
                // Log full details but don't rethrow so other iterations continue
                log.error("Error while simulating truck {}: {}", truckId, e.getMessage(), e);
            }
        });
    }


}
