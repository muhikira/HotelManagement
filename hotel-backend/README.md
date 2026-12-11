# Hotel backend

First backend increment for the 250-room hotel design. Two independently deployable Java 25 / Spring Boot services own separate PostgreSQL databases. Reservations confirms bookings and writes an event to its SQL outbox. Arrivals consumes the event from Kafka and maintains the front-desk arrivals list.

## Run locally

Requirements are Java 25, Maven 3.9+, Docker Compose and Python 3 for the optional smoke check. The API binds to localhost by default. Treat the stack and credentials in Compose as local development fixtures.

```bash
docker compose up -d --wait
docker compose exec kafka /opt/kafka/bin/kafka-topics.sh --bootstrap-server localhost:9092 \
  --create --if-not-exists --topic hotel.reservations.events.v1 --partitions 3 --replication-factor 1
mvn clean package
```

Start these in separate terminals and wait for each `/actuator/health` endpoint to report healthy.

```bash
java -jar reservations/target/reservations-0.1.0.jar
java -jar arrivals/target/arrivals-0.1.0.jar
```

Flyway runs each service's migration on startup. Load demo inventory once Reservations is up.

```bash
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U reservations -d reservations < dev/seed.sql
python3 dev/smoke.py
```

The smoke check consumes a one-room suite fixture. It is intended for a fresh demo database. Compose preserves its database across restarts.

## HTTP API

| Port | Method | Path and input |
|---|---|---|
| 8081 | GET | `/v1/properties/{propertyId}/availability?arrival=YYYY-MM-DD&departure=YYYY-MM-DD` |
| 8081 | POST | `/v1/properties/{propertyId}/reservations`, header `Idempotency-Key`, JSON body with `roomType`, `arrival`, `departure`, `guestId` |
| 8082 | GET | `/v1/properties/{propertyId}/arrivals?date=YYYY-MM-DD` |

The demo property UUID is `00000000-0000-4000-8000-000000000001`. POST returns a confirmed booking priced at the current nightly rates. A repeat with the same property, key and body returns the original booking. A sold-out night or reuse of a key for a different request returns HTTP 409. Checkout day is excluded from inventory consumption. Arrivals is eventually consistent.

## Deployment boundary

Set `HOTEL_DB_URL`, `HOTEL_DB_USER`, `HOTEL_DB_PASSWORD`, `HOTEL_KAFKA_SERVERS`, `HOTEL_RESERVATION_TOPIC`, `BIND_ADDRESS` and `PORT` per service as appropriate. For AWS, the planned targets are ECS, RDS PostgreSQL and MSK. Infrastructure, MSK authentication and service identity are follow-on work. Keep both APIs local until authentication, staff permissions and property authorization are implemented.

This increment supports direct, pay-later bookings against preloaded inventory. The next backend work is temporary inventory holds, payment and cancellation workflows, and physical room assignment. Guest IDs are opaque caller-supplied references until Guest Profiles is available. Projection errors retry without committing the failed offset, so unresolved errors can delay newer events. Production event monitoring, alerting and recovery controls are follow-on work.
