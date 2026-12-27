package com.lingolife.backend.world.domain;

import java.util.List;

public record BuildingCatalogSeed(
    String worldCode, List<ZoneSeed> zones, List<BuildingSeed> buildings) {

  public record ZoneSeed(
      String code,
      String name,
      String zoneType,
      int chunkX,
      int chunkZ,
      double centerX,
      double centerY,
      double centerZ,
      double width,
      double depth) {}

  public record BuildingSeed(
      String code,
      String displayName,
      String buildingTypeCode,
      String zoneCode,
      double posX,
      double posY,
      double posZ,
      double rotX,
      double rotY,
      double rotZ,
      double scaleX,
      double scaleY,
      double scaleZ,
      double width,
      double depth,
      Double height,
      int facingSide,
      double footprintRearZ,
      EntranceSeed entrance) {}

  public record EntranceSeed(
      String code,
      String name,
      double posX,
      double posY,
      double posZ,
      double facingYaw,
      double triggerRadius) {}
}
