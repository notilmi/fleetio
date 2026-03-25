package org.ilmi.fleetioproducer.data.http.request;

import org.ilmi.fleetioproducer.data.RegionEnum;

public record PredictByLocationRequest(
        String truckId,
        String location,
        Integer speedKmh,
        Integer directionDegrees,
        Integer predictionIntervalSeconds
) {
}
