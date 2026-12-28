package com.lingolife.backend.multiplayer.spatial;

import com.lingolife.backend.multiplayer.domain.PlayerRuntimeState;
import com.lingolife.backend.multiplayer.domain.SpatialCellKey;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;

/**
 * Scene-aware Spatial Hash Grid for efficient nearby-player queries without O(N^2) scans.
 *
 * <p>Owned by the single authoritative simulation thread.
 */
public class SpatialHashGrid {

  private final double cellSize;

  private final Map<Long, SpatialCellKey> playerCells = new HashMap<>();

  private final Map<SpatialCellKey, Set<Long>> cells = new HashMap<>();

  public SpatialHashGrid(double cellSize) {
    if (!Double.isFinite(cellSize) || cellSize <= 0.0) {
      throw new IllegalArgumentException("cellSize must be positive and finite");
    }
    this.cellSize = cellSize;
  }

  public SpatialCellKey computeCell(long sceneId, double x, double z) {
    int cellX = (int) Math.floor(x / cellSize);
    int cellZ = (int) Math.floor(z / cellSize);
    return new SpatialCellKey(sceneId, cellX, cellZ);
  }

  public SpatialCellKey upsert(Long playerId, long sceneId, double x, double z) {
    SpatialCellKey nextCell = computeCell(sceneId, x, z);
    SpatialCellKey prevCell = playerCells.get(playerId);
    if (nextCell.equals(prevCell)) {
      return nextCell;
    }
    if (prevCell != null) {
      removeFromCell(prevCell, playerId);
    }
    cells.computeIfAbsent(nextCell, ignored -> new HashSet<>()).add(playerId);
    playerCells.put(playerId, nextCell);
    return nextCell;
  }

  public void remove(Long playerId) {
    SpatialCellKey prevCell = playerCells.remove(playerId);
    if (prevCell != null) {
      removeFromCell(prevCell, playerId);
    }
  }

  public Set<Long> queryNearby(
      long sceneId,
      double x,
      double y,
      double z,
      double radius,
      double verticalLimit,
      Long excludePlayerId,
      Function<Long, PlayerRuntimeState> stateLookup) {
    Set<Long> result = new HashSet<>();
    if (!Double.isFinite(radius) || radius < 0.0) {
      return result;
    }
    double radiusSq = radius * radius;
    int centerX = (int) Math.floor(x / cellSize);
    int centerZ = (int) Math.floor(z / cellSize);
    int cellRange = (int) Math.ceil(radius / cellSize);

    for (int dx = -cellRange; dx <= cellRange; dx++) {
      for (int dz = -cellRange; dz <= cellRange; dz++) {
        SpatialCellKey key = new SpatialCellKey(sceneId, centerX + dx, centerZ + dz);
        Set<Long> bucket = cells.get(key);
        if (bucket == null || bucket.isEmpty()) {
          continue;
        }
        for (Long candidateId : bucket) {
          if (candidateId.equals(excludePlayerId)) {
            continue;
          }
          PlayerRuntimeState candidate = stateLookup.apply(candidateId);
          if (candidate == null || !Long.valueOf(sceneId).equals(candidate.getSceneId())) {
            continue;
          }
          double distX = candidate.getPositionX() - x;
          double distZ = candidate.getPositionZ() - z;
          if (distX * distX + distZ * distZ > radiusSq) {
            continue;
          }
          if (verticalLimit > 0.0 && Math.abs(candidate.getPositionY() - y) > verticalLimit) {
            continue;
          }
          result.add(candidateId);
        }
      }
    }
    return result;
  }

  public int getCellCount() {
    return cells.size();
  }

  public int getTrackedPlayerCount() {
    return playerCells.size();
  }

  public SpatialCellKey getCellForPlayer(Long playerId) {
    return playerCells.get(playerId);
  }

  private void removeFromCell(SpatialCellKey cellKey, Long playerId) {
    Set<Long> bucket = cells.get(cellKey);
    if (bucket != null) {
      bucket.remove(playerId);
      if (bucket.isEmpty()) {
        cells.remove(cellKey);
      }
    }
  }
}
