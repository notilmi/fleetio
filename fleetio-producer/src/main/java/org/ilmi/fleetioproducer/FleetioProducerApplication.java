package org.ilmi.fleetioproducer;

import org.ilmi.fleetiocommon.common.config.RabbitMQConfig;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Import;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
@Import(RabbitMQConfig.class)
public class FleetioProducerApplication {

    public static void main(String[] args) {
        SpringApplication.run(FleetioProducerApplication.class, args);
    }

}
