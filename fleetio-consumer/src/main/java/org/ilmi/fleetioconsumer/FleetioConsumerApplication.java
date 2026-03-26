package org.ilmi.fleetioconsumer;

import org.ilmi.fleetiocommon.common.config.RabbitMQConfig;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;
import org.springframework.context.annotation.Import;

@SpringBootApplication
@Import(RabbitMQConfig.class)
@EnableJpaAuditing
public class FleetioConsumerApplication {

    public static void main(String[] args) {
        SpringApplication.run(FleetioConsumerApplication.class, args);
    }

}
