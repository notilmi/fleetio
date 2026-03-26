CREATE TABLE IF NOT EXISTS trucks (
    id uuid PRIMARY KEY,

    region text NOT NULL,

    latitude double precision,
    longitude double precision,

    speedKmh int,
    directionDegrees int,

    created_at timestamptz DEFAULT NULL,
    updated_at timestamptz DEFAULT NULL
)