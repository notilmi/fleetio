package org.ilmi.fleetioproducer.data.http.request;

import org.ilmi.fleetioproducer.data.RegionEnum;

public record PredictByCoordsRequest(
        String truckId,
        Double latitude,
        Double longitude,
        Integer speedKmh,
        Integer directionDegrees,
        Integer predictionIntervalSeconds
) {
}
