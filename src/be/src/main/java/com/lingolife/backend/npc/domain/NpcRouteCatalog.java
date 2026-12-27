package com.lingolife.backend.npc.domain;

import java.util.List;

public record NpcRouteCatalog(String sceneCode, List<Route> routes) {
  public NpcRouteCatalog {
    routes = List.copyOf(routes);
  }

  public record Route(String npcCode, String routineCode, List<String> waypointCodes) {
    public Route {
      waypointCodes = List.copyOf(waypointCodes);
    }
  }
}
