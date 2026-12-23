package com.lingolife.backend.ride.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.File;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class Registry {
  record Stop(String id, String name, List<String> aliases, double x, double z) {}

  final List<Stop> stops = new ArrayList<>();

  record Counter(String name, String item, int price) {}

  final Map<String, Counter> counters = new java.util.HashMap<>();

  Registry(ObjectMapper json, @Value("${taxi.map}") String file) throws IOException {
    var names =
        Map.of(
            "home",
            "Maple House|home|house|residential area",
            "market",
            "GS25|Maple Market|gs25|market|supermarket|grocery store|convenience store",
            "diner",
            "Sunny Diner|diner|restaurant",
            "cafe",
            "Starbucks Coffee|starbucks|café|cafe|coffee shop|coffee",
            "library",
            "FPT University Library|fpt library|fpt university library|public library|library",
            "school",
            "IIG Vietnam|English School|iig|iig vietnam|school|testing center");
    File mapFile = new File(file);
    if (!mapFile.exists() && file.startsWith("../")) {
      File fromRepoRoot = new File("src/" + file.substring(3));
      if (fromRepoRoot.exists()) {
        mapFile = fromRepoRoot;
      }
    }
    var catalog = new File(mapFile.getParentFile().getParentFile(), "city/index.json");
    for (var site : json.readTree(catalog).path("sites")) {
      String id = site.path("id").asText(), name = site.path("name").asText();
      var point = site.path("curb");
      var aliases = new ArrayList<>(List.of(name));
      if (id.equals("international-airport")) {
        aliases.add("airport");
      }
      if (id.equals("bus-terminal")) {
        aliases.add("bus station");
        aliases.add("bus stop");
      }
      if (id.equals("union-bank")) {
        aliases.add("bank");
      }
      if (id.equals("central-park")) {
        aliases.add("park");
      }
      if (id.equals("pharmacy")) {
        aliases.add("pharmacy");
        aliases.add("long chau");
        aliases.add("long chau pharmacy");
        aliases.add("fpt long chau");
      }
      if (id.equals("taxi-stand")) {
        aliases.add("taxi stand");
        aliases.add("taxi station");
        aliases.add("xanh sm");
        aliases.add("xanh sm taxi station");
      }
      stops.add(new Stop(id, name, aliases, point.get(0).asDouble(), point.get(1).asDouble()));
      counters.put(id, new Counter(name, site.path("item").asText(), site.path("price").asInt()));
    }
    for (var marker : json.readTree(mapFile).path("markers")) {
      if (!marker.path("objectId").asText().startsWith("ENTRANCE_")) {
        continue;
      }
      String id = marker.path("locationId").asText();
      var aliases = List.of(names.getOrDefault(id, id.replace('_', ' ')).split("[|]"));
      var p = marker.path("position");
      stops.add(
          new Stop(id, aliases.getFirst(), aliases, p.get(0).asDouble(), p.get(2).asDouble()));
    }
  }

  boolean valid(String id) {
    return stops.stream().anyMatch(s -> s.id().equals(id));
  }

  List<Stop> find(String text) {
    return stops.stream()
        .filter(
            s ->
                s.aliases().stream()
                    .anyMatch(
                        a ->
                            Pattern.compile(
                                    "\\b" + Pattern.quote(a.toLowerCase(Locale.ROOT)) + "\\b")
                                .matcher(text)
                                .find()))
        .toList();
  }
}
