package com.lingolife.backend.interior.domain;

import java.util.List;
import java.util.Map;

public record InteriorSeedCatalog(List<Definition> definitions, List<Scene> scenes) {
  public record Definition(String code, String name, String renderer, Double halfX, Double halfZ) {}

  public record Scene(
      String code, double floorHeight, List<Zone> zones, List<Instance> instances) {}

  public record Zone(String code, String name, String type, List<Double> bounds) {}

  public record Instance(
      String code,
      String definition,
      String zone,
      List<Double> position,
      List<Double> rotation,
      List<Double> scale,
      String category,
      String parent,
      Map<String, Object> properties) {}
}
