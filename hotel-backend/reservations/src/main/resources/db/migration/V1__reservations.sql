CREATE TABLE inventory (
    property_id uuid NOT NULL,
    room_type varchar(32) NOT NULL,
    night date NOT NULL,
    capacity integer NOT NULL CHECK (capacity >= 0),
    booked integer NOT NULL DEFAULT 0 CHECK (booked >= 0 AND booked <= capacity),
    price numeric(12,2) NOT NULL CHECK (price >= 0),
    currency char(3) NOT NULL,
    PRIMARY KEY (property_id, room_type, night)
);

CREATE TABLE reservation (
    id uuid PRIMARY KEY,
    property_id uuid NOT NULL,
    request_key varchar(128) NOT NULL,
    room_type varchar(32) NOT NULL,
    arrival date NOT NULL,
    departure date NOT NULL CHECK (departure > arrival),
    guest_id uuid NOT NULL,
    total numeric(16,2) NOT NULL CHECK (total >= 0),
    currency char(3) NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (property_id, request_key)
);

CREATE TABLE reservation_night (
    reservation_id uuid NOT NULL REFERENCES reservation(id),
    night date NOT NULL,
    price numeric(12,2) NOT NULL,
    PRIMARY KEY (reservation_id, night)
);

CREATE TABLE outbox (
    id uuid PRIMARY KEY,
    aggregate_id uuid NOT NULL REFERENCES reservation(id),
    payload text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX outbox_created_idx ON outbox (created_at, id);
