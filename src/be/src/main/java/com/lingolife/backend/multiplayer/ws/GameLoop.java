package com.lingolife.backend.multiplayer.ws;

import com.lingolife.backend.interior.service.InteriorCollisionService;
import com.lingolife.backend.multiplayer.checkpoint.AsyncCheckpointPersistenceService;
import com.lingolife.backend.multiplayer.config.MultiplayerProperties;
import com.lingolife.backend.multiplayer.domain.PlayerInputCommand;
import com.lingolife.backend.multiplayer.domain.PlayerRuntimeState;
import com.lingolife.backend.multiplayer.domain.SpatialCellKey;
import com.lingolife.backend.multiplayer.simulation.MovementProcessor;
import com.lingolife.backend.multiplayer.simulation.MovementValidator;
import com.lingolife.backend.multiplayer.spatial.AreaOfInterestManager;
import com.lingolife.backend.multiplayer.spatial.AreaOfInterestManager.AoiUpdate;
import com.lingolife.backend.multiplayer.spatial.SpatialHashGrid;
import com.lingolife.backend.multiplayer.ws.WsTicketService.TicketPayload;
import com.lingolife.backend.npc.domain.NpcMotion;
import com.lingolife.backend.npc.service.NpcSimulationService;
import com.lingolife.backend.world.config.WorldBootstrapRunner;
import com.lingolife.backend.world.domain.VehicleMotion;
import com.lingolife.backend.world.dto.response.SceneResponse;
import com.lingolife.backend.world.dto.response.SpawnPointResponse;
import com.lingolife.backend.world.dto.response.WorldTimeResponse;
import com.lingolife.backend.world.entity.SceneTransition;
import com.lingolife.backend.world.enums.SceneType;
import com.lingolife.backend.world.repository.SceneTransitionRepository;
import com.lingolife.backend.world.service.WorldCatalogService;
import com.lingolife.backend.world.service.WorldTimeService;
import com.lingolife.backend.world.service.WorldVehicleSyncService;
import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;

/**
 * Single authoritative simulation loop owning all active {@link PlayerRuntimeState} mutations,
 * {@link SpatialHashGrid} membership, {@link AreaOfInterestManager} visibility, snapshot
 * broadcasting, and periodic checkpoint flushing.
 */
@Component
@RequiredArgsConstructor
public class GameLoop {

  private static final Logger LOG = LoggerFactory.getLogger(GameLoop.class);

  private static final int PROTOCOL_VERSION = 1;

  private static final double SPAWN_OFFSET_RADIUS = 1.1;

  private static final long VEHICLE_DB_FLUSH_INTERVAL_MS = 5_000L;

  private final MultiplayerProperties properties;

  private final PlayerSessionManager sessionManager;

  private final WorldCatalogService worldCatalogService;

  private final WorldTimeService worldTimeService;

  private final WorldVehicleSyncService worldVehicleSyncService;

  private final SceneTransitionRepository sceneTransitionRepository;

  private final AsyncCheckpointPersistenceService checkpointPersistence;

  private final NpcSimulationService npcSimulationService;

  private final InteriorCollisionService interiorCollisions;

  private final Map<Long, PlayerRuntimeState> players = new ConcurrentHashMap<>();

  private final ConcurrentLinkedQueue<Runnable> controlQueue = new ConcurrentLinkedQueue<>();

  private final AtomicBoolean tickInProgress = new AtomicBoolean(false);

  private final AtomicLong serverTick = new AtomicLong(0L);

  private SpatialHashGrid spatialGrid;

  private AreaOfInterestManager aoiManager;

  private MovementProcessor movementProcessor;

  private ScheduledExecutorService scheduler;

  private volatile double lastTickDurationMs;

  private volatile int lastAoiCandidateCount;

  private long lastSnapshotNanos;

  private long lastVehicleFlushMs;

  private long snapshotIntervalNanos;

  private double fixedDtSeconds;

  @PostConstruct
  void startLoop() {
    this.spatialGrid = new SpatialHashGrid(properties.cellSizeMeters());
    this.aoiManager =
        new AreaOfInterestManager(
            properties.aoiEnterRadiusMeters(),
            properties.aoiExitRadiusMeters(),
            properties.aoiVerticalLimitMeters());
    this.movementProcessor = new MovementProcessor(new MovementValidator(), properties);
    int tps = Math.max(5, properties.simulationTps());
    int snapHz = Math.max(2, Math.min(tps, properties.snapshotHz()));
    this.fixedDtSeconds = 1.0 / tps;
    this.snapshotIntervalNanos = TimeUnit.SECONDS.toNanos(1) / snapHz;
    this.lastSnapshotNanos = System.nanoTime();
    this.scheduler =
        Executors.newSingleThreadScheduledExecutor(
            r -> {
              Thread t = new Thread(r, "multiplayer-gameloop");
              t.setDaemon(true);
              return t;
            });
    long periodMs = Math.max(10L, 1000L / tps);
    this.scheduler.scheduleAtFixedRate(
        this::runTickSafe, periodMs, periodMs, TimeUnit.MILLISECONDS);
  }

  public void enqueueJoin(TicketPayload ticket) {
    controlQueue.add(() -> handleJoin(ticket));
  }

  public void enqueueInput(Long playerId, PlayerInputCommand command) {
    PlayerRuntimeState state = players.get(playerId);
    if (state != null) {
      state.touchActivity(System.currentTimeMillis());
      state.enqueueInput(command);
    }
  }

  public void enqueueSceneTransition(Long playerId, String targetSceneCode) {
    controlQueue.add(() -> handleSceneTransition(playerId, targetSceneCode));
  }

  public void enqueueWorldTimeSet(Long playerId, double phase) {
    controlQueue.add(() -> handleWorldTimeSet(playerId, phase));
  }

  public void enqueueVehicleState(Long playerId, List<VehicleMotion> vehicles) {
    controlQueue.add(
        () -> {
          Long authority = resolveTrafficAuthorityPlayerId();
          if (authority != null && !authority.equals(playerId)) {
            return;
          }
          worldVehicleSyncService.updateStates(WorldBootstrapRunner.DEFAULT_WORLD_CODE, vehicles);
        });
  }

  public void enqueueLeave(Long playerId, boolean saveCheckpoint) {
    controlQueue.add(() -> handleLeave(playerId, saveCheckpoint));
  }

  public void handlePing(Long playerId, long clientTimeMs) {
    PlayerRuntimeState state = players.get(playerId);
    if (state != null) {
      state.touchActivity(System.currentTimeMillis());
    }
    Map<String, Object> pong = new LinkedHashMap<>();
    pong.put("v", PROTOCOL_VERSION);
    pong.put("type", "PONG");
    pong.put("clientTime", clientTimeMs);
    pong.put("serverTime", System.currentTimeMillis());
    pong.put("serverTick", serverTick.get());
    pong.put("metrics", buildMetrics());
    sessionManager.sendJson(playerId, pong);
  }

  public Map<String, Object> buildMetrics() {
    Map<String, Object> metrics = new LinkedHashMap<>();
    metrics.put("tickDurationMs", Math.round(lastTickDurationMs * 100.0) / 100.0);
    metrics.put("onlinePlayers", players.size());
    metrics.put("spatialCells", spatialGrid == null ? 0 : spatialGrid.getCellCount());
    metrics.put("aoiCandidates", lastAoiCandidateCount);
    metrics.put("checkpointWrites", checkpointPersistence.getTotalWrites());
    return metrics;
  }

  public int getOnlinePlayerCount() {
    return players.size();
  }

  public Optional<Long> findWorldIdForUser(Long userId) {
    return players.values().stream()
        .filter(player -> player.getUserId().equals(userId))
        .map(PlayerRuntimeState::getWorldId)
        .findFirst();
  }

  public void runSingleTickForTest() {
    while (!tickInProgress.compareAndSet(false, true)) {
      Thread.yield();
    }
    try {
      runTick();
    } finally {
      tickInProgress.set(false);
    }
  }

  private void runTickSafe() {
    if (!tickInProgress.compareAndSet(false, true)) {
      return;
    }
    try {
      runTick();
    } catch (RuntimeException ex) {
      LOG.error("Error in multiplayer game loop tick", ex);
    } finally {
      tickInProgress.set(false);
    }
  }

  private void runTick() {
    long startNanos = System.nanoTime();
    long nowMs = System.currentTimeMillis();
    long tick = serverTick.incrementAndGet();

    Runnable cmd;
    while ((cmd = controlQueue.poll()) != null) {
      cmd.run();
    }
    npcSimulationService.advance(fixedDtSeconds, tick);

    List<Long> timedOut = new ArrayList<>();
    Map<Long, SceneResponse> sceneCache = new HashMap<>();

    for (PlayerRuntimeState state : players.values()) {
      if (nowMs - state.getLastActivityTimeMs() > properties.heartbeatTimeoutMs()) {
        timedOut.add(state.getPlayerId());
        continue;
      }
      SceneResponse scene =
          sceneCache.computeIfAbsent(
              state.getSceneId(), id -> worldCatalogService.findActiveSceneById(id).orElse(null));
      boolean stepped =
          movementProcessor.step(
              state,
              scene,
              fixedDtSeconds,
              scene != null && scene.sceneType() != SceneType.OUTDOOR
                  ? interiorCollisions.forScene(state.getSceneId())
                  : List.of());
      if (stepped) {
        SpatialCellKey nextCell =
            spatialGrid.upsert(
                state.getPlayerId(),
                state.getSceneId(),
                state.getPositionX(),
                state.getPositionZ());
        state.updateSpatialCell(nextCell);
      }

      if (state.isDirty()
          && nowMs - state.getLastCheckpointSavedMs() >= properties.checkpointFlushIntervalMs()) {
        if (checkpointPersistence.enqueueSave(state)) {
          state.markCheckpointPersisted(nowMs);
        }
      }
    }

    for (Long playerId : timedOut) {
      LOG.info("Player {} timed out due to heartbeat inactivity", playerId);
      handleLeave(playerId, true);
      sessionManager.closePlayerSession(playerId, CloseStatus.SESSION_NOT_RELIABLE);
    }

    boolean due = startNanos - lastSnapshotNanos >= snapshotIntervalNanos;
    if (due) {
      lastSnapshotNanos = startNanos;
      publishAoiAndSnapshots(tick, nowMs);
    }

    if (nowMs - lastVehicleFlushMs >= VEHICLE_DB_FLUSH_INTERVAL_MS) {
      lastVehicleFlushMs = nowMs;
      worldVehicleSyncService.flushDirtyToDb();
    }

    lastTickDurationMs = (System.nanoTime() - startNanos) / 1_000_000.0;
  }

  private void handleJoin(TicketPayload ticket) {
    Long playerId = ticket.playerId();
    if (players.containsKey(playerId)) {
      handleLeave(playerId, true);
    }

    double[] spawnCoords =
        computeSafeSpawnOffset(ticket.sceneId(), ticket.spawnX(), ticket.spawnY(), ticket.spawnZ());

    long nowMs = System.currentTimeMillis();
    PlayerRuntimeState state =
        new PlayerRuntimeState(
            playerId,
            ticket.userId(),
            ticket.characterName(),
            ticket.avatarCode(),
            ticket.avatarModelUrl(),
            ticket.worldId(),
            ticket.sceneId(),
            ticket.sceneCode(),
            spawnCoords[0],
            spawnCoords[1],
            spawnCoords[2],
            ticket.rotationY(),
            properties.maxInputQueueSize(),
            nowMs);

    players.put(playerId, state);
    SpatialCellKey cell =
        spatialGrid.upsert(
            playerId, state.getSceneId(), state.getPositionX(), state.getPositionZ());
    state.updateSpatialCell(cell);

    AoiUpdate aoi = aoiManager.recalculate(state, spatialGrid, players::get);
    List<Map<String, Object>> nearbyInitial = new ArrayList<>();
    for (Long otherId : aoi.visible()) {
      PlayerRuntimeState other = players.get(otherId);
      if (other != null) {
        nearbyInitial.add(toPublicPlayerDto(other));
      }
    }

    Map<String, Object> joinedMsg = new LinkedHashMap<>();
    joinedMsg.put("v", PROTOCOL_VERSION);
    joinedMsg.put("type", "WORLD_JOINED");
    joinedMsg.put("serverTick", serverTick.get());
    joinedMsg.put("serverTime", nowMs);
    joinedMsg.put("self", toSelfPlayerDto(state));
    joinedMsg.put("players", nearbyInitial);
    joinedMsg.put("worldTime", toWorldTimeDto(worldTimeService.getWorldTime(state.getWorldId())));
    sessionManager.sendJson(playerId, joinedMsg);
    sendNpcSnapshot(playerId, state.getSceneId(), serverTick.get(), nowMs);
    sendVehicleSnapshot(playerId, state.getSceneCode(), serverTick.get(), nowMs);

    for (Long otherId : aoi.visible()) {
      PlayerRuntimeState other = players.get(otherId);
      if (other != null) {
        AoiUpdate otherAoi = aoiManager.recalculate(other, spatialGrid, players::get);
        if (otherAoi.entered().contains(playerId)) {
          sendSpawn(otherId, state);
        }
      }
    }
  }

  private void handleWorldTimeSet(Long playerId, double phase) {
    PlayerRuntimeState state = players.get(playerId);
    if (state == null || !Double.isFinite(phase)) {
      return;
    }
    WorldTimeResponse updated = worldTimeService.setWorldPhase(state.getWorldId(), phase);
    Map<String, Object> syncMsg = new LinkedHashMap<>();
    syncMsg.put("v", PROTOCOL_VERSION);
    syncMsg.put("type", "WORLD_TIME_SYNC");
    syncMsg.put("serverTick", serverTick.get());
    syncMsg.put("serverTime", updated.serverTimeMs());
    syncMsg.put("worldTime", toWorldTimeDto(updated));
    for (PlayerRuntimeState target : players.values()) {
      if (state.getWorldId().equals(target.getWorldId())) {
        sessionManager.sendJson(target.getPlayerId(), syncMsg);
      }
    }
  }

  private Map<String, Object> toWorldTimeDto(WorldTimeResponse worldTime) {
    Map<String, Object> dto = new LinkedHashMap<>();
    dto.put("worldId", worldTime.worldId());
    dto.put("dayCycleEpochMs", worldTime.dayCycleEpochMs());
    dto.put("dayCycleDurationSeconds", worldTime.dayCycleDurationSeconds());
    dto.put("serverTimeMs", worldTime.serverTimeMs());
    return dto;
  }

  private void handleSceneTransition(Long playerId, String targetSceneCode) {
    PlayerRuntimeState state = players.get(playerId);
    if (state == null || targetSceneCode == null || targetSceneCode.isBlank()) {
      return;
    }

    Optional<SceneResponse> targetSceneOpt =
        worldCatalogService.findActiveSceneByCode(targetSceneCode.trim());
    if (targetSceneOpt.isEmpty()) {
      sendError(playerId, "SCENE_NOT_FOUND", "Target scene is not available");
      return;
    }
    SceneResponse targetScene = targetSceneOpt.get();
    if (targetScene.id().equals(state.getSceneId())) {
      return;
    }

    List<SceneTransition> validTransitions =
        sceneTransitionRepository.findActiveByFromSceneId(state.getSceneId());
    Optional<SceneTransition> matching =
        validTransitions.stream()
            .filter(t -> t.getToScene().getId().equals(targetScene.id()))
            .findFirst();
    if (matching.isEmpty()) {
      sendError(playerId, "INVALID_SCENE_TRANSITION", "Scene transition is not permitted");
      return;
    }

    double destX;
    double destY;
    double destZ;
    double destRotY;
    SceneTransition transition = matching.get();
    if (transition.getTargetSpawnPoint() != null) {
      destX = transition.getTargetSpawnPoint().getPosX();
      destY = transition.getTargetSpawnPoint().getPosY();
      destZ = transition.getTargetSpawnPoint().getPosZ();
      destRotY = transition.getTargetSpawnPoint().getRotY();
    } else {
      Optional<SpawnPointResponse> entry =
          worldCatalogService.findEntrySpawnForScene(targetScene.id());
      if (entry.isEmpty()) {
        sendError(playerId, "SPAWN_POINT_NOT_CONFIGURED", "No spawn point for target scene");
        return;
      }
      destX = entry.get().posX();
      destY = entry.get().posY();
      destZ = entry.get().posZ();
      destRotY = entry.get().rotY();
    }

    Set<Long> oldViewers = aoiManager.removeTargetFromAllViewers(playerId);
    for (Long viewerId : oldViewers) {
      sendDespawn(viewerId, playerId);
    }
    aoiManager.clearVisibilityForPlayer(playerId);

    double[] offset = computeSafeSpawnOffset(targetScene.id(), destX, destY, destZ);
    state.applySceneTransition(
        targetScene.worldId(),
        targetScene.id(),
        targetScene.code(),
        offset[0],
        offset[1],
        offset[2],
        destRotY);

    SpatialCellKey newCell =
        spatialGrid.upsert(
            playerId, state.getSceneId(), state.getPositionX(), state.getPositionZ());
    state.updateSpatialCell(newCell);

    if (checkpointPersistence.saveSyncBestEffort(state)) {
      state.markCheckpointPersisted(System.currentTimeMillis());
    }

    AoiUpdate newAoi = aoiManager.recalculate(state, spatialGrid, players::get);
    List<Map<String, Object>> newScenePlayers = new ArrayList<>();
    for (Long otherId : newAoi.visible()) {
      PlayerRuntimeState other = players.get(otherId);
      if (other != null) {
        newScenePlayers.add(toPublicPlayerDto(other));
      }
    }

    Map<String, Object> changedMsg = new LinkedHashMap<>();
    changedMsg.put("v", PROTOCOL_VERSION);
    changedMsg.put("type", "SCENE_CHANGED");
    changedMsg.put("serverTick", serverTick.get());
    changedMsg.put("serverTime", System.currentTimeMillis());
    changedMsg.put("self", toSelfPlayerDto(state));
    changedMsg.put("players", newScenePlayers);
    sessionManager.sendJson(playerId, changedMsg);
    sendNpcSnapshot(playerId, state.getSceneId(), serverTick.get(), System.currentTimeMillis());
    sendVehicleSnapshot(
        playerId, state.getSceneCode(), serverTick.get(), System.currentTimeMillis());

    for (Long otherId : newAoi.visible()) {
      PlayerRuntimeState other = players.get(otherId);
      if (other != null) {
        AoiUpdate otherAoi = aoiManager.recalculate(other, spatialGrid, players::get);
        if (otherAoi.entered().contains(playerId)) {
          sendSpawn(otherId, state);
        }
      }
    }
  }

  private void handleLeave(Long playerId, boolean saveCheckpoint) {
    PlayerRuntimeState removed = players.remove(playerId);
    if (removed == null) {
      return;
    }
    SceneResponse scene =
        worldCatalogService.findActiveSceneById(removed.getSceneId()).orElse(null);
    movementProcessor.step(
        removed,
        scene,
        fixedDtSeconds,
        scene != null && scene.sceneType() != SceneType.OUTDOOR
            ? interiorCollisions.forScene(removed.getSceneId())
            : List.of());
    if (saveCheckpoint && removed.isDirty()) {
      checkpointPersistence.saveSyncBestEffort(removed);
    }
    spatialGrid.remove(playerId);
    Set<Long> viewers = aoiManager.removeTargetFromAllViewers(playerId);
    for (Long viewerId : viewers) {
      sendDespawn(viewerId, playerId);
    }
    if (resolveTrafficAuthorityPlayerId() == null) {
      worldVehicleSyncService.flushDirtyToDb();
    }
  }

  private void publishAoiAndSnapshots(long tick, long nowMs) {
    int totalCandidates = 0;
    for (PlayerRuntimeState viewer : players.values()) {
      AoiUpdate update = aoiManager.recalculate(viewer, spatialGrid, players::get);
      totalCandidates += update.candidateCount();

      for (Long enteredId : update.entered()) {
        PlayerRuntimeState target = players.get(enteredId);
        if (target != null) {
          sendSpawn(viewer.getPlayerId(), target);
        }
      }
      for (Long exitedId : update.exited()) {
        sendDespawn(viewer.getPlayerId(), exitedId);
      }

      List<Map<String, Object>> visibleSnapshots = new ArrayList<>(update.visible().size());
      for (Long visibleId : update.visible()) {
        PlayerRuntimeState target = players.get(visibleId);
        if (target != null) {
          visibleSnapshots.add(toSnapshotPlayerDto(target));
        }
      }

      Map<String, Object> snapshotMsg = new LinkedHashMap<>();
      snapshotMsg.put("v", PROTOCOL_VERSION);
      snapshotMsg.put("type", "PLAYER_SNAPSHOT");
      snapshotMsg.put("serverTick", tick);
      snapshotMsg.put("serverTime", nowMs);
      snapshotMsg.put("self", toSelfPlayerDto(viewer));
      snapshotMsg.put("players", visibleSnapshots);
      sessionManager.sendJson(viewer.getPlayerId(), snapshotMsg);
      sendNpcSnapshot(viewer.getPlayerId(), viewer.getSceneId(), tick, nowMs);
      sendVehicleSnapshot(viewer.getPlayerId(), viewer.getSceneCode(), tick, nowMs);
    }
    lastAoiCandidateCount = totalCandidates;
  }

  private Long resolveTrafficAuthorityPlayerId() {
    Long authority = null;
    for (PlayerRuntimeState player : players.values()) {
      if (!WorldBootstrapRunner.DEFAULT_OUTDOOR_SCENE_CODE.equals(player.getSceneCode())) {
        continue;
      }
      if (authority == null || player.getPlayerId() < authority) {
        authority = player.getPlayerId();
      }
    }
    return authority;
  }

  private void sendVehicleSnapshot(Long playerId, String sceneCode, long tick, long nowMs) {
    if (!WorldBootstrapRunner.DEFAULT_OUTDOOR_SCENE_CODE.equals(sceneCode)) {
      return;
    }
    List<VehicleMotion> vehicles =
        worldVehicleSyncService.snapshot(WorldBootstrapRunner.DEFAULT_WORLD_CODE);
    if (vehicles.isEmpty()) {
      return;
    }
    Long authorityId = resolveTrafficAuthorityPlayerId();
    Map<String, Object> message = new LinkedHashMap<>();
    message.put("v", PROTOCOL_VERSION);
    message.put("type", "VEHICLE_SNAPSHOT");
    message.put("serverTick", tick);
    message.put("serverTime", nowMs);
    message.put("authority", playerId.equals(authorityId));
    message.put("vehicles", vehicles);
    sessionManager.sendJson(playerId, message);
  }

  private void sendNpcSnapshot(Long playerId, Long sceneId, long tick, long nowMs) {
    List<NpcMotion> npcs = npcSimulationService.snapshotForScene(sceneId);
    if (npcs.isEmpty()) {
      return;
    }
    Map<String, Object> message = new LinkedHashMap<>();
    message.put("v", PROTOCOL_VERSION);
    message.put("type", "NPC_SNAPSHOT");
    message.put("sceneId", sceneId);
    message.put("serverTick", tick);
    message.put("serverTime", nowMs);
    message.put("npcs", npcs);
    sessionManager.sendJson(playerId, message);
  }

  private double[] computeSafeSpawnOffset(Long sceneId, double baseX, double baseY, double baseZ) {
    int nearbyCount = 0;
    for (PlayerRuntimeState other : players.values()) {
      if (sceneId.equals(other.getSceneId())) {
        double dx = other.getPositionX() - baseX;
        double dz = other.getPositionZ() - baseZ;
        if (dx * dx + dz * dz < 1.0) {
          nearbyCount++;
        }
      }
    }
    if (nearbyCount == 0) {
      return new double[] {baseX, baseY, baseZ};
    }
    double angle = (nearbyCount * 2.399963229728653) % (Math.PI * 2.0);
    double ox = baseX + Math.cos(angle) * SPAWN_OFFSET_RADIUS;
    double oz = baseZ + Math.sin(angle) * SPAWN_OFFSET_RADIUS;
    Optional<SceneResponse> scene = worldCatalogService.findActiveSceneById(sceneId);
    if (scene.isPresent()) {
      ox = Math.max(scene.get().minX(), Math.min(scene.get().maxX(), ox));
      oz = Math.max(scene.get().minZ(), Math.min(scene.get().maxZ(), oz));
    }
    return new double[] {ox, baseY, oz};
  }

  private void sendSpawn(Long viewerId, PlayerRuntimeState target) {
    Map<String, Object> msg = new LinkedHashMap<>();
    msg.put("v", PROTOCOL_VERSION);
    msg.put("type", "PLAYER_SPAWN");
    msg.put("serverTick", serverTick.get());
    msg.put("player", toPublicPlayerDto(target));
    sessionManager.sendJson(viewerId, msg);
  }

  private void sendDespawn(Long viewerId, Long departedId) {
    Map<String, Object> msg = new LinkedHashMap<>();
    msg.put("v", PROTOCOL_VERSION);
    msg.put("type", "PLAYER_DESPAWN");
    msg.put("serverTick", serverTick.get());
    msg.put("playerId", departedId);
    sessionManager.sendJson(viewerId, msg);
  }

  private void sendError(Long playerId, String code, String message) {
    Map<String, Object> msg = new LinkedHashMap<>();
    msg.put("v", PROTOCOL_VERSION);
    msg.put("type", "ERROR");
    msg.put("code", code);
    msg.put("message", message);
    sessionManager.sendJson(playerId, msg);
  }

  private static Map<String, Object> toSelfPlayerDto(PlayerRuntimeState s) {
    Map<String, Object> dto = new LinkedHashMap<>();
    dto.put("playerId", s.getPlayerId());
    dto.put("sceneId", s.getSceneId());
    dto.put("sceneCode", s.getSceneCode());
    dto.put("x", round3(s.getPositionX()));
    dto.put("y", round3(s.getPositionY()));
    dto.put("z", round3(s.getPositionZ()));
    dto.put("vx", round3(s.getVelocityX()));
    dto.put("vy", round3(s.getVelocityY()));
    dto.put("vz", round3(s.getVelocityZ()));
    dto.put("rotY", round3(s.getRotationY()));
    dto.put("grounded", s.isGrounded());
    dto.put("anim", s.getAnimationState());
    dto.put("ackSeq", s.getLastProcessedInputSequence());
    return dto;
  }

  private static Map<String, Object> toPublicPlayerDto(PlayerRuntimeState s) {
    Map<String, Object> dto = new LinkedHashMap<>();
    dto.put("playerId", s.getPlayerId());
    dto.put("characterName", s.getCharacterName());
    dto.put("avatarCode", s.getAvatarCode());
    dto.put("avatarModelUrl", s.getAvatarModelUrl());
    dto.put("sceneId", s.getSceneId());
    dto.put("sceneCode", s.getSceneCode());
    dto.put("x", round3(s.getPositionX()));
    dto.put("y", round3(s.getPositionY()));
    dto.put("z", round3(s.getPositionZ()));
    dto.put("rotY", round3(s.getRotationY()));
    dto.put("anim", s.getAnimationState());
    return dto;
  }

  private static Map<String, Object> toSnapshotPlayerDto(PlayerRuntimeState s) {
    Map<String, Object> dto = new LinkedHashMap<>();
    dto.put("playerId", s.getPlayerId());
    dto.put("x", round3(s.getPositionX()));
    dto.put("y", round3(s.getPositionY()));
    dto.put("z", round3(s.getPositionZ()));
    dto.put("rotY", round3(s.getRotationY()));
    dto.put("anim", s.getAnimationState());
    return dto;
  }

  private static double round3(double v) {
    return Math.round(v * 1000.0) / 1000.0;
  }

  @PreDestroy
  public void shutdown() {
    if (scheduler != null) {
      scheduler.shutdownNow();
    }
    for (PlayerRuntimeState state : players.values()) {
      if (state.isDirty()) {
        checkpointPersistence.saveSyncBestEffort(state);
      }
    }
    worldVehicleSyncService.flushDirtyToDb();
    players.clear();
  }
}
