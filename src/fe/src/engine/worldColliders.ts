import { Box3, Mesh, Object3D } from "three";
import { cells, kit } from "./city";
import { portals, registry } from "./buildings";
import exteriorColliderTemplates from "./exteriorColliderTemplates.json";
import { signalCorners } from "./signals";
import { grabBikes, isRidingGrabBike } from "./grabBike";
import { remotePlayers } from "./multiplayerRuntime";
import {
  DEFAULT_SPATIAL_CELL_SIZE,
  WorldSpatialIndex,
  type SpatialGridItem,
} from "./spatial/WorldSpatialIndex";

type CircleCollider = readonly [cx: number, cz: number, radius: number];

type BoxCollider = readonly [
  minX: number,
  minZ: number,
  maxX: number,
  maxZ: number,
];

interface IndexedCollider extends SpatialGridItem {
  kind: "circle" | "box";

  circle?: CircleCollider;

  box?: BoxCollider;
}

export interface CollisionQueryStats {
  totalColliders: number;

  lastCandidates: number;

  lastQueryTimeMs: number;
}

const PLAYER_RADIUS = 0.26;
export const SWEPT_STEP_MAX_METERS = 0.24;

const STATIC_CIRCLES: CircleCollider[] = [];
const STATIC_BOXES: BoxCollider[] = [];
const colliderSpatialIndex = new WorldSpatialIndex<IndexedCollider>(
  DEFAULT_SPATIAL_CELL_SIZE,
);
const _colliderCandidates = new Set<IndexedCollider>();
const dynamicPropIds = new Map<string, string[]>();
let nextStaticColliderId = 0;

export const collisionQueryStats: CollisionQueryStats = {
  totalColliders: 0,
  lastCandidates: 0,
  lastQueryTimeMs: 0,
};

function insertCircleCollider(c: CircleCollider): void {
  STATIC_CIRCLES.push(c);
  const id = `sc:${nextStaticColliderId++}`;
  colliderSpatialIndex.insert({
    id,
    kind: "circle",
    circle: c,
    aabb: {
      minX: c[0] - c[2],
      minY: 0,
      minZ: c[1] - c[2],
      maxX: c[0] + c[2],
      maxY: 2.5,
      maxZ: c[1] + c[2],
    },
    cells: [],
  });
  collisionQueryStats.totalColliders = colliderSpatialIndex.itemCount;
}

function insertBoxCollider(b: BoxCollider, id?: string): string {
  const itemId = id ?? `sb:${nextStaticColliderId++}`;
  colliderSpatialIndex.insert({
    id: itemId,
    kind: "box",
    box: b,
    aabb: {
      minX: b[0],
      minY: 0,
      minZ: b[1],
      maxX: b[2],
      maxY: 2.5,
      maxZ: b[3],
    },
    cells: [],
  });
  collisionQueryStats.totalColliders = colliderSpatialIndex.itemCount;
  return itemId;
}

// 1. Precompute colliders for all city street props (lampposts, benches, bus stops)
for (const cell of cells) {
  for (const [key, rawX, rawZ] of cell.props) {
    const x = Number(rawX);
    const z = Number(rawZ);
    if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
    if (key === "Light") {
      insertCircleCollider([x, z, 0.22 + PLAYER_RADIUS]);
    } else if (key === "Bench") {
      const box: BoxCollider = [
        x - (0.82 + PLAYER_RADIUS),
        z - (0.34 + PLAYER_RADIUS),
        x + (0.82 + PLAYER_RADIUS),
        z + (0.34 + PLAYER_RADIUS),
      ];
      STATIC_BOXES.push(box);
      insertBoxCollider(box);
    } else if (key === "BusStop") {
      const box: BoxCollider = [
        x - (1.6 + PLAYER_RADIUS),
        z - (0.6 + PLAYER_RADIUS),
        x + (1.6 + PLAYER_RADIUS),
        z + (0.6 + PLAYER_RADIUS),
      ];
      STATIC_BOXES.push(box);
      insertBoxCollider(box);
    }
  }
}

// 2. Precompute colliders for all intersection traffic light masts
for (const corner of signalCorners) {
  insertCircleCollider([corner.x, corner.z, 0.22 + PLAYER_RADIUS]);
}

// 3. Dynamic registry for sidewalk storefront props (scooters, signboards, planters, etc.)
const dynamicPropBoxes = new Map<string, BoxCollider[]>();
const templateLocalBoxesCache = new WeakMap<Object3D, Box3[]>();
const _tmpBox = new Box3();

function setDynamicPropBoxes(key: string, boxes: BoxCollider[]): void {
  unregisterExteriorPropColliders(key);
  if (boxes.length === 0) return;
  dynamicPropBoxes.set(key, boxes);
  const ids: string[] = [];
  for (let i = 0; i < boxes.length; i++) {
    ids.push(insertBoxCollider(boxes[i], `dp:${key}:${i}`));
  }
  dynamicPropIds.set(key, ids);
}

function getTemplateLocalBoxes(templateScene: Object3D): Box3[] {
  const cached = templateLocalBoxesCache.get(templateScene);
  if (cached) return cached;
  templateScene.updateWorldMatrix(true, true);
  const localBoxes: Box3[] = [];
  templateScene.traverse((obj) => {
    if (!(obj instanceof Mesh) || !obj.visible) return;
    const box = new Box3().setFromObject(obj);
    if (!box.isEmpty()) localBoxes.push(box);
  });
  templateLocalBoxesCache.set(templateScene, localBoxes);
  return localBoxes;
}

function overlapsDoorwayZone(
  minX: number,
  minZ: number,
  maxX: number,
  maxZ: number,
): boolean {
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  for (const b of portals) {
    if (Math.abs(cx - b.x) < 1.25 && Math.abs(cz - b.z) < 1.45) {
      return true;
    }
  }
  return false;
}

/**
 * Registers pedestrian-height sidewalk prop colliders from a loaded multi-mesh
 * exterior GLB instance (e.g. parked display scooters, sign stands, planters)
 * while automatically skipping roofs, floor mats, and shop doorway corridors.
 */
export function registerExteriorPropColliders(
  key: string,
  root: Object3D,
): void {
  root.updateWorldMatrix(true, true);
  const boxes: BoxCollider[] = [];
  root.traverse((obj) => {
    if (!(obj instanceof Mesh) || !obj.visible) return;
    _tmpBox.setFromObject(obj);
    if (_tmpBox.isEmpty()) return;
    const { min, max } = _tmpBox;
    // Skip flat ground decals/mats and overhead signs/awnings
    if (max.y <= 0.22 || min.y >= 1.65) return;
    const width = max.x - min.x;
    const depth = max.z - min.z;
    // Only capture discrete prop meshes (building shells are handled by outside() & cell.walls)
    if (width < 0.08 || depth < 0.08 || width > 3.2 || depth > 3.2) return;
    if (overlapsDoorwayZone(min.x, min.z, max.x, max.z)) return;
    boxes.push([
      min.x - PLAYER_RADIUS * 0.75,
      min.z - PLAYER_RADIUS * 0.75,
      max.x + PLAYER_RADIUS * 0.75,
      max.z + PLAYER_RADIUS * 0.75,
    ]);
  });
  setDynamicPropBoxes(key, boxes);
}

export function unregisterExteriorPropColliders(key: string): void {
  dynamicPropBoxes.delete(key);
  const ids = dynamicPropIds.get(key);
  if (ids) {
    for (let i = 0; i < ids.length; i++) {
      colliderSpatialIndex.remove(ids[i]);
    }
    dynamicPropIds.delete(key);
    collisionQueryStats.totalColliders = colliderSpatialIndex.itemCount;
  }
}

/**
 * Registers exterior sidewalk prop colliders from an unmerged GLB template scene
 * placed at one or more `[x, z, side, scale]` transforms, without needing the
 * unmerged meshes to remain mounted in the rendered scene graph.
 */
export function registerExteriorPropCollidersFromInstances(
  key: string,
  templateScene: Object3D,
  instances: ReadonlyArray<readonly [number, number, number, number?]>,
): void {
  registerExteriorPropColliderBoxes(
    key,
    getTemplateLocalBoxes(templateScene),
    instances,
  );
}

function registerExteriorPropColliderBoxes(
  key: string,
  localBoxes: readonly Box3[],
  instances: ReadonlyArray<readonly [number, number, number, number?]>,
): void {
  const scratchParent = new Object3D();
  const boxes: BoxCollider[] = [];

  for (let i = 0; i < instances.length; i++) {
    const [ix, iz, side, scale = 1] = instances[i];
    scratchParent.position.set(ix, 0, iz);
    scratchParent.scale.set(-side * scale, 1, -side);
    scratchParent.updateMatrixWorld(true);

    for (let j = 0; j < localBoxes.length; j++) {
      _tmpBox.copy(localBoxes[j]).applyMatrix4(scratchParent.matrixWorld);
      const { min, max } = _tmpBox;
      if (max.y <= 0.22 || min.y >= 1.65) continue;
      const width = max.x - min.x;
      const depth = max.z - min.z;
      if (width < 0.08 || depth < 0.08 || width > 3.2 || depth > 3.2) continue;
      if (overlapsDoorwayZone(min.x, min.z, max.x, max.z)) continue;
      boxes.push([
        min.x - PLAYER_RADIUS * 0.75,
        min.z - PLAYER_RADIUS * 0.75,
        max.x + PLAYER_RADIUS * 0.75,
        max.z + PLAYER_RADIUS * 0.75,
      ]);
    }
  }

  setDynamicPropBoxes(key, boxes);
}

// Collision is available before any visual GLB is streamed or mounted.
// Templates are generated from the same GLB bounds used by the previous registration path.
// Regenerate with: node scripts/generate-exterior-colliders.mjs (from src/fe).
const exteriorUrls = new Map(
  cells.flatMap((cell) =>
    cell.lots.map(
      (lot) =>
        [
          lot.asset,
          registry.find((building) => building.id === lot.site)
            ?.exteriorAsset ?? kit[lot.asset]?.url,
        ] as const,
    ),
  ),
);
const exteriorInstances = new Map<
  string,
  Array<readonly [number, number, number, number?]>
>();
for (const cell of cells) {
  for (const lot of cell.lots) {
    const instances = exteriorInstances.get(lot.asset) ?? [];
    instances.push([lot.x, lot.z, lot.side]);
    exteriorInstances.set(lot.asset, instances);
  }
  for (const [key, x, z, side] of cell.props) {
    const asset = String(key);
    const instances = exteriorInstances.get(asset) ?? [];
    instances.push([Number(x), Number(z), Number(side)]);
    exteriorInstances.set(asset, instances);
  }
}
const templates: Record<string, number[][]> = exteriorColliderTemplates;
for (const [asset, instances] of exteriorInstances) {
  const url = exteriorUrls.get(asset) ?? kit[asset]?.url;
  const bounds = url ? templates[url] : undefined;
  if (!bounds) continue;
  const boxes = bounds.map(([minX, minY, minZ, maxX, maxY, maxZ]) => {
    const box = new Box3();
    box.min.set(minX, minY, minZ);
    box.max.set(maxX, maxY, maxZ);
    return box;
  });
  registerExteriorPropColliderBoxes(`exterior:${asset}`, boxes, instances);
}

function hitCircle(x: number, z: number, c: CircleCollider): boolean {
  const dx = x - c[0];
  const dz = z - c[1];
  return dx * dx + dz * dz < c[2] * c[2];
}

function hitBox(x: number, z: number, b: BoxCollider): boolean {
  return x > b[0] && x < b[2] && z > b[1] && z < b[3];
}

function hitGrabBike(
  x: number,
  z: number,
  bx: number,
  bz: number,
  yaw: number,
): boolean {
  const dx = x - bx;
  const dz = z - bz;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const localForward = Math.abs(dx * cos - dz * sin);
  const localSide = Math.abs(dx * sin + dz * cos);
  return (
    localForward < 0.95 + PLAYER_RADIUS && localSide < 0.42 + PLAYER_RADIUS
  );
}

/**
 * Subdivides fast movement segments so the player cannot tunnel through thin
 * walls or colliders during frame spikes or high-speed movement.
 */
export function sweptMoveValid(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  validAt: (x: number, z: number) => boolean,
  maxStep = SWEPT_STEP_MAX_METERS,
): boolean {
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  const distSq = dx * dx + dz * dz;
  if (distSq <= maxStep * maxStep) {
    return validAt(toX, toZ);
  }
  const steps = Math.ceil(Math.sqrt(distSq) / maxStep);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (!validAt(fromX + dx * t, fromZ + dz * t)) {
      return false;
    }
  }
  return true;
}

/**
 * Checks whether moving from (fromX, fromZ) to (toX, toZ) is clear of all
 * street props, traffic light poles, storefront sidewalk props, GrabBikes,
 * and other online players. Uses spatial hash broad-phase + narrow-phase
 * confirmation with anti-stuck escape if already overlapping.
 * Independent of camera visibility / frustum culling.
 */
export function worldObjectsClear(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  sceneCode: string,
  isOutdoor: boolean,
): boolean {
  const startMs = typeof performance !== "undefined" ? performance.now() : 0;

  if (isOutdoor) {
    const minX = fromX < toX ? fromX : toX;
    const maxX = fromX > toX ? fromX : toX;
    const minZ = fromZ < toZ ? fromZ : toZ;
    const maxZ = fromZ > toZ ? fromZ : toZ;
    colliderSpatialIndex.queryAabbXZ(
      minX,
      minZ,
      maxX,
      maxZ,
      _colliderCandidates,
    );
    collisionQueryStats.lastCandidates = _colliderCandidates.size;

    for (const item of _colliderCandidates) {
      if (item.kind === "circle" && item.circle) {
        const c = item.circle;
        if (hitCircle(toX, toZ, c)) {
          if (hitCircle(fromX, fromZ, c)) {
            const prevD2 = (fromX - c[0]) ** 2 + (fromZ - c[1]) ** 2;
            const nextD2 = (toX - c[0]) ** 2 + (toZ - c[1]) ** 2;
            if (nextD2 > prevD2) continue;
          }
          collisionQueryStats.lastQueryTimeMs =
            typeof performance !== "undefined"
              ? performance.now() - startMs
              : 0;
          return false;
        }
      } else if (item.kind === "box" && item.box) {
        const b = item.box;
        if (hitBox(toX, toZ, b)) {
          if (hitBox(fromX, fromZ, b)) {
            const cx = (b[0] + b[2]) * 0.5;
            const cz = (b[1] + b[3]) * 0.5;
            if (
              (toX - cx) ** 2 + (toZ - cz) ** 2 >
              (fromX - cx) ** 2 + (fromZ - cz) ** 2
            ) {
              continue;
            }
          }
          collisionQueryStats.lastQueryTimeMs =
            typeof performance !== "undefined"
              ? performance.now() - startMs
              : 0;
          return false;
        }
      }
    }

    if (!isRidingGrabBike()) {
      for (let i = 0; i < grabBikes.length; i++) {
        const bike = grabBikes[i];
        if (hitGrabBike(toX, toZ, bike.x, bike.z, bike.yaw)) {
          if (hitGrabBike(fromX, fromZ, bike.x, bike.z, bike.yaw)) {
            const prevD2 = (fromX - bike.x) ** 2 + (fromZ - bike.z) ** 2;
            const nextD2 = (toX - bike.x) ** 2 + (toZ - bike.z) ** 2;
            if (nextD2 > prevD2) continue;
          }
          collisionQueryStats.lastQueryTimeMs =
            typeof performance !== "undefined"
              ? performance.now() - startMs
              : 0;
          return false;
        }
      }
    }
  }

  // Remote players in the same scene (both outdoor and indoor)
  const minPlayerDistSq = 0.5 * 0.5;
  for (const remote of remotePlayers.values()) {
    if (remote.sceneCode !== sceneCode) continue;
    const nextD2 = (toX - remote.renderX) ** 2 + (toZ - remote.renderZ) ** 2;
    if (nextD2 < minPlayerDistSq) {
      const prevD2 =
        (fromX - remote.renderX) ** 2 + (fromZ - remote.renderZ) ** 2;
      if (nextD2 > prevD2) continue;
      collisionQueryStats.lastQueryTimeMs =
        typeof performance !== "undefined" ? performance.now() - startMs : 0;
      return false;
    }
  }

  collisionQueryStats.lastQueryTimeMs =
    typeof performance !== "undefined" ? performance.now() - startMs : 0;
  return true;
}

/** Point-only check (used for spawn / reconciliation validation). */
export function pointClearOfStreetObjects(x: number, z: number): boolean {
  colliderSpatialIndex.queryPoint(x, z, _colliderCandidates);
  for (const item of _colliderCandidates) {
    if (item.kind === "circle" && item.circle && hitCircle(x, z, item.circle)) {
      return false;
    }
    if (item.kind === "box" && item.box && hitBox(x, z, item.box)) {
      return false;
    }
  }
  return true;
}
