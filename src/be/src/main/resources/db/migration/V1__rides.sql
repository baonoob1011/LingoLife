CREATE TABLE taxi_player (
 id uuid PRIMARY KEY, revision bigint NOT NULL DEFAULT 0,
 wallet integer NOT NULL DEFAULT 10000 CHECK (wallet >= 0),
 xp integer NOT NULL DEFAULT 0 CHECK (xp >= 0),
 ride jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE taxi_turn (
 player_id uuid NOT NULL REFERENCES taxi_player(id),
 revision bigint NOT NULL, request jsonb NOT NULL, result jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(player_id,revision)
);
