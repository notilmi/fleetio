package org.ilmi.fleetioproducer.lib.api;

import org.ilmi.fleetioproducer.data.http.request.PredictByCoordsRequest;
import org.ilmi.fleetioproducer.data.http.request.PredictByLocationRequest;
import org.ilmi.fleetioproducer.data.http.response.PredictResponse;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.service.annotation.HttpExchange;
import org.springframework.web.service.annotation.PostExchange;

@HttpExchange("/predict")
public interface LocationPredictionClient {
    @PostExchange("/")
    PredictResponse predictByCoords(@RequestBody PredictByCoordsRequest request);

    @PostExchange("/")
    PredictResponse predictByLocation(@RequestBody PredictByLocationRequest request);
}
