package com.lingolife.backend.ride.service;

import com.lingolife.backend.ride.entity.Player;
import com.lingolife.backend.ride.repository.RideRepository;
import com.lingolife.backend.ride.repository.VisitRepository;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class VisitService {
  private final GuestService guests;
  private final RideRepository players;
  private final VisitRepository visits;
  private final Registry registry;

  public VisitService(
      GuestService guests, RideRepository players, VisitRepository visits, Registry registry) {
    this.guests = guests;
    this.players = players;
    this.visits = visits;
    this.registry = registry;
  }

  public record Feedback(boolean success, String line, int reward, List<String> visited) {}

  public List<String> progress(String token) {
    return visits.visited(guests.owner(token));
  }

  @Transactional
  public Feedback request(String token, String location, String sentence) {
    var id = guests.owner(token);
    var place = registry.counters.get(location);
    if (place == null) {
      throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }
    var player = players.get(id);
    if (!player.ride().phase.equals("IDLE")) {
      throw new ResponseStatusException(HttpStatus.CONFLICT);
    }
    var text =
        sentence.toLowerCase(Locale.ROOT).replaceAll("[^a-z ]", " ").replaceAll(" +", " ").trim();
    if (!Pattern.compile("\\b" + Pattern.quote(place.item()) + "\\b").matcher(text).find()
        || !text.matches(
            ".*\\b(like|need|please|could|can|may|want|get|have|looking for|buy|order)\\b.*")
        || text.matches(".*\\b(not|never|don t|no)\\b.*")) {
      return new Feedback(
          false, "Try asking politely for this item: " + place.item() + ".", 0, visits.visited(id));
    }
    if (player.wallet() < place.price()) {
      return new Feedback(
          false, "There isn't enough credit for that purchase.", 0, visits.visited(id));
    }
    boolean first = visits.record(id, location, place.item(), place.price(), sentence);
    if (first
        && !players.update(
            new Player(
                id,
                player.revision() + 1,
                player.wallet() - place.price(),
                player.xp() + 10,
                player.ride()))) {
      throw new ResponseStatusException(HttpStatus.CONFLICT);
    }
    return new Feedback(
        true,
        first
            ? "Here you go! Enjoy your visit to " + place.name() + "."
            : "You've already collected this item. No extra charge.",
        first ? 10 : 0,
        visits.visited(id));
  }
}
