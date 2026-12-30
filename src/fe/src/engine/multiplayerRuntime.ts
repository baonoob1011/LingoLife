import { OUTDOOR_SCENE_CODE } from "./sceneCodes";

export interface SnapshotSample {
  serverTime: number;

  x: number;

  y: number;

  z: number;

  rotY: number;

  anim: string;
}

export interface RemotePlayerRuntime {
  playerId: number;

  characterName: string;

  avatarCode: string;

  avatarModelUrl: string;

  sceneCode: string;

  snapshots: SnapshotSample[];

  renderX: number;

  renderY: number;

  renderZ: number;

  renderRotY: number;

  anim: string;

  walkPhase: number;

  lodLevel: 0 | 1 | 2 | 3;

  lastAnimUpdateMs: number;
}

export interface PendingLocalInput {
  seq: number;

  moveX: number;

  moveZ: number;

  sprint: boolean;

  dt: number;
}

export interface AuthoritativeSelf {
  playerId: number;

  sceneId: number;

  sceneCode: string;

  x: number;

  y: number;

  z: number;

  vx: number;

  vy: number;

  vz: number;

  rotY: number;

  grounded: boolean;

  anim: string;

  ackSeq: number;
}

export const INTERPOLATION_DELAY_MS = 120;
export const MAX_EXTRAPOLATION_MS = 200;
export const TELEPORT_SNAP_DISTANCE_SQ = 36; // 6 meters
const MAX_SNAPSHOT_BUFFER = 16;

export const remotePlayers = new Map<number, RemotePlayerRuntime>();

export const multiplayerMetrics = {
  connected: false,
  rttMs: 0,
  snapshotRateHz: 0,
  bytesPerSec: 0,
  visibleRemotePlayers: 0,
  activeAnimRigs: 0,
  serverTickDurationMs: 0,
  onlinePlayers: 0,
  spatialCells: 0,
  aoiCandidates: 0,
  checkpointWrites: 0,
  drawCalls: 0,
  triangles: 0,
  fps: 0,
  frameTimeMs: 0,
};

export const localPlayerRuntime = {
  inputSeq: 0,
  pendingInputs: [] as PendingLocalInput[],
  latestServerSelf: null as AuthoritativeSelf | null,
  thirdPerson: false,
  indoor: false,
  mouseSensitivity: 1.0,
  currentSceneCode: OUTDOOR_SCENE_CODE,
  avatarX: -4.356,
  avatarY: 0,
  avatarZ: -3.65,
  lookYaw: 0,
  lookPitch: 0,
  bodyYaw: Math.PI,
  orbitDistance: 4.6,
  moving: false,
  cameraRotatingUntil: 0,
  sprinting: false,
  jumping: false,
  moveDirX: 0,
  moveDirZ: 0,
  actualMoveX: 0,
  actualMoveZ: 0,
};

type RosterListener = () => void;
const rosterListeners = new Set<RosterListener>();

export function subscribeRoster(listener: RosterListener): () => void {
  rosterListeners.add(listener);
  return () => {
    rosterListeners.delete(listener);
  };
}

function notifyRoster(): void {
  rosterListeners.forEach((fn) => fn());
}

export function clearRemotePlayers(): void {
  if (remotePlayers.size > 0) {
    remotePlayers.clear();
    notifyRoster();
  }
}

export function upsertRemotePlayerSpawn(data: {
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
  serverTime: number;
}): void {
  const existing = remotePlayers.get(data.playerId);
  const sample: SnapshotSample = {
    serverTime: data.serverTime,
    x: data.x,
    y: data.y,
    z: data.z,
    rotY: data.rotY,
    anim: data.anim || "IDLE",
  };
  if (existing) {
    existing.characterName = data.characterName;
    existing.avatarCode = data.avatarCode;
    existing.avatarModelUrl = data.avatarModelUrl;
    existing.sceneCode = data.sceneCode;
    existing.snapshots = [sample];
    existing.renderX = data.x;
    existing.renderY = data.y;
    existing.renderZ = data.z;
    existing.renderRotY = data.rotY;
    existing.anim = sample.anim;
    return;
  }

  remotePlayers.set(data.playerId, {
    playerId: data.playerId,
    characterName: data.characterName,
    avatarCode: data.avatarCode,
    avatarModelUrl: data.avatarModelUrl || "/assets/3d/resident.glb",
    sceneCode: data.sceneCode,
    snapshots: [sample],
    renderX: data.x,
    renderY: data.y,
    renderZ: data.z,
    renderRotY: data.rotY,
    anim: sample.anim,
    walkPhase: 0,
    lodLevel: 0,
    lastAnimUpdateMs: 0,
  });
  notifyRoster();
}

export function removeRemotePlayer(playerId: number): void {
  if (remotePlayers.delete(playerId)) {
    notifyRoster();
  }
}

export function pushRemoteSnapshot(
  playerId: number,
  sample: SnapshotSample,
): void {
  const player = remotePlayers.get(playerId);
  if (!player) return;
  const buf = player.snapshots;
  if (buf.length > 0) {
    const prev = buf[buf.length - 1];
    if (sample.serverTime <= prev.serverTime) return;
    const dx = sample.x - prev.x;
    const dz = sample.z - prev.z;
    if (dx * dx + dz * dz > TELEPORT_SNAP_DISTANCE_SQ) {
      // Teleport / large discontinuity: snap immediately instead of interpolating
      buf.length = 0;
      player.renderX = sample.x;
      player.renderY = sample.y;
      player.renderZ = sample.z;
      player.renderRotY = sample.rotY;
    }
  }
  buf.push(sample);
  if (buf.length > MAX_SNAPSHOT_BUFFER) {
    buf.splice(0, buf.length - MAX_SNAPSHOT_BUFFER);
  }
}

export function wrapAngleDelta(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function interpolateRemotePlayer(
  player: RemotePlayerRuntime,
  renderServerTimeMs: number,
): void {
  const buf = player.snapshots;
  if (buf.length === 0) return;

  if (buf.length === 1 || renderServerTimeMs <= buf[0].serverTime) {
    const s = buf[0];
    player.renderX = s.x;
    player.renderY = s.y;
    player.renderZ = s.z;
    player.renderRotY = s.rotY;
    player.anim = s.anim;
    return;
  }

  const latest = buf[buf.length - 1];
  if (renderServerTimeMs >= latest.serverTime) {
    const prev = buf[buf.length - 2];
    const span = Math.max(1, latest.serverTime - prev.serverTime);
    const extra = Math.min(
      MAX_EXTRAPOLATION_MS,
      renderServerTimeMs - latest.serverTime,
    );
    const ratio = extra / span;
    if (extra < MAX_EXTRAPOLATION_MS) {
      player.renderX = latest.x + (latest.x - prev.x) * ratio;
      player.renderY = latest.y + (latest.y - prev.y) * ratio;
      player.renderZ = latest.z + (latest.z - prev.z) * ratio;
    } else {
      player.renderX = latest.x;
      player.renderY = latest.y;
      player.renderZ = latest.z;
    }
    player.renderRotY = latest.rotY;
    player.anim = extra >= MAX_EXTRAPOLATION_MS ? "IDLE" : latest.anim;
    return;
  }

  for (let i = 0; i < buf.length - 1; i++) {
    const a = buf[i];
    const b = buf[i + 1];
    if (
      renderServerTimeMs >= a.serverTime &&
      renderServerTimeMs <= b.serverTime
    ) {
      const t =
        (renderServerTimeMs - a.serverTime) /
        Math.max(1, b.serverTime - a.serverTime);
      player.renderX = a.x + (b.x - a.x) * t;
      player.renderY = a.y + (b.y - a.y) * t;
      player.renderZ = a.z + (b.z - a.z) * t;
      player.renderRotY = a.rotY + wrapAngleDelta(a.rotY, b.rotY) * t;
      player.anim = b.anim;
      return;
    }
  }
}

export function reconcileLocalSelf(self: AuthoritativeSelf): void {
  localPlayerRuntime.latestServerSelf = self;
  localPlayerRuntime.currentSceneCode = self.sceneCode;
  const pending = localPlayerRuntime.pendingInputs;
  while (pending.length > 0 && pending[0].seq <= self.ackSeq) {
    pending.shift();
  }
}
