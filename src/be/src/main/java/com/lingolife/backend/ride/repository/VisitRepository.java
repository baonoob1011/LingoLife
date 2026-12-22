package com.lingolife.backend.ride.repository;

import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class VisitRepository {
  private final JdbcTemplate db;

  public VisitRepository(JdbcTemplate db) {
    this.db = db;
  }

  public boolean record(UUID player, String location, String item, int cents, String text) {
    return db.update(
            "insert into city_visit(player_id,location_id,item,cost,utterance) values (?,?,?,?,?) on conflict do nothing",
            player,
            location,
            item,
            cents,
            text)
        == 1;
  }

  public List<String> visited(UUID player) {
    return db.queryForList(
        "select location_id from city_visit where player_id=? order by completed_at",
        String.class,
        player);
  }
}
