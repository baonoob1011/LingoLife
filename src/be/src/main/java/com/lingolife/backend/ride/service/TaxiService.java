package com.lingolife.backend.ride.service;

import com.lingolife.backend.ride.dto.request.Turn;
import com.lingolife.backend.ride.dto.response.RideView;
import com.lingolife.backend.ride.entity.Player;
import com.lingolife.backend.ride.entity.Ride;
import com.lingolife.backend.ride.mapper.RideMapper;
import com.lingolife.backend.ride.repository.RideRepository;
import java.util.Locale;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

@Service
public class TaxiService {
  private final RideRepository repo;
  private final RideMapper mapper;
  private final Registry map;
  private final DriverAI ai;
  private final TransactionTemplate tx;
  private final GuestService guests;

  TaxiService(
      RideRepository repo,
      RideMapper mapper,
      Registry map,
      DriverAI ai,
      TransactionTemplate tx,
      GuestService guests) {
    this.repo = repo;
    this.mapper = mapper;
    this.map = map;
    this.ai = ai;
    this.tx = tx;
    this.guests = guests;
  }

  public GuestSession openSession(String token) {
    UUID id = token == null ? create() : guests.owner(token);
    return new GuestSession(guests.cookie(id), get(id));
  }

  public RideView guestTurn(String token, Turn turn) {
    return turn(guests.owner(token), turn);
  }

  public record GuestSession(String cookie, RideView view) {
    @Override
    public String toString() {
      return "GuestSession[view=" + view + "]";
    }
  }

  public UUID create() {
    UUID id = UUID.randomUUID();
    repo.create(id);
    return id;
  }

  public RideView get(UUID id) {
    return mapper.view(repo.get(id));
  }

  private static void require(boolean valid) {
    if (!valid) {
      throw new ResponseStatusException(HttpStatus.CONFLICT);
    }
  }

  public RideView turn(UUID id, Turn t) {
    Player p = repo.get(id);
    require(p.revision() == t.revision());
    Ride r = p.ride();
    int wallet = p.wallet(), xp = p.xp();
    r.source = "rules";
    switch (t.event()) {
      case "HAIL" -> {
        require(r.phase.equals("IDLE") && map.valid(t.text()) && wallet >= 250);
        r = new Ride();
        r.phase = "REQUESTED";
        r.target = t.text();
        r.goal("Hail a taxi");
        r.say("HAIL", "I'm on my way!", "Mình đang đến!");
      }
      case "CANCEL" -> {
        require(!r.phase.equals("IDLE") && !r.phase.equals("EXITING"));
        r = new Ride();
      }
      case "BOARD" -> {
        require(r.phase.equals("REQUESTED"));
        r.phase = "WAITING_FOR_DESTINATION";
        r.target = "";
        r.say(
            "BOARD",
            "Hi, I'm Maya. Where would you like to go?",
            "Chào bạn, mình là Maya. Bạn muốn đi đâu?");
      }
      case "ARRIVE" -> {
        require(r.phase.equals("DRIVING") && r.target.equals(t.text()) && t.meters() > 0);
        r.meters = t.meters();
        r.fare = Math.min(wallet, fare(r));
        r.pending = "";
        r.phase = "ARRIVED";
        r.say(
            "ARRIVE",
            "We're here! That'll be " + money(r.fare) + ". Cash or card?",
            "Đã đến nơi. Bạn trả tiền mặt hay thẻ?");
      }
      case "SAY" -> {
        require(
            !t.text().isBlank()
                && java.util.Set.of(
                        "WAITING_FOR_DESTINATION", "DRIVING", "ARRIVED", "PAYMENT", "EXITING")
                    .contains(r.phase));
        if (r.phase.equals("DRIVING")) {
          r.meters = Math.max(t.meters(), r.meters);
        }
        speak(r, t);
        if ("COMPLETE_PAYMENT".equals(r.action)) {
          wallet -= r.fare;
        }
      }
      case "EXIT" -> {
        require(r.phase.equals("EXITING"));
        r.phase = "IDLE";
        r.earned = r.goals.size() * 10;
        xp += r.earned;
        r.say("EXIT_VEHICLE", "Have a lovely day!", "Chúc bạn một ngày tốt lành!");
      }
      default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    }
    var updated = new Player(id, p.revision() + 1, wallet, xp, r);
    tx.executeWithoutResult(
        status -> {
          require(repo.update(updated));
          repo.history(updated, t);
        });
    return mapper.view(updated);
  }

  private int fare(Ride r) {
    return 250
        + (int)
            Math.round(
                r.meters * 1.5
                    + Math.min(900, (System.currentTimeMillis() - r.start) / 1000.0) * 2);
  }

  private String money(int cents) {
    return String.format(Locale.US, "$%.2f", cents / 100.0);
  }

  private void speak(Ride r, Turn t) {
    String q = t.text().strip().toLowerCase(Locale.ROOT);
    boolean driving = r.phase.equals("DRIVING"),
        arrived = r.phase.equals("ARRIVED") || r.phase.equals("PAYMENT");
    r.say("CLARIFY", "Could you say that another way?", "Bạn nói cách khác được không?");
    if (q.matches(".*\\b(thanks|thank you)\\b.*")) {
      r.goal("Thank the driver");
    }
    if (r.phase.equals("EXITING")) {
      r.say("GOODBYE", "You're welcome! See you soon.", "Không có gì. Hẹn gặp lại!");
      return;
    }
    if (arrived
        && q.matches(".*\\b(card|cash)\\b.*")
        && !q.matches(".*(not|don't|cash or|card or).*")) {
      r.payment = q.contains("card") ? "card" : "cash";
      r.phase = "EXITING";
      r.goal("Pay");
      r.words.add(r.payment);
      r.say(
          "COMPLETE_PAYMENT",
          "Paid by " + r.payment + ". Thank you!",
          "Đã thanh toán. Cảm ơn bạn!");
      return;
    }
    if (q.matches(".*(fare|how much|cost|price|owe).*")) {
      r.goal("Ask fare");
      r.words.add("fare");
      if (arrived) {
        r.phase = "PAYMENT";
      }
      r.say(
          "REQUEST_FARE",
          "The fare is " + money(arrived ? r.fare : driving ? fare(r) : 250) + ".",
          "Đây là số tiền cước hiện tại.");
      return;
    }
    if (arrived) {
      r.say("PAYMENT", "Cash or card, please?", "Tiền mặt hay thẻ?");
      return;
    }
    if (q.matches(".*(how long|how far|what time|eta|when will).*")) {
      r.goal("Ask time");
      r.words.add("arrival");
      r.say(
          "REQUEST_ARRIVAL_TIME",
          "Check the estimate on the meter. It depends on traffic.",
          "Xem thời gian dự kiến trên đồng hồ nhé.");
      return;
    }
    if (driving
        && q.matches(
            ".*(stop here|pull over|drop me off here|stop please|stop the car|^stop[.!]?$).*")
        && map.valid(t.next())) {
      r.target = t.next();
      r.pending = "";
      r.goal("Give directions");
      r.say(
          "STOP_VEHICLE",
          "I'll pull over at the next safe stop.",
          "Mình sẽ tấp vào điểm an toàn kế tiếp.");
      return;
    }
    var matches = map.find(q);
    if (matches.size() == 1 && !q.matches(".*\\b(not|don't|never)\\b.*")) {
      var stop = matches.getFirst();
      r.pending = stop.id();
      r.words.add(stop.name());
      r.goal("Give destination");
      if (q.contains("i want go")) {
        r.tips.add(t.text() + " → I'd like to go to " + stop.name() + ".");
      } else if (q.contains("take me to") || q.contains("like to go to")) {
        r.examples.add(t.text());
      }
      r.say(
          "CONFIRM_DESTINATION",
          "Do you mean " + stop.name() + "?",
          "Bạn muốn đến " + stop.name() + " phải không?");
      return;
    }
    if (!r.pending.isEmpty()
        && q.matches(
            "(yes|yeah|yep|sure|correct|right|that's right|please do|ok|okay)(,? please|,? that's right)?[.! ]*")) {
      require(map.valid(r.pending));
      r.target = r.pending;
      r.pending = "";
      if (driving) {
        r.goal("Change destination");
      } else {
        r.start = System.currentTimeMillis();
      }
      r.phase = "DRIVING";
      r.say(
          driving ? "CHANGE_DESTINATION" : "START_TRIP",
          driving ? "Sure, changing course." : "Great! Please fasten your seat belt.",
          "Được rồi, hãy thắt dây an toàn.");
      return;
    }
    if (matches.size() > 1
        || q.matches(".*(take me|go to|drop me|hospital|airport|instead|mall|station|^no\\b).*")) {
      r.pending = "";
      r.say(
          "CLARIFY",
          "Which stop? Home, coffee shop, supermarket, diner, school or library?",
          "Chọn nhà, quán cà phê, siêu thị, nhà hàng, trường hoặc thư viện.");
      return;
    }
    ai.chat(r, t);
  }
}
