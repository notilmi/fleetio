package org.ilmi.fleetiocommon.common.event;

public record LocationPingedEvent(
        String truckId,
        String region,
        Double latitude,
        Double longitude,
        Integer speedKmh,
        ///  Mocks direction in degrees (0-360) where 0 is north, 90 is east, 180 is south, and 270 is west
        Integer directionDegrees,
        String timestamp
) {
}
