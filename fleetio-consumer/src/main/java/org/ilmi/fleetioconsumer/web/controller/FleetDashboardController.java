package org.ilmi.fleetioconsumer.web.controller;

import org.ilmi.fleetiocommon.common.event.LocationPingedEvent;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

@RestController
public class FleetDashboardController {
    private final List<SseEmitter> emitters = new CopyOnWriteArrayList<>();

    @GetMapping(
            path = "/api/fleet/stream",
            produces = MediaType.TEXT_EVENT_STREAM_VALUE
    )
    public SseEmitter subscribeToFleetUpdate() {
        SseEmitter emitter = new SseEmitter(Long.MAX_VALUE); // Never times out

        this.emitters.add(emitter);

        emitter.onCompletion(() -> emitters.remove(emitter));
        emitter.onTimeout(() -> emitters.remove(emitter));
        emitter.onError(e -> emitters.remove(emitter));

        return emitter;
    }

    public void publishToFleetUpdate(LocationPingedEvent event) {
        for (SseEmitter emitter : this.emitters) {
            try {
                emitter.send(event);
            } catch (Exception e) {
                // Remove if a connection died silently
                emitters.remove(emitter);
            }
        }
    }
}
