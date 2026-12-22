CREATE TABLE city_visit (
 player_id uuid NOT NULL REFERENCES taxi_player(id),
 location_id varchar(64) NOT NULL,
 item varchar(64) NOT NULL,
 cost integer NOT NULL CHECK (cost>=0),
 utterance varchar(240) NOT NULL,
 completed_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (player_id,location_id)
);
