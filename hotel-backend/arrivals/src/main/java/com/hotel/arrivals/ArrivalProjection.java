package com.hotel.arrivals;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

@Component
public class ArrivalProjection {
    private final JdbcClient sql;
    private final JsonMapper json;

    public ArrivalProjection(JdbcClient sql, JsonMapper json) {
        this.sql = sql;
        this.json = json;
    }

    public record Arrival(UUID reservationId, String roomType, LocalDate arrival, LocalDate departure) {}
    private record Confirmed(UUID eventId, String eventType, int schemaVersion, UUID propertyId,
                             UUID aggregateId, long aggregateVersion, String occurredAt,
                             String roomType, String arrival, String departure) {}

    @KafkaListener(topics = "${hotel.reservation-topic}")
    public void receive(String payload) {
        Confirmed event = json.readValue(payload, Confirmed.class);
        if (!"ReservationConfirmed".equals(event.eventType()) || event.schemaVersion() != 1) {
            throw new IllegalArgumentException("Unsupported reservation event");
        }
        sql.sql("""
                INSERT INTO expected_arrival (reservation_id, property_id, room_type,
                                              arrival, departure, event_id)
                VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (reservation_id) DO NOTHING
                """).params(event.aggregateId(), event.propertyId(), event.roomType(),
                            LocalDate.parse(event.arrival()), LocalDate.parse(event.departure()),
                            event.eventId()).update();
    }

    public List<Arrival> list(UUID propertyId, LocalDate date) {
        return sql.sql("""
                SELECT reservation_id, room_type, arrival, departure FROM expected_arrival
                WHERE property_id = ? AND arrival = ? ORDER BY reservation_id
                """).params(propertyId, date).query(Arrival.class).list();
    }
}
