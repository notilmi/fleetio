package org.ilmi.fleetioconsumer.worker;

import org.ilmi.fleetiocommon.common.config.RabbitMQConfig;
import org.ilmi.fleetiocommon.common.event.LocationPingedEvent;
import org.ilmi.fleetioconsumer.model.Truck;
import org.ilmi.fleetioconsumer.persistence.repository.TruckRepository;
import org.ilmi.fleetioconsumer.web.controller.FleetDashboardController;
import org.springframework.amqp.rabbit.annotation.Exchange;
import org.springframework.amqp.rabbit.annotation.Queue;
import org.springframework.amqp.rabbit.annotation.QueueBinding;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
public class FleetIngestionWorker {
    private final FleetDashboardController fleetDashboardController;
    private final TruckRepository truckRepository;

    public FleetIngestionWorker(FleetDashboardController fleetDashboardController, TruckRepository truckRepository) {
        this.fleetDashboardController = fleetDashboardController;
        this.truckRepository = truckRepository;
    }

    @RabbitListener(
            bindings = @QueueBinding(
                    value = @Queue(autoDelete = "true", exclusive = "true"),
                    exchange = @Exchange(value = RabbitMQConfig.EXCHANGE_NAME, type = "topic"),
                    key = "region.#"
            )
    )
    public void receiveLivePing(LocationPingedEvent event) {
        // TODO: Make sure when saving went wrong it doesn't crash the entire app
        saveLocation(event);
        fleetDashboardController.publishToFleetUpdate(event);
    }

    private void saveLocation(LocationPingedEvent event) {
        Truck truck = new Truck();
        truck.setTruckId(UUID.fromString(event.truckId()));
        truck.setLatitude(event.latitude());
        truck.setLongitude(event.longitude());
        truck.setDirectionDegrees(event.directionDegrees());
        truck.setSpeedKmh(event.speedKmh());
        truck.setRegion(event.region());

        truckRepository.save(truck);
    }
}
