import { Box3, Mesh, Object3D } from "three";
import { cells } from "./city";
import { portals } from "./buildings";
import { signalCorners } from "./signals";
import { grabBikes, isRidingGrabBike } from "./grabBike";
import { remotePlayers } from "./multiplayerRuntime";

type CircleCollider = readonly [cx: number, cz: number, radius: number];
type BoxCollider = readonly [
  minX: number,
  minZ: number,
  maxX: number,
  maxZ: number,
];

const PLAYER_RADIUS = 0.26;

const STATIC_CIRCLES: CircleCollider[] = [];
const STATIC_BOXES: BoxCollider[] = [];

// 1. Precompute colliders for all city street props (lampposts, benches, bus stops)
for (const cell of cells) {
  for (const [key, rawX, rawZ] of cell.props) {
    const x = Number(rawX);
    const z = Number(rawZ);
    if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
    if (key === "Light") {
      STATIC_CIRCLES.push([x, z, 0.22 + PLAYER_RADIUS]);
    } else if (key === "Bench") {
      STATIC_BOXES.push([
        x - (0.82 + PLAYER_RADIUS),
        z - (0.34 + PLAYER_RADIUS),
        x + (0.82 + PLAYER_RADIUS),
        z + (0.34 + PLAYER_RADIUS),
      ]);
    } else if (key === "BusStop") {
      STATIC_BOXES.push([
        x - (1.6 + PLAYER_RADIUS),
        z - (0.6 + PLAYER_RADIUS),
        x + (1.6 + PLAYER_RADIUS),
        z + (0.6 + PLAYER_RADIUS),
      ]);
    }
  }
}

// 2. Precompute colliders for all intersection traffic light masts
for (const corner of signalCorners) {
  STATIC_CIRCLES.push([corner.x, corner.z, 0.22 + PLAYER_RADIUS]);
}

// 3. Dynamic registry for sidewalk storefront props (scooters, signboards, planters, etc.)
const dynamicPropBoxes = new Map<string, BoxCollider[]>();
const templateLocalBoxesCache = new WeakMap<Object3D, Box3[]>();
const _tmpBox = new Box3();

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
  if (boxes.length > 0) {
    dynamicPropBoxes.set(key, boxes);
  }
}

export function unregisterExteriorPropColliders(key: string): void {
  dynamicPropBoxes.delete(key);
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
  const scratchParent = new Object3D();
  const boxes: BoxCollider[] = [];
  const localBoxes = getTemplateLocalBoxes(templateScene);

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

  if (boxes.length > 0) {
    dynamicPropBoxes.set(key, boxes);
  }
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
 * Checks whether moving from (fromX, fromZ) to (toX, toZ) is clear of all
 * street props, traffic light poles, storefront sidewalk props, GrabBikes,
 * and other online players. Includes anti-stuck escape if already overlapping.
 */
export function worldObjectsClear(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  sceneCode: string,
  isOutdoor: boolean,
): boolean {
  if (isOutdoor) {
    for (let i = 0; i < STATIC_CIRCLES.length; i++) {
      const c = STATIC_CIRCLES[i];
      if (hitCircle(toX, toZ, c)) {
        // Allow escaping if already stuck inside this circle
        if (hitCircle(fromX, fromZ, c)) {
          const prevD2 = (fromX - c[0]) ** 2 + (fromZ - c[1]) ** 2;
          const nextD2 = (toX - c[0]) ** 2 + (toZ - c[1]) ** 2;
          if (nextD2 > prevD2) continue;
        }
        return false;
      }
    }

    for (let i = 0; i < STATIC_BOXES.length; i++) {
      const b = STATIC_BOXES[i];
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
        return false;
      }
    }

    for (const boxes of dynamicPropBoxes.values()) {
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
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
      return false;
    }
  }

  return true;
}

/** Point-only check (used for spawn / reconciliation validation). */
export function pointClearOfStreetObjects(x: number, z: number): boolean {
  for (let i = 0; i < STATIC_CIRCLES.length; i++) {
    if (hitCircle(x, z, STATIC_CIRCLES[i])) return false;
  }
  for (let i = 0; i < STATIC_BOXES.length; i++) {
    if (hitBox(x, z, STATIC_BOXES[i])) return false;
  }
  for (const boxes of dynamicPropBoxes.values()) {
    for (let i = 0; i < boxes.length; i++) {
      if (hitBox(x, z, boxes[i])) return false;
    }
  }
  return true;
}
