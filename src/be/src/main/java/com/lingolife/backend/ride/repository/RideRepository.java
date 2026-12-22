package com.lingolife.backend.ride.repository;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lingolife.backend.ride.dto.request.Turn;
import com.lingolife.backend.ride.entity.Player;
import com.lingolife.backend.ride.entity.Ride;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class RideRepository {
  private final JdbcTemplate db;
  private final ObjectMapper json;

  RideRepository(JdbcTemplate db, ObjectMapper json) {
    this.db = db;
    this.json = json;
  }

  private String encode(Object o) {
    try {
      return json.writeValueAsString(o);
    } catch (JsonProcessingException e) {
      throw new IllegalStateException(e);
    }
  }

  private Ride decode(String s) {
    try {
      return json.readValue(s, Ride.class);
    } catch (JsonProcessingException e) {
      throw new IllegalStateException(e);
    }
  }

  public void create(UUID id) {
    db.update("insert into taxi_player(id,ride) values (?,?::jsonb)", id, encode(new Ride()));
  }

  public Player get(UUID id) {
    return db.queryForObject(
        "select revision,wallet,xp,ride from taxi_player where id=?",
        (rs, i) ->
            new Player(id, rs.getLong(1), rs.getInt(2), rs.getInt(3), decode(rs.getString(4))),
        id);
  }

  public boolean update(Player p) {
    return db.update(
            "update taxi_player set revision=?, wallet=?, xp=?,ride=?::jsonb,updated_at=now() where id=? and revision=?",
            p.revision(),
            p.wallet(),
            p.xp(),
            encode(p.ride()),
            p.id(),
            p.revision() - 1)
        == 1;
  }

  public void history(Player p, Turn turn) {
    db.update(
        "insert into taxi_turn(player_id,revision,request,result) values (?,?,?::jsonb,?::jsonb)",
        p.id(),
        p.revision(),
        encode(turn),
        encode(p.ride()));
  }
}
