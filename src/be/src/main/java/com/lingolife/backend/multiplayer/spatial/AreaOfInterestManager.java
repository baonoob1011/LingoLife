package com.lingolife.backend.multiplayer.spatial;

import com.lingolife.backend.multiplayer.domain.PlayerRuntimeState;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;

/**
 * Server-side Area of Interest (AOI) manager with enter/exit hysteresis to prevent boundary
 * spawn/despawn flickering.
 */
public class AreaOfInterestManager {

  private final double enterRadius;

  private final double exitRadius;

  private final double exitRadiusSq;

  private final double verticalLimit;

  private final Map<Long, Set<Long>> visiblePlayersBySession = new HashMap<>();

  public AreaOfInterestManager(double enterRadius, double exitRadius, double verticalLimit) {
    if (enterRadius <= 0.0 || exitRadius < enterRadius) {
      throw new IllegalArgumentException("AOI radii must satisfy 0 < enterRadius <= exitRadius");
    }
    this.enterRadius = enterRadius;
    this.exitRadius = exitRadius;
    this.exitRadiusSq = exitRadius * exitRadius;
    this.verticalLimit = verticalLimit;
  }

  public AoiUpdate recalculate(
      PlayerRuntimeState viewer,
      SpatialHashGrid grid,
      Function<Long, PlayerRuntimeState> stateLookup) {
    Set<Long> currentVisible =
        visiblePlayersBySession.computeIfAbsent(viewer.getPlayerId(), ignored -> new HashSet<>());

    Set<Long> enterCandidates =
        grid.queryNearby(
            viewer.getSceneId(),
            viewer.getPositionX(),
            viewer.getPositionY(),
            viewer.getPositionZ(),
            enterRadius,
            verticalLimit,
            viewer.getPlayerId(),
            stateLookup);

    Set<Long> entered = new HashSet<>();
    for (Long candidateId : enterCandidates) {
      if (currentVisible.add(candidateId)) {
        entered.add(candidateId);
      }
    }

    Set<Long> exited = new HashSet<>();
    var iterator = currentVisible.iterator();
    while (iterator.hasNext()) {
      Long trackedId = iterator.next();
      PlayerRuntimeState target = stateLookup.apply(trackedId);
      if (target == null || !viewer.getSceneId().equals(target.getSceneId())) {
        iterator.remove();
        exited.add(trackedId);
        continue;
      }
      double dx = target.getPositionX() - viewer.getPositionX();
      double dz = target.getPositionZ() - viewer.getPositionZ();
      double dy = Math.abs(target.getPositionY() - viewer.getPositionY());
      if (dx * dx + dz * dz > exitRadiusSq || (verticalLimit > 0.0 && dy > verticalLimit)) {
        iterator.remove();
        exited.add(trackedId);
      }
    }

    return new AoiUpdate(entered, exited, Set.copyOf(currentVisible), enterCandidates.size());
  }

  public Set<Long> getVisiblePlayers(Long playerId) {
    return Collections.unmodifiableSet(visiblePlayersBySession.getOrDefault(playerId, Set.of()));
  }

  public Set<Long> clearVisibilityForPlayer(Long playerId) {
    Set<Long> removed = visiblePlayersBySession.remove(playerId);
    return removed == null ? Set.of() : removed;
  }

  public Set<Long> removeTargetFromAllViewers(Long departedPlayerId) {
    Set<Long> affectedViewers = new HashSet<>();
    visiblePlayersBySession.remove(departedPlayerId);
    for (Map.Entry<Long, Set<Long>> entry : visiblePlayersBySession.entrySet()) {
      if (entry.getValue().remove(departedPlayerId)) {
        affectedViewers.add(entry.getKey());
      }
    }
    return affectedViewers;
  }

  public record AoiUpdate(
      Set<Long> entered, Set<Long> exited, Set<Long> visible, int candidateCount) {}
}
