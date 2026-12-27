package com.lingolife.backend.multiplayer;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.lingolife.backend.multiplayer.domain.PlayerRuntimeState;
import com.lingolife.backend.multiplayer.domain.SpatialCellKey;
import com.lingolife.backend.multiplayer.spatial.AreaOfInterestManager;
import com.lingolife.backend.multiplayer.spatial.SpatialHashGrid;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;

class SpatialHashGridAndAoiTest {

  @Test
  void spatialHashGridHandlesNegativeCoordinatesCellChangesAndCleanup() {
    SpatialHashGrid grid = new SpatialHashGrid(32.0);
    SpatialCellKey negCell = grid.upsert(1L, 10L, -0.5, -33.0);
    assertEquals(new SpatialCellKey(10L, -1, -2), negCell);
    assertEquals(1, grid.getCellCount());

    // Same cell move does not create extra cells
    SpatialCellKey sameCell = grid.upsert(1L, 10L, -10.0, -40.0);
    assertEquals(negCell, sameCell);
    assertEquals(1, grid.getCellCount());

    // Move to new cell removes empty previous cell
    SpatialCellKey movedCell = grid.upsert(1L, 10L, 35.0, 5.0);
    assertEquals(new SpatialCellKey(10L, 1, 0), movedCell);
    assertEquals(1, grid.getCellCount());

    grid.remove(1L);
    assertEquals(0, grid.getCellCount());
    assertEquals(0, grid.getTrackedPlayerCount());
  }

  @Test
  void spatialHashGridQueriesAcrossMultipleCellsAndEnforcesSceneAndVerticalIsolation() {
    SpatialHashGrid grid = new SpatialHashGrid(32.0);
    Map<Long, PlayerRuntimeState> states = new HashMap<>();

    PlayerRuntimeState viewer = state(1L, 10L, 0.0, 0.0, 0.0);
    PlayerRuntimeState nearSameScene = state(2L, 10L, 58.0, 0.0, 0.0);
    PlayerRuntimeState farSameScene = state(3L, 10L, 65.0, 0.0, 0.0);
    PlayerRuntimeState otherScene = state(4L, 20L, 1.0, 0.0, 1.0);
    PlayerRuntimeState upperFloor = state(5L, 10L, 2.0, 20.0, 2.0);

    for (PlayerRuntimeState s :
        new PlayerRuntimeState[] {viewer, nearSameScene, farSameScene, otherScene, upperFloor}) {
      states.put(s.getPlayerId(), s);
      grid.upsert(s.getPlayerId(), s.getSceneId(), s.getPositionX(), s.getPositionZ());
    }

    Set<Long> nearby = grid.queryNearby(10L, 0.0, 0.0, 0.0, 60.0, 12.0, 1L, states::get);

    assertEquals(Set.of(2L), nearby);
  }

  @Test
  void aoiEnforcesEnterExitHysteresisAndDisconnectCleanup() {
    SpatialHashGrid grid = new SpatialHashGrid(32.0);
    AreaOfInterestManager aoi = new AreaOfInterestManager(60.0, 75.0, 12.0);
    Map<Long, PlayerRuntimeState> states = new HashMap<>();

    PlayerRuntimeState p1 = state(1L, 10L, 0.0, 0.0, 0.0);
    PlayerRuntimeState p2 = state(2L, 10L, 55.0, 0.0, 0.0);
    states.put(1L, p1);
    states.put(2L, p2);
    grid.upsert(1L, 10L, p1.getPositionX(), p1.getPositionZ());
    grid.upsert(2L, 10L, p2.getPositionX(), p2.getPositionZ());

    // Enters within 60m
    var first = aoi.recalculate(p1, grid, states::get);
    assertTrue(first.entered().contains(2L));
    assertTrue(first.visible().contains(2L));

    // Moves to 68m (between 60m enter and 75m exit): hysteresis keeps visible
    p2.applySimulationStep(68.0, 0.0, 0.0, 0, 0, 0, 0, true, p2.getMovementState(), 1);
    grid.upsert(2L, 10L, p2.getPositionX(), p2.getPositionZ());
    var hysteresis = aoi.recalculate(p1, grid, states::get);
    assertTrue(hysteresis.entered().isEmpty());
    assertTrue(hysteresis.exited().isEmpty());
    assertTrue(hysteresis.visible().contains(2L));

    // Moves to 78m (beyond 75m exit): despawns
    p2.applySimulationStep(78.0, 0.0, 0.0, 0, 0, 0, 0, true, p2.getMovementState(), 2);
    grid.upsert(2L, 10L, p2.getPositionX(), p2.getPositionZ());
    var exited = aoi.recalculate(p1, grid, states::get);
    assertTrue(exited.exited().contains(2L));
    assertFalse(exited.visible().contains(2L));

    // Returns to 50m -> re-enters, then disconnects
    p2.applySimulationStep(50.0, 0.0, 0.0, 0, 0, 0, 0, true, p2.getMovementState(), 3);
    grid.upsert(2L, 10L, p2.getPositionX(), p2.getPositionZ());
    assertTrue(aoi.recalculate(p1, grid, states::get).entered().contains(2L));

    Set<Long> notified = aoi.removeTargetFromAllViewers(2L);
    assertEquals(Set.of(1L), notified);
    assertFalse(aoi.getVisiblePlayers(1L).contains(2L));
  }

  private static PlayerRuntimeState state(Long id, Long sceneId, double x, double y, double z) {
    return new PlayerRuntimeState(
        id,
        id,
        "Player" + id,
        "EXPLORER_CLASSIC",
        "/assets/3d/resident.glb",
        1L,
        sceneId,
        "scene-" + sceneId,
        x,
        y,
        z,
        0.0,
        32,
        System.currentTimeMillis());
  }
}
