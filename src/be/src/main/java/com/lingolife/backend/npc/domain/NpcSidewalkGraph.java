package com.lingolife.backend.npc.domain;

import java.util.List;

public record NpcSidewalkGraph(String sceneCode, List<Node> nodes) {
  public NpcSidewalkGraph {
    nodes = List.copyOf(nodes);
  }

  public record Node(String code, double x, double y, double z, List<Integer> links) {
    public Node {
      links = List.copyOf(links);
    }
  }
}
