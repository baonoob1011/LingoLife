package com.lingolife.backend.npc.service.impl;

import com.lingolife.backend.npc.config.NpcMovementProperties;
import com.lingolife.backend.npc.domain.NpcMotion;
import com.lingolife.backend.npc.domain.NpcSidewalkGraph;
import com.lingolife.backend.npc.entity.Npc;
import com.lingolife.backend.npc.entity.NpcWaypoint;
import com.lingolife.backend.npc.enums.NpcType;
import com.lingolife.backend.npc.repository.NpcRepository;
import com.lingolife.backend.npc.repository.NpcRoutineRepository;
import com.lingolife.backend.npc.repository.NpcRoutineStepRepository;
import com.lingolife.backend.npc.repository.NpcWaypointRepository;
import com.lingolife.backend.npc.service.NpcSimulationService;
import com.lingolife.backend.world.entity.Scene;
import com.lingolife.backend.world.enums.WorldStatus;
import com.lingolife.backend.world.repository.SceneRepository;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

@Service
@RequiredArgsConstructor
public class NpcSimulationServiceImpl implements NpcSimulationService {
  private static final String SIDEWALK_PATH = "db/npc-sidewalk-graph.json";

  private static final double ARRIVAL_EPSILON_METERS = 0.02;

  private final JsonMapper objectMapper;

  private final NpcMovementProperties properties;

  private final SceneRepository sceneRepository;

  private final NpcRepository npcRepository;

  private final NpcRoutineRepository routineRepository;

  private final NpcRoutineStepRepository routineStepRepository;

  private final NpcWaypointRepository waypointRepository;

  private Map<Long, MotionState> states = Map.of();

  @Override
  @Transactional(readOnly = true)
  public synchronized void initialize() {
    NpcSidewalkGraph graph = readGraph();
    Scene scene =
        sceneRepository
            .findByCodeWithWorld(graph.sceneCode())
            .orElseThrow(() -> new IllegalStateException("NPC sidewalk scene does not exist"));
    Map<String, WaypointPosition> waypoints = new HashMap<>();
    for (NpcWaypoint waypoint :
        waypointRepository.findBySceneIdAndActiveTrueOrderByWaypointCode(scene.getId())) {
      waypoints.put(
          waypoint.getWaypointCode(),
          new WaypointPosition(waypoint.getPositionX(), waypoint.getPositionZ()));
    }
    if (graph.nodes().stream().anyMatch(node -> !waypoints.containsKey(node.code()))) {
      throw new IllegalStateException("NPC sidewalk waypoint catalog is incomplete");
    }
    Map<String, Integer> nodeIndexes = new HashMap<>();
    for (int index = 0; index < graph.nodes().size(); index++) {
      nodeIndexes.put(graph.nodes().get(index).code(), index);
    }
    Map<Long, MotionState> loaded = new HashMap<>();
    for (Npc npc :
        npcRepository.findActiveForScene(
            scene.getWorld().getId(), scene.getId(), WorldStatus.ACTIVE)) {
      if (npc.getNpcType() != NpcType.PEDESTRIAN) {
        continue;
      }
      double x = npc.getSpawnPoint().getPosX();
      double y = npc.getSpawnPoint().getPosY();
      double z = npc.getSpawnPoint().getPosZ();
      int start = nearestNode(graph, waypoints, x, z);
      String routineCode = npc.getNpcCode() + "_PATROL";
      var routine =
          routineRepository
              .findByRoleIdAndRoutineCode(npc.getRole().getId(), routineCode)
              .orElseThrow(() -> new IllegalStateException("Missing NPC routine: " + routineCode));
      List<Integer> route = new ArrayList<>();
      route.add(start);
      for (var step : routineStepRepository.findByRoutineIdOrderBySequenceNumber(routine.getId())) {
        Integer destination = nodeIndexes.get(step.getWaypointTag());
        if (destination == null) {
          throw new IllegalStateException("NPC routine references an unknown waypoint");
        }
        List<Integer> segment = shortestPath(graph, route.getLast(), destination);
        route.addAll(segment.subList(1, segment.size()));
      }
      loaded.put(
          npc.getId(),
          new MotionState(
              npc.getId(),
              scene.getId(),
              x,
              y,
              z,
              npc.getSpawnPoint().getRotY(),
              graph,
              waypoints,
              route));
    }
    states = loaded;
  }

  @Override
  public synchronized void advance(double dtSeconds, long serverTick) {
    for (MotionState state : states.values()) {
      state.advance(dtSeconds, serverTick, properties.walkSpeedMps());
    }
  }

  @Override
  public synchronized List<NpcMotion> snapshotForScene(Long sceneId) {
    return states.values().stream()
        .filter(state -> state.sceneId.equals(sceneId))
        .sorted(Comparator.comparing(state -> state.id))
        .map(MotionState::snapshot)
        .toList();
  }

  private NpcSidewalkGraph readGraph() {
    try (InputStream input = new ClassPathResource(SIDEWALK_PATH).getInputStream()) {
      return objectMapper.readValue(input, NpcSidewalkGraph.class);
    } catch (IOException | JacksonException error) {
      throw new IllegalStateException("Cannot read NPC sidewalk graph", error);
    }
  }

  private int nearestNode(
      NpcSidewalkGraph graph, Map<String, WaypointPosition> waypoints, double x, double z) {
    int nearest = 0;
    double best = Double.POSITIVE_INFINITY;
    for (int index = 0; index < graph.nodes().size(); index++) {
      WaypointPosition waypoint = waypoints.get(graph.nodes().get(index).code());
      double distanceSquared = Math.pow(waypoint.x() - x, 2) + Math.pow(waypoint.z() - z, 2);
      if (distanceSquared < best) {
        best = distanceSquared;
        nearest = index;
      }
    }
    return nearest;
  }

  private List<Integer> shortestPath(NpcSidewalkGraph graph, int start, int destination) {
    int size = graph.nodes().size();
    int[] previous = new int[size];
    Arrays.fill(previous, -1);
    ArrayDeque<Integer> queue = new ArrayDeque<>();
    queue.add(start);
    previous[start] = start;
    while (!queue.isEmpty() && previous[destination] == -1) {
      int current = queue.removeFirst();
      for (int neighbor : graph.nodes().get(current).links()) {
        if (neighbor < 0 || neighbor >= size || previous[neighbor] != -1) {
          continue;
        }
        previous[neighbor] = current;
        queue.addLast(neighbor);
      }
    }
    if (previous[destination] == -1) {
      return List.of(start);
    }
    List<Integer> reversed = new ArrayList<>();
    for (int node = destination; node != start; node = previous[node]) {
      reversed.add(node);
    }
    reversed.add(start);
    return reversed.reversed();
  }

  private record WaypointPosition(double x, double z) {}

  private static final class MotionState {
    private final Long id;

    private final Long sceneId;

    private final NpcSidewalkGraph graph;

    private final Map<String, WaypointPosition> waypoints;

    private final List<Integer> route;

    private double x;

    private final double y;

    private double z;

    private double rotY;

    private int routeIndex;

    private int direction = 1;

    private long serverTick;

    private long revision;

    private String movementState = "IDLE";

    private MotionState(
        Long id,
        Long sceneId,
        double x,
        double y,
        double z,
        double rotY,
        NpcSidewalkGraph graph,
        Map<String, WaypointPosition> waypoints,
        List<Integer> route) {
      this.id = id;
      this.sceneId = sceneId;
      this.x = x;
      this.y = y;
      this.z = z;
      this.rotY = rotY;
      this.graph = graph;
      this.waypoints = waypoints;
      this.route = route;
    }

    private void advance(double dtSeconds, long tick, double walkSpeedMps) {
      serverTick = tick;
      if (route.size() < 2) {
        return;
      }
      WaypointPosition target = waypoints.get(graph.nodes().get(route.get(routeIndex)).code());
      double dx = target.x() - x;
      double dz = target.z() - z;
      double distance = Math.hypot(dx, dz);
      if (distance <= ARRIVAL_EPSILON_METERS) {
        if (routeIndex + direction >= route.size() || routeIndex + direction < 0) {
          direction = -direction;
        }
        routeIndex += direction;
        movementState = "WALKING";
        return;
      }
      double step = Math.min(distance, walkSpeedMps * dtSeconds);
      x += dx / distance * step;
      z += dz / distance * step;
      rotY = Math.atan2(dx, dz);
      movementState = "WALKING";
      revision++;
    }

    private NpcMotion snapshot() {
      return new NpcMotion(id, sceneId, x, y, z, rotY, movementState, serverTick, revision);
    }
  }
}
