CREATE TABLE expected_arrival (
    reservation_id uuid PRIMARY KEY,
    property_id uuid NOT NULL,
    room_type varchar(32) NOT NULL,
    arrival date NOT NULL,
    departure date NOT NULL,
    event_id uuid NOT NULL UNIQUE
);
CREATE INDEX expected_arrival_property_date_idx
    ON expected_arrival (property_id, arrival, reservation_id);
