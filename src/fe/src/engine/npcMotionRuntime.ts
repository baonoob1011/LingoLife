import type { Person } from "./people";

export interface NpcMotionSample {
  id: number;

  sceneId: number;

  x: number;

  y: number;

  z: number;

  rotY: number;

  movementState: "IDLE" | "WALKING";

  serverTick: number;

  revision: number;
}

interface NpcMotionState {
  from: NpcMotionSample;

  to: NpcMotionSample;

  receivedAt: number;
}

const INTERPOLATION_MS = 100;
const motions = new Map<number, NpcMotionState>();
let activeSceneId: number | null = null;
let lastServerTick = -1;

export function resetNpcMotions(sceneId: number | null): void {
  activeSceneId = sceneId;
  lastServerTick = -1;
  motions.clear();
}

export function acceptNpcSnapshot(
  sceneId: number,
  serverTick: number,
  npcs: NpcMotionSample[],
  receivedAt = performance.now(),
): void {
  if (sceneId !== activeSceneId || serverTick <= lastServerTick) return;
  if (
    !npcs.every(
      (npc) =>
        Number.isInteger(npc.id) &&
        npc.sceneId === sceneId &&
        Number.isFinite(npc.x) &&
        Number.isFinite(npc.y) &&
        Number.isFinite(npc.z) &&
        Number.isFinite(npc.rotY) &&
        Number.isInteger(npc.revision) &&
        Number.isInteger(npc.serverTick) &&
        (npc.movementState === "IDLE" || npc.movementState === "WALKING"),
    )
  )
    return;
  const seen = new Set<number>();
  for (const npc of npcs) {
    if (seen.has(npc.id)) return;
    seen.add(npc.id);
  }
  for (const npc of npcs) {
    const current = motions.get(npc.id);
    if (current && npc.revision < current.to.revision) continue;
    const from = current ? interpolate(current, receivedAt) : npc;
    motions.set(npc.id, { from, to: npc, receivedAt });
  }
  for (const id of motions.keys()) if (!seen.has(id)) motions.delete(id);
  lastServerTick = serverTick;
}

function interpolate(state: NpcMotionState, now: number): NpcMotionSample {
  const alpha = Math.min(
    1,
    Math.max(0, (now - state.receivedAt) / INTERPOLATION_MS),
  );
  const angle = Math.atan2(
    Math.sin(state.to.rotY - state.from.rotY),
    Math.cos(state.to.rotY - state.from.rotY),
  );
  return {
    ...state.to,
    x: state.from.x + (state.to.x - state.from.x) * alpha,
    y: state.from.y + (state.to.y - state.from.y) * alpha,
    z: state.from.z + (state.to.z - state.from.z) * alpha,
    rotY: state.from.rotY + angle * alpha,
  };
}

export function applyNpcMotion(
  person: Person,
  sceneId: number,
  dt: number,
): void {
  const state = motions.get(person.id);
  if (!state || state.to.sceneId !== sceneId) {
    person.moving = false;
    person.state = "Idle";
    return;
  }
  const sample = interpolate(state, performance.now());
  person.x = sample.x;
  person.y = sample.y;
  person.z = sample.z;
  person.yaw = sample.rotY;
  person.moving = sample.movementState === "WALKING";
  person.state = person.moving ? "Walking" : "Idle";
  if (person.moving) person.phase += dt * 8;
}
