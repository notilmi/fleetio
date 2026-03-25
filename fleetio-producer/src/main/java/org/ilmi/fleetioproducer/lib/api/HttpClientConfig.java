package org.ilmi.fleetioproducer.lib.api;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.client.support.RestClientHttpServiceGroupConfigurer;
import org.springframework.web.service.registry.ImportHttpServices;

@Configuration
@ImportHttpServices(group = "locationPrediction", types = {LocationPredictionClient.class})
public class HttpClientConfig {

    @Value("${location.prediction.api.base.url}")
    private String LOCATION_PREDICTION_API_URL;

    @Bean
    public RestClientHttpServiceGroupConfigurer groupConfigurer() {
        return groups -> {
            groups.filterByName("locationPrediction")
                    .forEachClient((group, builder) -> builder
                            .baseUrl(LOCATION_PREDICTION_API_URL)
                            .build()
                    );
    };
    }
}
