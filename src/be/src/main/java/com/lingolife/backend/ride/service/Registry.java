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

  Registry(ObjectMapper json, @Value("${taxi.map}") String file) throws IOException {
    var names =
        Map.of(
            "home",
            "Maple House|home|house|residential area",
            "market",
            "Maple Market|market|supermarket|grocery store",
            "diner",
            "Sunny Diner|diner|restaurant",
            "cafe",
            "Juniper Coffee|café|cafe|coffee shop|coffee|juniper",
            "library",
            "Public Library|library",
            "school",
            "English School|school");
    File mapFile = new File(file);
    if (!mapFile.exists() && file.startsWith("../")) {
      File fromRepoRoot = new File("src/" + file.substring(3));
      if (fromRepoRoot.exists()) {
        mapFile = fromRepoRoot;
      }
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
