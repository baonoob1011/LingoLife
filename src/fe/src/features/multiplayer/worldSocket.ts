import { resolveWsUrl } from "../../infrastructure/apiClient";
import {
  acceptNpcSnapshot,
  resetNpcMotions,
  type NpcMotionSample,
} from "../../engine/npcMotionRuntime";
import {
  acceptVehicleSnapshot,
  registerVehiclePublisher,
  resetVehicleSync,
  type ServerVehicleMotion,
} from "../../engine/vehicleSyncRuntime";
import {
  useDayCycleStore,
  type ServerWorldTimeSync,
} from "../../engine/dayCycle";
import { authService, type WorldEnterDto } from "../auth";
import {
  clearRemotePlayers,
  localPlayerRuntime,
  multiplayerMetrics,
  pushRemoteSnapshot,
  reconcileLocalSelf,
  removeRemotePlayer,
  upsertRemotePlayerSpawn,
  type AuthoritativeSelf,
} from "../../engine/multiplayerRuntime";

interface ServerMessage {
  v?: number;

  type: string;

  serverTick?: number;

  serverTime?: number;

  sceneId?: number;

  npcs?: NpcMotionSample[];

  authority?: boolean;

  vehicles?: ServerVehicleMotion[];

  clientTime?: number;

  worldTime?: ServerWorldTimeSync;

  self?: AuthoritativeSelf;

  player?: {
    playerId: number;
    characterName: string;
    avatarCode: string;
    avatarModelUrl: string;
    sceneCode: string;
    x: number;
    y: number;
    z: number;
    rotY: number;
    anim: string;
  };

  playerId?: number;

  players?: Array<{
    playerId: number;
    characterName?: string;
    avatarCode?: string;
    avatarModelUrl?: string;
    sceneCode?: string;
    x: number;
    y: number;
    z: number;
    rotY: number;
    anim: string;
  }>;

  metrics?: {
    tickDurationMs: number;
    onlinePlayers: number;
    spatialCells: number;
    aoiCandidates: number;
    checkpointWrites: number;
  };
}

class WorldSocketClient {
  private ws: WebSocket | null = null;

  private pingTimer: number | null = null;

  private reconnectTimer: number | null = null;

  private manualClose = false;

  private serverTimeOffsetMs = 0;

  private bytesInWindow = 0;

  private snapshotsInWindow = 0;

  private windowStartMs = performance.now();

  constructor() {
    registerVehiclePublisher((vehicles) => this.sendVehicleState(vehicles));
  }

  connect(enter: WorldEnterDto): void {
    this.disconnect(false);
    this.manualClose = false;
    const url = resolveWsUrl(enter.wsPath, enter.wsTicket);
    const socket = new WebSocket(url);
    this.ws = socket;

    socket.onopen = () => {
      multiplayerMetrics.connected = true;
      this.startPingLoop();
    };

    socket.onmessage = (event) => {
      if (this.ws !== socket) return;
      const text = typeof event.data === "string" ? event.data : "";
      this.trackBandwidth(text.length);
      if (!text) return;
      try {
        const msg = JSON.parse(text) as ServerMessage;
        this.handleMessage(msg);
      } catch {
        // Ignore malformed messages.
      }
    };

    socket.onclose = () => {
      if (this.ws !== socket) return;
      multiplayerMetrics.connected = false;
      resetNpcMotions(null);
      resetVehicleSync();
      this.stopPingLoop();
      if (!this.manualClose) {
        this.scheduleReconnect();
      }
    };

    socket.onerror = () => {
      socket.close();
    };
  }

  disconnect(sendLeave = true): void {
    this.manualClose = true;
    this.stopPingLoop();
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      if (sendLeave && this.ws.readyState === WebSocket.OPEN) {
        this.send({ v: 1, type: "WORLD_LEAVE" });
      }
      this.ws.onopen = null;
      this.ws.onmessage = null;
      this.ws.onclose = null;
      this.ws.onerror = null;
      this.ws.close();
      this.ws = null;
    }
    multiplayerMetrics.connected = false;
    clearRemotePlayers();
    resetNpcMotions(null);
  }

  sendInput(
    seq: number,
    moveX: number,
    moveZ: number,
    sprint: boolean,
    jump: boolean,
    rotY: number,
    posX?: number,
    posY?: number,
    posZ?: number,
  ): void {
    const payload: Record<string, unknown> = {
      v: 1,
      type: "PLAYER_INPUT",
      seq,
      moveX: Number(moveX.toFixed(3)),
      moveZ: Number(moveZ.toFixed(3)),
      sprint,
      jump,
      rotY: Number(rotY.toFixed(3)),
      clientTime: Date.now(),
    };
    if (
      typeof posX === "number" &&
      typeof posY === "number" &&
      typeof posZ === "number" &&
      Number.isFinite(posX) &&
      Number.isFinite(posY) &&
      Number.isFinite(posZ)
    ) {
      payload.posX = Number(posX.toFixed(3));
      payload.posY = Number(posY.toFixed(3));
      payload.posZ = Number(posZ.toFixed(3));
    }
    this.send(payload);
  }

  sendSceneTransition(targetSceneCode: string): void {
    this.send({
      v: 1,
      type: "SCENE_TRANSITION_REQUEST",
      targetSceneCode,
    });
  }

  sendWorldTimeSet(phase: number): void {
    if (!Number.isFinite(phase)) return;
    this.send({
      v: 1,
      type: "WORLD_TIME_SET",
      phase,
    });
  }

  sendVehicleState(vehicles: ServerVehicleMotion[]): void {
    if (!vehicles.length) return;
    this.send({
      v: 1,
      type: "VEHICLE_STATE",
      vehicles,
    });
  }

  getEstimatedServerTimeMs(): number {
    return Date.now() + this.serverTimeOffsetMs;
  }

  private send(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  private handleMessage(msg: ServerMessage): void {
    const serverTime = msg.serverTime ?? Date.now();
    if (msg.serverTime) {
      const sampleOffset = msg.serverTime - Date.now();
      this.serverTimeOffsetMs =
        this.serverTimeOffsetMs === 0
          ? sampleOffset
          : this.serverTimeOffsetMs * 0.85 + sampleOffset * 0.15;
    }

    switch (msg.type) {
      case "WORLD_JOINED":
      case "SCENE_CHANGED": {
        clearRemotePlayers();
        resetNpcMotions(msg.self?.sceneId ?? null);
        if (msg.worldTime) {
          useDayCycleStore.getState().syncServerWorldTime(msg.worldTime);
        }
        if (msg.self) {
          reconcileLocalSelf(msg.self);
        }
        if (msg.players) {
          for (const p of msg.players) {
            upsertRemotePlayerSpawn({
              playerId: p.playerId,
              characterName: p.characterName || `Player ${p.playerId}`,
              avatarCode: p.avatarCode || "EXPLORER_CLASSIC",
              avatarModelUrl: p.avatarModelUrl || "/assets/3d/resident.glb",
              sceneCode: p.sceneCode || localPlayerRuntime.currentSceneCode,
              x: p.x,
              y: p.y,
              z: p.z,
              rotY: p.rotY,
              anim: p.anim || "IDLE",
              serverTime,
            });
          }
        }
        break;
      }
      case "WORLD_TIME_SYNC": {
        if (msg.worldTime) {
          useDayCycleStore.getState().syncServerWorldTime(msg.worldTime);
        }
        break;
      }
      case "VEHICLE_SNAPSHOT": {
        if (msg.vehicles) {
          acceptVehicleSnapshot(Boolean(msg.authority), msg.vehicles);
        }
        break;
      }
      case "NPC_SNAPSHOT": {
        if (
          typeof msg.sceneId === "number" &&
          typeof msg.serverTick === "number" &&
          Array.isArray(msg.npcs)
        ) {
          acceptNpcSnapshot(msg.sceneId, msg.serverTick, msg.npcs);
        }
        break;
      }
      case "PLAYER_SPAWN": {
        if (msg.player) {
          upsertRemotePlayerSpawn({
            ...msg.player,
            serverTime,
          });
        }
        break;
      }
      case "PLAYER_DESPAWN": {
        if (typeof msg.playerId === "number") {
          removeRemotePlayer(msg.playerId);
        }
        break;
      }
      case "PLAYER_SNAPSHOT": {
        this.snapshotsInWindow += 1;
        if (msg.self) {
          reconcileLocalSelf(msg.self);
        }
        if (msg.players) {
          for (const p of msg.players) {
            pushRemoteSnapshot(p.playerId, {
              serverTime,
              x: p.x,
              y: p.y,
              z: p.z,
              rotY: p.rotY,
              anim: p.anim || "IDLE",
            });
          }
        }
        break;
      }
      case "PONG": {
        if (typeof msg.clientTime === "number" && msg.clientTime > 0) {
          multiplayerMetrics.rttMs = Math.max(0, Date.now() - msg.clientTime);
        }
        if (msg.metrics) {
          multiplayerMetrics.serverTickDurationMs = msg.metrics.tickDurationMs;
          multiplayerMetrics.onlinePlayers = msg.metrics.onlinePlayers;
          multiplayerMetrics.spatialCells = msg.metrics.spatialCells;
          multiplayerMetrics.aoiCandidates = msg.metrics.aoiCandidates;
          multiplayerMetrics.checkpointWrites = msg.metrics.checkpointWrites;
        }
        break;
      }
      default:
        break;
    }
  }

  private startPingLoop(): void {
    this.stopPingLoop();
    this.send({ v: 1, type: "PING", clientTime: Date.now() });
    this.pingTimer = window.setInterval(() => {
      this.send({ v: 1, type: "PING", clientTime: Date.now() });
    }, 2000);
  }

  private stopPingLoop(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(async () => {
      this.reconnectTimer = null;
      if (this.manualClose) return;
      try {
        const freshEnter = await authService.enterWorld();
        this.connect(freshEnter);
      } catch {
        this.scheduleReconnect();
      }
    }, 2500);
  }

  private trackBandwidth(bytes: number): void {
    this.bytesInWindow += bytes;
    const now = performance.now();
    const elapsed = now - this.windowStartMs;
    if (elapsed >= 1000) {
      multiplayerMetrics.bytesPerSec = Math.round(
        (this.bytesInWindow * 1000) / elapsed,
      );
      multiplayerMetrics.snapshotRateHz = Math.round(
        (this.snapshotsInWindow * 1000) / elapsed,
      );
      this.bytesInWindow = 0;
      this.snapshotsInWindow = 0;
      this.windowStartMs = now;
    }
  }
}

export const worldSocket = new WorldSocketClient();
