package org.ilmi.fleetiocommon.common.config;

import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.support.converter.JacksonJsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RabbitMQConfig {
    public static final String EXCHANGE_NAME = "fleet.tracking.exchange";
    public static final String INGESTION_QUEUE = "queue.fleet.ingestion";
    public static final String ALERT_SUMATRA_QUEUE = "queue.fleet.alerts.sumatra";

    @Bean
    public TopicExchange fleetExchange() {
        return new TopicExchange(EXCHANGE_NAME);
    }

    @Bean
    public Queue ingestionQueue() {
        return new Queue(INGESTION_QUEUE, true);
    }

    @Bean
    public Queue alertSumatraQueue() {
        return new Queue(ALERT_SUMATRA_QUEUE, true);
    }

    @Bean
    public Binding ingestionBinding(Queue ingestionQueue, TopicExchange fleetExchange) {
        // "region.#" means catch absolutely everything that starts with "region."
        return BindingBuilder
                .bind(ingestionQueue)
                .to(fleetExchange)
                .with("region.#");
    }

    @Bean
    public Binding alertSumatraBinding(Queue alertSumatraQueue, TopicExchange fleetExchange) {
        // "region.sumatra.*" catches "region.sumatra.selatan", "region.sumatra.utara", etc.
        return BindingBuilder.bind(alertSumatraQueue).to(fleetExchange).with("region.sumatra.*");
    }

    @Bean
    public MessageConverter jsonMessageConverter() {
        return new JacksonJsonMessageConverter();
    }
}
