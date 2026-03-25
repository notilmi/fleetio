package org.ilmi.fleetioproducer.data.http.response;

public record PredictResponse(
        String truckId,
        Double predictedLatitude,
        Double predictedLongitude,
        String currentRegion,
        Boolean snappedToRoad
) {
}
