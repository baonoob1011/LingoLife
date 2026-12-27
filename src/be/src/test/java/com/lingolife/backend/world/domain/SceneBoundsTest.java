package com.lingolife.backend.world.domain;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class SceneBoundsTest {
  private final SceneBounds bounds = new SceneBounds(-1, -2, -3, 1, 2, 3);

  @Test
  void includesBoundariesAndRejectsOutsideOrNonFinitePoints() {
    assertTrue(bounds.contains(-1, -2, -3));
    assertTrue(bounds.contains(1, 2, 3));
    assertFalse(bounds.contains(1.01, 0, 0));
    assertFalse(bounds.contains(Double.NaN, 0, 0));
    assertFalse(bounds.contains(0, Double.POSITIVE_INFINITY, 0));
  }
}
