package com.hotel.reservations;

import java.util.UUID;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class OutboxRelay {
    private final JdbcClient sql;
    private final KafkaTemplate<String, String> kafka;
    private final String topic;

    public OutboxRelay(JdbcClient sql, KafkaTemplate<String, String> kafka,
                       @Value("${hotel.reservation-topic}") String topic) {
        this.sql = sql;
        this.kafka = kafka;
        this.topic = topic;
    }

    private record Message(UUID id, UUID aggregateId, String payload) {}

    @Scheduled(fixedDelayString = "${hotel.outbox-delay-ms:250}")
    @Transactional
    public void publish() {
        sql.sql("""
                SELECT id, aggregate_id, payload FROM outbox
                ORDER BY created_at, id LIMIT 1 FOR UPDATE SKIP LOCKED
                """).query(Message.class).optional().ifPresent(this::publish);
    }

    private void publish(Message message) {
        try {
            kafka.send(topic, message.aggregateId().toString(), message.payload()).get(3, TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Outbox publishing interrupted", e);
        } catch (ExecutionException | TimeoutException e) {
            throw new IllegalStateException("Outbox publish will be retried", e);
        }
        sql.sql("DELETE FROM outbox WHERE id = ?").param(message.id()).update();
    }
}
