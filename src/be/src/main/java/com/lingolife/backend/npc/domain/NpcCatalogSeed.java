package com.lingolife.backend.npc.domain;

import java.util.List;

public record NpcCatalogSeed(String coordinateSystem, List<RoleSeed> roles, List<NpcSeed> npcs) {

  public NpcCatalogSeed {
    roles = List.copyOf(roles);
    npcs = List.copyOf(npcs);
  }

  public record RoleSeed(
      String roleCode, String roleName, String description, String systemPrompt) {}

  public record NpcSeed(
      String npcCode,
      String sceneCode,
      String buildingCode,
      String name,
      String npcType,
      String roleCode,
      String modelKey,
      double interactionRadius,
      double posX,
      double posY,
      double posZ,
      double rotX,
      double rotY,
      double rotZ,
      Boolean active) {}
}
