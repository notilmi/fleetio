package org.ilmi.fleetioproducer.data;

public record LastKnownPosition(
        double latitude,
        double longitude,
        Integer speedKmh,
        Integer directionDegrees
) {
}
