package com.hotel.reservations;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.json.JsonMapper;

@Service
public class ReservationService {
    private final JdbcClient sql;
    private final JsonMapper json;

    public ReservationService(JdbcClient sql, JsonMapper json) {
        this.sql = sql;
        this.json = json;
    }

    public record Request(@Pattern(regexp = "[A-Z0-9_-]{1,32}") @NotNull String roomType,
                          @NotNull LocalDate arrival, @NotNull LocalDate departure,
                          @NotNull UUID guestId) {}
    public record Reservation(UUID id, UUID propertyId, String roomType, LocalDate arrival,
                              LocalDate departure, UUID guestId, BigDecimal total, String currency) {}
    public record Offer(String roomType, int available, BigDecimal total, String currency) {}
    private record Night(LocalDate night, BigDecimal price, String currency) {}
    private record Confirmed(UUID eventId, String eventType, int schemaVersion, UUID propertyId,
                             UUID aggregateId, long aggregateVersion, String occurredAt,
                             String roomType, String arrival, String departure) {}

    public List<Offer> availability(UUID property, LocalDate arrival, LocalDate departure) {
        long nights = validateDates(arrival, departure);
        return sql.sql("""
                SELECT room_type, MIN(capacity - booked) AS available, SUM(price) AS total,
                       MIN(currency) AS currency
                FROM inventory
                WHERE property_id = ? AND night >= ? AND night < ?
                GROUP BY room_type
                HAVING COUNT(*) = ? AND MIN(capacity - booked) > 0 AND MIN(currency) = MAX(currency)
                ORDER BY room_type
                """).params(property, arrival, departure, nights).query(Offer.class).list();
    }

    @Transactional
    public Reservation book(UUID property, String key, Request request) {
        validateDates(request.arrival(), request.departure());
        UUID id = UUID.randomUUID();
        // A provisional row serializes requests sharing an idempotency key.
        int inserted = sql.sql("""
                INSERT INTO reservation (id, property_id, request_key, room_type, arrival,
                                         departure, guest_id, total, currency)
                VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'XXX')
                ON CONFLICT (property_id, request_key) DO NOTHING
                """).params(id, property, key, request.roomType(), request.arrival(),
                            request.departure(), request.guestId()).update();
        if (inserted == 0) {
            Reservation previous = sql.sql("""
                    SELECT id, property_id, room_type, arrival, departure, guest_id, total, currency
                    FROM reservation WHERE property_id = ? AND request_key = ?
                    """).params(property, key).query(Reservation.class).single();
            if (!new Request(previous.roomType(), previous.arrival(), previous.departure(),
                             previous.guestId()).equals(request)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Idempotency key already used");
            }
            return previous;
        }

        List<Night> nights = request.arrival().datesUntil(request.departure()).map(night ->
                sql.sql("""
                        UPDATE inventory SET booked = booked + 1
                        WHERE property_id = ? AND room_type = ? AND night = ? AND booked < capacity
                        RETURNING night, price, currency
                        """).params(property, request.roomType(), night).query(Night.class).optional()
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT,
                                "Room unavailable for one or more nights"))).toList();
        String currency = nights.getFirst().currency();
        if (nights.stream().anyMatch(night -> !currency.equals(night.currency()))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Inconsistent rate currencies");
        }
        BigDecimal total = nights.stream().map(Night::price).reduce(BigDecimal.ZERO, BigDecimal::add);
        for (Night night : nights) {
            sql.sql("INSERT INTO reservation_night VALUES (?, ?, ?)")
                    .params(id, night.night(), night.price()).update();
        }
        sql.sql("UPDATE reservation SET total = ?, currency = ? WHERE id = ?")
                .params(total, currency, id).update();
        UUID eventId = UUID.randomUUID();
        Confirmed event = new Confirmed(eventId, "ReservationConfirmed", 1, property, id, 1,
                Instant.now().toString(), request.roomType(), request.arrival().toString(),
                request.departure().toString());
        sql.sql("INSERT INTO outbox (id, aggregate_id, payload) VALUES (?, ?, ?)")
                .params(eventId, id, json.writeValueAsString(event)).update();
        return new Reservation(id, property, request.roomType(), request.arrival(),
                request.departure(), request.guestId(), total, currency);
    }

    private long validateDates(LocalDate arrival, LocalDate departure) {
        long nights = ChronoUnit.DAYS.between(arrival, departure);
        if (nights < 1 || nights > 30 || arrival.getYear() < 2000 || departure.getYear() > 9999) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select a stay of 1 to 30 nights");
        }
        return nights;
    }
}
