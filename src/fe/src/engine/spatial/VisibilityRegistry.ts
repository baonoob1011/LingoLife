import {
  Box3,
  Frustum,
  Matrix4,
  PerspectiveCamera,
  Sphere,
  Vector3,
  type Camera,
  type Object3D,
} from "three";
import {
  DEFAULT_SPATIAL_CELL_SIZE,
  WorldSpatialIndex,
  distanceSqPointToAabbXZ,
} from "./WorldSpatialIndex";
import {
  projectedAabbSizePx,
  selectBuildingLod,
  type BuildingLodLevel,
} from "./BuildingLod";
import {
  getRenderQualityPreset,
  type CullingStats,
  type RenderQualityPreset,
  type SpatialCategory,
  type SpatialObjectEntry,
} from "./spatialTypes";

const _projScreenMatrix = new Matrix4();
const _frustum = new Frustum();
const _sphere = new Sphere(new Vector3(), 1);
const _candidates = new Set<SpatialObjectEntry>();

const spatialIndex = new WorldSpatialIndex<SpatialObjectEntry>(
  DEFAULT_SPATIAL_CELL_SIZE,
);
const entries = new Map<string, SpatialObjectEntry>();
const currentlyVisible = new Set<SpatialObjectEntry>();
const insideDistanceSet = new Set<SpatialObjectEntry>();
const savedVisibilityForCapture = new Map<string, boolean>();

let captureOverrideDepth = 0;
let frustumReady = false;
let activePreset: RenderQualityPreset = getRenderQualityPreset(1);
let registryVersion = 0;
let lastEvalVersion = -1;
let lastEvalQuality = -1;
let lastEvalPlayerX = Infinity;
let lastEvalPlayerZ = Infinity;
let lastCamPosX = Infinity;
let lastCamPosY = Infinity;
let lastCamPosZ = Infinity;
let lastCamQuatX = Infinity;
let lastCamQuatY = Infinity;
let lastCamQuatZ = Infinity;
let lastCamQuatW = Infinity;

export const spatialCullingStats: CullingStats = {
  totalStatic: 0,
  candidates: 0,
  visible: 0,
  distanceCulled: 0,
  frustumCulled: 0,
  lodNear: 0,
  lodMedium: 0,
  lodFar: 0,
  lastCullingTimeMs: 0,
  renderDistance: activePreset.renderDistance,
  hysteresis: activePreset.hysteresis,
  cellSize: DEFAULT_SPATIAL_CELL_SIZE,
  gridCells: 0,
  captureOverride: false,
};

function setEntryVisibility(entry: SpatialObjectEntry, next: boolean): void {
  if (entry.visible === next && entry.object.visible === next) return;
  entry.visible = next;
  entry.object.visible = next;
  if (next) currentlyVisible.add(entry);
  else currentlyVisible.delete(entry);
}

/**
 * Computes world-space AABB once and registers a static outdoor 3D object
 * into the runtime RAM Spatial Hash Grid.
 */
export function registerStaticWorldObject(
  id: string,
  object: Object3D,
  category: SpatialCategory,
  options?: { shadowCaster?: boolean; detailMaxDistance?: number },
): void {
  if (entries.has(id)) {
    unregisterStaticWorldObject(id);
  }
  object.updateWorldMatrix(true, true);
  const box3 = new Box3().setFromObject(object);
  if (box3.isEmpty()) return;

  const entry: SpatialObjectEntry = {
    id,
    object,
    box3,
    aabb: {
      minX: box3.min.x,
      minY: box3.min.y,
      minZ: box3.min.z,
      maxX: box3.max.x,
      maxY: box3.max.y,
      maxZ: box3.max.z,
    },
    category,
    shadowCaster: options?.shadowCaster ?? true,
    cells: [],
    visible: object.visible,
    insideDistance: true,
    lodLevel: 0,
    detailMaxDistance: options?.detailMaxDistance,
  };

  entries.set(id, entry);
  spatialIndex.insert(entry);
  if (entry.visible) currentlyVisible.add(entry);
  insideDistanceSet.add(entry);
  registryVersion += 1;
  spatialCullingStats.totalStatic = entries.size;
  spatialCullingStats.gridCells = spatialIndex.cellCount;
}

export function unregisterStaticWorldObject(id: string): void {
  const existing = entries.get(id);
  if (!existing) return;
  spatialIndex.remove(id);
  entries.delete(id);
  currentlyVisible.delete(existing);
  insideDistanceSet.delete(existing);
  savedVisibilityForCapture.delete(id);
  registryVersion += 1;
  spatialCullingStats.totalStatic = entries.size;
  spatialCullingStats.gridCells = spatialIndex.cellCount;
}

/**
 * Temporarily reveals all static world objects during offscreen minimap capture
 * so the top-down map always sees the entire city. Always pair with
 * `endCaptureVisibilityOverride()` in a `finally` block.
 */
export function beginCaptureVisibilityOverride(): void {
  captureOverrideDepth += 1;
  spatialCullingStats.captureOverride = true;
  if (captureOverrideDepth > 1) return;
  savedVisibilityForCapture.clear();
  for (const entry of entries.values()) {
    savedVisibilityForCapture.set(entry.id, entry.object.visible);
    if (!entry.object.visible) {
      entry.object.visible = true;
    }
  }
}

export function endCaptureVisibilityOverride(): void {
  if (captureOverrideDepth <= 0) return;
  captureOverrideDepth -= 1;
  if (captureOverrideDepth > 0) return;
  spatialCullingStats.captureOverride = false;
  for (const entry of entries.values()) {
    const prev = savedVisibilityForCapture.get(entry.id);
    if (prev !== undefined && entry.object.visible !== prev) {
      entry.object.visible = prev;
    }
  }
  savedVisibilityForCapture.clear();
  registryVersion += 1;
}

export function isCaptureOverrideActive(): boolean {
  return captureOverrideDepth > 0;
}

export function getActiveRenderPreset(): RenderQualityPreset {
  return activePreset;
}

/**
 * Tests a dynamic entity (vehicle, NPC) against the centralized per-frame camera frustum
 * and dynamic render distance. Does NOT stop entity simulation or collision.
 */
export function isDynamicObjectVisible(
  x: number,
  y: number,
  z: number,
  boundingRadius: number,
  playerX: number,
  playerZ: number,
): boolean {
  if (captureOverrideDepth > 0) return true;
  const dx = x - playerX;
  const dz = z - playerZ;
  const maxDist = activePreset.dynamicDistance + boundingRadius;
  if (dx * dx + dz * dz > maxDist * maxDist) return false;
  // Keep very close entities visible so nearby shadows and 3rd-person surroundings never pop
  if (dx * dx + dz * dz <= 100) return true;
  if (!frustumReady) return true;
  _sphere.center.set(x, y, z);
  _sphere.radius = boundingRadius;
  return _frustum.intersectsSphere(_sphere);
}

/**
 * Centralized per-frame culling pass (called once per frame after Walk.tsx updates camera).
 * Queries static Spatial Hash Grid candidates around live player position, applies
 * point-to-AABB distance culling with hysteresis, then camera frustum culling.
 */
export function evaluateWorldCulling(
  playerX: number,
  playerZ: number,
  camera: Camera,
  quality: number,
): void {
  activePreset = getRenderQualityPreset(quality);
  spatialCullingStats.renderDistance = activePreset.renderDistance;
  spatialCullingStats.hysteresis = activePreset.hysteresis;

  if (captureOverrideDepth > 0) return;

  const cq = camera.quaternion;
  const cp = camera.position;
  if (
    lastEvalVersion === registryVersion &&
    lastEvalQuality === quality &&
    Math.abs(playerX - lastEvalPlayerX) < 0.01 &&
    Math.abs(playerZ - lastEvalPlayerZ) < 0.01 &&
    Math.abs(cp.x - lastCamPosX) < 0.01 &&
    Math.abs(cp.y - lastCamPosY) < 0.01 &&
    Math.abs(cp.z - lastCamPosZ) < 0.01 &&
    Math.abs(cq.x - lastCamQuatX) < 0.0005 &&
    Math.abs(cq.y - lastCamQuatY) < 0.0005 &&
    Math.abs(cq.z - lastCamQuatZ) < 0.0005 &&
    Math.abs(cq.w - lastCamQuatW) < 0.0005
  ) {
    return;
  }
  lastEvalVersion = registryVersion;
  lastEvalQuality = quality;
  lastEvalPlayerX = playerX;
  lastEvalPlayerZ = playerZ;
  lastCamPosX = cp.x;
  lastCamPosY = cp.y;
  lastCamPosZ = cp.z;
  lastCamQuatX = cq.x;
  lastCamQuatY = cq.y;
  lastCamQuatZ = cq.z;
  lastCamQuatW = cq.w;

  const startMs = typeof performance !== "undefined" ? performance.now() : 0;

  camera.updateMatrixWorld();
  _projScreenMatrix.multiplyMatrices(
    camera.projectionMatrix,
    camera.matrixWorldInverse,
  );
  _frustum.setFromProjectionMatrix(_projScreenMatrix);
  frustumReady = true;

  const viewportHeight =
    typeof window !== "undefined" && window.innerHeight > 0
      ? window.innerHeight
      : 720;
  const fovRad =
    camera instanceof PerspectiveCamera
      ? (camera.fov * Math.PI) / 180
      : (70 * Math.PI) / 180;
  const projScale = (viewportHeight * 0.5) / Math.tan(fovRad * 0.5);

  const enterDist = activePreset.renderDistance;
  const exitDist = activePreset.renderDistance + activePreset.hysteresis;
  const enterDistSq = enterDist * enterDist;
  const exitDistSq = exitDist * exitDist;
  const shadowSafeSq =
    activePreset.shadowSafeRadius * activePreset.shadowSafeRadius;

  // Query union of cells around both player and camera so an orbiting/detached
  // camera in an adjacent cell never drops visible buildings.
  spatialIndex.queryTwoRadii(
    playerX,
    playerZ,
    exitDist,
    cp.x,
    cp.z,
    exitDist,
    _candidates,
  );

  // Reset distance state & hide any object that fell outside the candidate cells
  for (const entry of insideDistanceSet) {
    if (!_candidates.has(entry)) {
      entry.insideDistance = false;
      entry.lodLevel = 2;
      insideDistanceSet.delete(entry);
      setEntryVisibility(entry, false);
    }
  }
  for (const entry of currentlyVisible) {
    if (!_candidates.has(entry)) {
      entry.insideDistance = false;
      entry.lodLevel = 2;
      insideDistanceSet.delete(entry);
      setEntryVisibility(entry, false);
    }
  }

  let visibleCount = 0;
  let distanceCulledCount = entries.size - _candidates.size;
  let frustumCulledCount = 0;
  let lodNearCount = 0;
  let lodMediumCount = 0;
  let lodFarCount = 0;

  for (const entry of _candidates) {
    const playerDistSq = distanceSqPointToAabbXZ(playerX, playerZ, entry.aabb);
    const camDistSq = distanceSqPointToAabbXZ(cp.x, cp.z, entry.aabb);
    const effectiveDistSq = playerDistSq < camDistSq ? playerDistSq : camDistSq;

    // Shop-window interior previews have a tighter detail distance (covered by
    // Entrances.tsx opaque backing beyond previewVisibilityDistance).
    const maxEnter =
      entry.detailMaxDistance !== undefined
        ? Math.min(enterDist, entry.detailMaxDistance)
        : enterDist;
    const maxExit =
      entry.detailMaxDistance !== undefined
        ? Math.min(exitDist, entry.detailMaxDistance + 4)
        : exitDist;
    const entryEnterSq =
      entry.detailMaxDistance !== undefined ? maxEnter * maxEnter : enterDistSq;
    const entryExitSq =
      entry.detailMaxDistance !== undefined ? maxExit * maxExit : exitDistSq;

    const withinDistance = entry.insideDistance
      ? effectiveDistSq <= entryExitSq
      : effectiveDistSq <= entryEnterSq;
    entry.insideDistance = withinDistance;
    if (withinDistance) insideDistanceSet.add(entry);
    else insideDistanceSet.delete(entry);

    if (!withinDistance) {
      distanceCulledCount += 1;
      entry.lodLevel = 2;
      setEntryVisibility(entry, false);
      continue;
    }

    const keepForNearbyShadow =
      entry.shadowCaster && effectiveDistSq <= shadowSafeSq;
    const inFrustum = keepForNearbyShadow || _frustum.intersectsBox(entry.box3);

    if (!inFrustum) {
      frustumCulledCount += 1;
      setEntryVisibility(entry, false);
      continue;
    }

    if (entry.category === "building" || entry.category === "landmark") {
      const camDist = Math.sqrt(camDistSq);
      const screenPx = projectedAabbSizePx(entry.aabb, camDist, projScale);
      const nextLod: BuildingLodLevel = selectBuildingLod(
        camDistSq,
        screenPx,
        entry.lodLevel,
      );
      entry.lodLevel = nextLod;
      if (nextLod === 0) lodNearCount += 1;
      else if (nextLod === 1) lodMediumCount += 1;
      else lodFarCount += 1;
    }

    visibleCount += 1;
    setEntryVisibility(entry, true);
  }

  spatialCullingStats.totalStatic = entries.size;
  spatialCullingStats.candidates = _candidates.size;
  spatialCullingStats.visible = visibleCount;
  spatialCullingStats.distanceCulled = distanceCulledCount;
  spatialCullingStats.frustumCulled = frustumCulledCount;
  spatialCullingStats.lodNear = lodNearCount;
  spatialCullingStats.lodMedium = lodMediumCount;
  spatialCullingStats.lodFar = lodFarCount;
  spatialCullingStats.lastCullingTimeMs =
    typeof performance !== "undefined" ? performance.now() - startMs : 0;
  spatialCullingStats.gridCells = spatialIndex.cellCount;

  if (typeof window !== "undefined") {
    const win = window as Window & { __SPATIAL_CULLING_STATS__?: CullingStats };
    if (win.__SPATIAL_CULLING_STATS__ !== spatialCullingStats) {
      win.__SPATIAL_CULLING_STATS__ = spatialCullingStats;
    }
  }
}
