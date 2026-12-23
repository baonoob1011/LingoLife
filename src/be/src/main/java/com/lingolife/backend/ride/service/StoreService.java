package com.lingolife.backend.ride.service;

import com.lingolife.backend.ride.entity.Player;
import com.lingolife.backend.ride.repository.RideRepository;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class StoreService {
  private final GuestService guests;
  private final RideRepository players;
  private final Map<UUID, Visitor> visitors = new HashMap<>();
  private static final int[] PRICES = {
    199, 159, 225, 175, 275, 250, 299, 350, 250, 225, 350, 399, 250
  };

  public StoreService(GuestService guests, RideRepository players) {
    this.guests = guests;
    this.players = players;
  }

  public record Receipt(long revision, int total, List<Integer> items, String method) {}

  public record Pose(double x, double z, double yaw, int seat) {}

  public record Visitor(UUID key, Pose pose, long seen) {}

  public record Room(boolean accepted, List<Visitor> others) {}

  public synchronized Room enter(String token, Pose pose) {
    var owner = guests.owner(token);
    long now = System.currentTimeMillis();
    visitors.values().removeIf(v -> now - v.seen() > 5000);
    if (pose.seat() == -2) {
      visitors.remove(owner);
      return new Room(true, List.of());
    }
    if (!Double.isFinite(pose.yaw())
        || !(Math.abs(pose.x()) <= 10 && pose.z() >= -24 && pose.z() <= 0)
        || pose.seat() < -1
        || pose.seat() > 3) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    }
    var others =
        visitors.entrySet().stream()
            .filter(e -> !e.getKey().equals(owner))
            .map(Map.Entry::getValue)
            .toList();
    boolean accepted =
        pose.seat() < 0 || others.stream().noneMatch(v -> v.pose().seat() == pose.seat());
    if (accepted) {
      var previous = visitors.get(owner);
      visitors.put(
          owner, new Visitor(previous == null ? UUID.randomUUID() : previous.key(), pose, now));
    }
    return new Room(accepted, others);
  }

  public static int total(List<Integer> items) {
    if (items.isEmpty() || items.size() > 60) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    }
    int sum = 0;
    for (Integer id : items) {
      if (id == null || id < 0 || id >= PRICES.length * 8) {
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
      }
      sum += PRICES[id / 8];
    }
    return sum;
  }

  @Transactional
  public Receipt buy(String token, long revision, List<Integer> items, String method) {
    int amount = total(items);
    var player = players.get(guests.owner(token));
    if (player.wallet() < amount) {
      throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY);
    }
    if (player.revision() != revision
        || !"IDLE".equals(player.ride().phase)
        || !players.update(
            new Player(
                player.id(), revision + 1, player.wallet() - amount, player.xp(), player.ride()))) {
      throw new ResponseStatusException(HttpStatus.CONFLICT);
    }
    return new Receipt(revision + 1, amount, items, method);
  }
}
