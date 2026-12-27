import test from "node:test";
import assert from "node:assert/strict";
import { build } from "vite";
import {
  BoxGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
} from "three";

async function loadTsModule(entry) {
  const [{ output }] = await build({
    logLevel: "silent",
    build: {
      write: false,
      lib: { entry, formats: ["es"] },
    },
  });
  return import(
    "data:text/javascript;base64," +
      Buffer.from(output[0].code).toString("base64")
  );
}

const {
  DEFAULT_SPATIAL_CELL_SIZE,
  WorldSpatialIndex,
  cellCoord,
  computeRotatedWorldAabb,
  distanceSqPointToAabbXZ,
} = await loadTsModule("src/engine/spatial/WorldSpatialIndex.ts");

const {
  projectedAabbSizePx,
  selectBuildingLod,
} = await loadTsModule("src/engine/spatial/BuildingLod.ts");

const {
  entrance,
  findEntranceWithinRadius,
  outside,
  portals,
} = await loadTsModule("src/engine/buildings.ts");

const {
  sweptMoveValid,
  worldObjectsClear,
} = await loadTsModule("src/engine/worldColliders.ts");

const {
  beginCaptureVisibilityOverride,
  endCaptureVisibilityOverride,
  evaluateWorldCulling,
  registerStaticWorldObject,
  spatialCullingStats,
  unregisterStaticWorldObject,
} = await loadTsModule("src/engine/spatial/VisibilityRegistry.ts");
const { batchStaticMeshesInGroup } = await loadTsModule(
  "src/engine/spatial/StaticMeshBatcher.tsx",
);
const { partitionSpatialInstances } = await loadTsModule(
  "src/engine/spatial/SpatialInstancePartition.ts",
);
const { selectFoliageLod } = await loadTsModule(
  "src/engine/spatial/FoliageLod.ts",
);
const { cosmeticUpdateInterval, shouldUpdateCosmetic } = await loadTsModule(
  "src/engine/spatial/CosmeticAnimationBudget.ts",
);

test("spatial instance partitions use floor at negative boundaries and preserve every instance", () => {
  const items = [
    { x: -0.1, z: 0 },
    { x: 0, z: 0 },
    { x: 15.9, z: 0 },
    { x: 16, z: 0 },
  ];
  for (const size of [16, 32, 64]) {
    const chunks = partitionSpatialInstances(items, size);
    assert.equal(
      chunks.reduce((sum, chunk) => sum + chunk.items.length, 0),
      items.length,
    );
    assert.equal(
      new Set(chunks.flatMap((chunk) => chunk.items)).size,
      items.length,
    );
    assert.equal(
      chunks.find((chunk) => chunk.items.includes(items[0])).key,
      "-1:0",
    );
  }
  assert.throws(() => partitionSpatialInstances(items, 0), RangeError);
});

test("foliage LOD retains detail near bounds and applies hysteresis", () => {
  assert.equal(selectFoliageLod(0, 200, 0), 0);
  assert.equal(selectFoliageLod(40 * 40, 70, 0), 1);
  assert.equal(selectFoliageLod(90 * 90, 20, 1), 2);
  assert.equal(selectFoliageLod(57 * 57, 30, 1), 1);
});

test("cosmetic animation cadence is time based and keeps nearby updates", () => {
  assert.equal(cosmeticUpdateInterval(0), 0);
  assert.equal(shouldUpdateCosmetic(1.01, 1, 30 * 30), false);
  assert.equal(shouldUpdateCosmetic(1.06, 1, 30 * 30), true);
  assert.equal(shouldUpdateCosmetic(1.13, 1, 80 * 80), true);
});

test("spatial static batching keeps crossing and transparent meshes independent", () => {
  const root = new Group();
  const layer = new Group();
  root.add(layer);
  const geometry = new BoxGeometry(1, 1, 1);
  const opaque = new MeshBasicMaterial();
  const transparent = new MeshBasicMaterial({
    transparent: true,
    opacity: 0.5,
  });
  const nearA = new Mesh(geometry, opaque);
  nearA.position.set(2, 0, 2);
  const nearB = new Mesh(geometry, opaque);
  nearB.position.set(3, 0, 2);
  const crossing = new Mesh(new BoxGeometry(20, 1, 1), opaque);
  crossing.position.set(16, 0, 2);
  const glass = new Mesh(geometry, transparent);
  glass.position.set(4, 0, 2);
  root.add(nearA, nearB, crossing, glass);
  const handle = batchStaticMeshesInGroup(root, layer, 16);
  try {
    assert.equal(handle.sourceMeshCount, 2);
    assert.equal(handle.mergedMeshCount, 1);
    assert.equal(crossing.visible, true);
    assert.equal(glass.visible, true);
  } finally {
    handle.dispose();
    geometry.dispose();
    crossing.geometry.dispose();
    opaque.dispose();
    transparent.dispose();
  }
});

test("WorldSpatialIndex uses Math.floor for negative coordinates and deduplicates multi-cell objects", () => {
  assert.equal(DEFAULT_SPATIAL_CELL_SIZE, 32);
  assert.equal(cellCoord(-0.1, 32), -1);
  assert.equal(cellCoord(-32.0, 32), -1);
  assert.equal(cellCoord(-32.1, 32), -2);
  assert.equal(cellCoord(0, 32), 0);
  assert.equal(cellCoord(31.9, 32), 0);
  assert.equal(cellCoord(32.0, 32), 1);

  const index = new WorldSpatialIndex(32);
  const largeBuilding = {
    id: "large-multi-cell",
    aabb: { minX: -40, minY: 0, minZ: -40, maxX: 10, maxY: 12, maxZ: 10 },
    cells: [],
  };
  const farObject = {
    id: "far-east",
    aabb: { minX: 180, minY: 0, minZ: 180, maxX: 190, maxY: 5, maxZ: 190 },
    cells: [],
  };

  index.insert(largeBuilding);
  index.insert(farObject);

  // Spans X cells [-2, -1, 0] x Z cells [-2, -1, 0] = 9 cells
  assert.equal(largeBuilding.cells.length, 9);

  const out = new Set();
  index.queryRadius(-10, -10, 65, out);
  assert.equal(out.size, 1);
  assert.equal(out.has(largeBuilding), true);
  assert.equal(out.has(farObject), false);

  // Removing cleans up empty cells
  index.remove("large-multi-cell");
  index.remove("far-east");
  assert.equal(index.itemCount, 0);
  assert.equal(index.cellCount, 0);
});

test("distanceSqPointToAabbXZ measures distance to AABB boundary rather than object center", () => {
  const aabb = { minX: -20, minY: 0, minZ: 10, maxX: 20, maxY: 10, maxZ: 20 };
  // Inside AABB footprint => 0
  assert.equal(distanceSqPointToAabbXZ(0, 15, aabb), 0);
  // 5m in front of minZ edge (even though center is 10m away)
  assert.equal(distanceSqPointToAabbXZ(0, 5, aabb), 25);
  // Diagonal corner (3m X, 4m Z => 25)
  assert.equal(distanceSqPointToAabbXZ(23, 24, aabb), 25);
});

test("VisibilityRegistry applies distance hysteresis, 360° frustum culling, and safe minimap capture override", () => {
  const geo = new BoxGeometry(4, 4, 4);
  const mat = new MeshBasicMaterial();
  const northObj = new Mesh(geo, mat);
  northObj.position.set(0, 2, -30); // In front when looking -Z (yaw = 0)
  const southObj = new Mesh(geo, mat);
  southObj.position.set(0, 2, 30); // Behind when looking -Z
  const edgeObj = new Mesh(geo, mat);
  edgeObj.position.set(0, 2, -70); // Between enter (65m) and exit (75m) for Medium preset

  registerStaticWorldObject("test:north", northObj, "building", {
    shadowCaster: false,
  });
  registerStaticWorldObject("test:south", southObj, "building", {
    shadowCaster: false,
  });
  registerStaticWorldObject("test:edge", edgeObj, "building", {
    shadowCaster: false,
  });

  try {
    const cam = new PerspectiveCamera(70, 16 / 9, 0.1, 300);
    cam.position.set(0, 1.62, 0);
    cam.lookAt(0, 1.62, -10);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);

    // Medium preset: enter = 65m, exit = 75m
    evaluateWorldCulling(0, 0, cam, 1);
    assert.equal(northObj.visible, true);
    assert.equal(southObj.visible, false); // Behind camera => frustum culled
    assert.equal(edgeObj.visible, true); // Starts insideDistance=true, dist=68m <= 75m exit
    assert.ok(spatialCullingStats.frustumCulled >= 1);

    // Rotate 180° to face +Z => southObj becomes visible, northObj frustum-culled
    cam.lookAt(0, 1.62, 10);
    cam.updateMatrixWorld(true);
    evaluateWorldCulling(0, 0, cam, 1);
    assert.equal(southObj.visible, true);
    assert.equal(northObj.visible, false);

    // Move player & camera away so edgeObj exits hysteresis (>75m), then move back to 70m (still culled until <=65m)
    cam.position.set(0, 1.62, 20);
    cam.lookAt(0, 1.62, -10);
    cam.updateMatrixWorld(true);
    evaluateWorldCulling(0, 20, cam, 1); // edgeObj minZ=-72..maxZ=-68 => dist=88m > 75m => culled
    assert.equal(edgeObj.visible, false);
    cam.position.set(0, 1.62, 0);
    cam.lookAt(0, 1.62, -10);
    cam.updateMatrixWorld(true);
    evaluateWorldCulling(0, 0, cam, 1); // dist=68m > 65m enter => stays culled (hysteresis!)
    assert.equal(edgeObj.visible, false);

    // Capture override forces all objects visible and restores exact pre-capture state
    beginCaptureVisibilityOverride();
    assert.equal(edgeObj.visible, true);
    assert.equal(southObj.visible, true);
    endCaptureVisibilityOverride();
    assert.equal(edgeObj.visible, false);
  } finally {
    unregisterStaticWorldObject("test:north");
    unregisterStaticWorldObject("test:south");
    unregisterStaticWorldObject("test:edge");
    geo.dispose();
    mat.dispose();
  }
});

test("StaticMeshBatcher merges identical-material static meshes, skips dynamic/instanced, and restores cleanly", () => {
  const root = new Group();
  const mergedLayer = new Group();
  const geo = new BoxGeometry(1, 1, 1);
  const matA = new MeshBasicMaterial({ color: 0xffffff });
  const matB = new MeshBasicMaterial({ color: 0x00ff00 });

  const s1 = new Mesh(geo, matA);
  s1.position.set(1, 0, 0);
  const s2 = new Mesh(geo, matA);
  s2.position.set(3, 0, 0);
  const s3 = new Mesh(geo, matA);
  s3.position.set(5, 0, 0);
  const dyn = new Mesh(geo, matA);
  dyn.userData.dynamic = true;
  const uniqueMat = new Mesh(geo, matB);
  const inst = new InstancedMesh(geo, matA, 2);

  root.add(s1, s2, s3, dyn, uniqueMat, inst, mergedLayer);

  const res = batchStaticMeshesInGroup(root, mergedLayer);
  assert.equal(res.sourceMeshCount, 3);
  assert.equal(res.mergedMeshCount, 1);
  assert.equal(s1.visible, false);
  assert.equal(s2.visible, false);
  assert.equal(s3.visible, false);
  assert.equal(dyn.visible, true);
  assert.equal(uniqueMat.visible, true);
  assert.equal(inst.visible, true);
  assert.equal(mergedLayer.children.length, 1);

  res.dispose();
  assert.equal(s1.visible, true);
  assert.equal(s2.visible, true);
  assert.equal(s3.visible, true);
  assert.equal(mergedLayer.children.length, 0);

  geo.dispose();
  matA.dispose();
  matB.dispose();
});

test("computeRotatedWorldAabb accounts for rotation and scale on negative coordinates", () => {
  // 20m x 6m building rotated 90 degrees => world extents swap to 6m x 20m
  const rotated = computeRotatedWorldAabb(-48, 0, -64, 10, 8, 3, Math.PI / 2, 1, 1, 1);
  assert.ok(Math.abs(rotated.minX - -51) < 1e-6);
  assert.ok(Math.abs(rotated.maxX - -45) < 1e-6);
  assert.ok(Math.abs(rotated.minZ - -74) < 1e-6);
  assert.ok(Math.abs(rotated.maxZ - -54) < 1e-6);

  // 45-degree rotation expands both X and Z extents by (hx + hz) * sqrt(2)/2
  const diag = computeRotatedWorldAabb(0, 0, 0, 10, 10, 4, Math.PI / 4, 2, 1, 1);
  const expectedExt = (20 + 4) * Math.SQRT1_2;
  assert.ok(Math.abs(diag.maxX - expectedExt) < 1e-6);
  assert.ok(Math.abs(diag.maxZ - expectedExt) < 1e-6);
});

test("large building crossing cells remains visible when player stands near boundary far from center", () => {
  const geo = new BoxGeometry(80, 14, 80); // Large 80x80m landmark spanning 9+ cells
  const mat = new MeshBasicMaterial();
  const landmark = new Mesh(geo, mat);
  landmark.position.set(100, 7, 0); // minX=60..maxX=140, center=100

  registerStaticWorldObject("test:large-landmark", landmark, "building", {
    shadowCaster: false,
  });

  try {
    const cam = new PerspectiveCamera(70, 16 / 9, 0.1, 300);
    // Player at x=10 is 90m from center (beyond Low 50m), but only 50m from minX=60 boundary!
    cam.position.set(10, 1.62, 0);
    cam.lookAt(60, 1.62, 0);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);

    evaluateWorldCulling(10, 0, cam, 0); // Low preset: renderDistance = 50m
    assert.equal(landmark.visible, true);
  } finally {
    unregisterStaticWorldObject("test:large-landmark");
    geo.dispose();
    mat.dispose();
  }
});

test("camera outside player cell keeps camera-visible buildings rendered", () => {
  const geo = new BoxGeometry(6, 6, 6);
  const mat = new MeshBasicMaterial();
  const westShop = new Mesh(geo, mat);
  // Placed at x = -72 (minX=-75, maxX=-69): 69m from player at x=0 (> 65m enter),
  // but only 59m from camera at x=-10 (different 32m cell: -1 vs 0)!
  westShop.position.set(-72, 3, 0);

  registerStaticWorldObject("test:cam-cell-shop", westShop, "building", {
    shadowCaster: false,
  });

  try {
    const cam = new PerspectiveCamera(70, 16 / 9, 0.1, 300);
    // First cull it from far away so insideDistance starts false
    cam.position.set(200, 1.62, 0);
    cam.lookAt(210, 1.62, 0);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    evaluateWorldCulling(200, 0, cam, 1);
    assert.equal(westShop.visible, false);

    // Now player is in cell 0 (x=0), camera is in cell -1 (x=-10) looking toward westShop
    cam.position.set(-10, 1.62, 0);
    cam.lookAt(-72, 3, 0);
    cam.updateMatrixWorld(true);
    evaluateWorldCulling(0, 0, cam, 1); // Medium preset enter=65m
    assert.equal(westShop.visible, true);
  } finally {
    unregisterStaticWorldObject("test:cam-cell-shop");
    geo.dispose();
    mat.dispose();
  }
});

test("building LOD applies screen size and distance hysteresis without thrashing", () => {
  const aabb = { minX: -5, minY: 0, minZ: -5, maxX: 5, maxY: 6, maxZ: 5 };
  const projScale = 514; // ~720p @ 70deg FOV
  // Close => Near (0)
  assert.equal(
    selectBuildingLod(10 * 10, projectedAabbSizePx(aabb, 10, projScale), 0),
    0,
  );
  // Mid distance (40m, small projected px) => switches Near -> Medium (1)
  assert.equal(selectBuildingLod(40 * 40, 100, 0), 1);
  // Moving back inside hysteresis band (25m is between 22m and 28m) => stays Medium (1)
  assert.equal(selectBuildingLod(25 * 25, 130, 1), 1);
  // Crossing mediumToNearDist (20m <= 22m) => returns to Near (0)
  assert.equal(selectBuildingLod(20 * 20, 130, 1), 0);
  // Far distance (80m, small projected px) => switches to Far (2)
  assert.equal(selectBuildingLod(80 * 80, 30, 1), 2);
  // Hysteresis band between Far (70m) and Medium (58m) => stays Far (2)
  assert.equal(selectBuildingLod(64 * 64, 40, 2), 2);
  // Large landmark still big on screen at 80m => stays Near/Medium, never drops to Far
  assert.equal(selectBuildingLod(80 * 80, 160, 0), 0);
});

test("sweptMoveValid prevents tunneling through thin obstacles during fast movement", () => {
  // Thin wall at x in [5.0, 5.2]
  const wallClear = (x) => !(x >= 5.0 && x <= 5.2);
  // Naive endpoint check at x=6.0 would say true, but sweptMoveValid catches x=5.0..5.2!
  assert.equal(wallClear(6.0), true);
  assert.equal(sweptMoveValid(4.0, 0, 6.0, 0, wallClear, 0.24), false);
  // Clear segment passes
  assert.equal(sweptMoveValid(0.0, 0, 3.0, 0, wallClear, 0.24), true);
});

test("building entrances resolve via spatial hash and distanceSquared <= triggerRadius²", () => {
  assert.ok(portals.length > 0);
  const sample = portals[0];
  const [ex, ez] = sample.entrancePortal;
  // Exact doorway point matches both entrance() and radial lookup
  assert.equal(entrance(ex, ez)?.id, sample.id);
  assert.equal(findEntranceWithinRadius(ex + 0.5, ez, 1.6)?.id, sample.id);
  // Just outside radius returns undefined
  assert.equal(findEntranceWithinRadius(ex + 1000, ez + 1000, 1.6), undefined);
});

test("collision remains active even when a building mesh is culled outside camera view", () => {
  const sample = portals[0];
  const midZ = (sample.z + sample.rear) * 0.5;
  const geo = new BoxGeometry(sample.width, 8, Math.abs(sample.rear - sample.z));
  const mat = new MeshBasicMaterial();
  const buildingMesh = new Mesh(geo, mat);
  buildingMesh.position.set(sample.x, 4, midZ);

  registerStaticWorldObject("test:culled-collider-building", buildingMesh, "building", {
    shadowCaster: false,
  });

  try {
    const cam = new PerspectiveCamera(70, 16 / 9, 0.1, 300);
    // Look far away in the opposite direction so the building mesh is completely culled
    cam.position.set(sample.x + 200, 1.62, midZ + 200);
    cam.lookAt(sample.x + 300, 1.62, midZ + 300);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    evaluateWorldCulling(sample.x + 200, midZ + 200, cam, 0);
    assert.equal(buildingMesh.visible, false);

    // Building footprint collision MUST still reject positions inside the building!
    assert.equal(outside(sample.x, midZ), false);
    // Street object collision query also remains active regardless of camera visibility
    assert.equal(
      typeof worldObjectsClear(sample.x, sample.z, sample.x + 0.1, sample.z, "maple-street", true),
      "boolean",
    );
  } finally {
    unregisterStaticWorldObject("test:culled-collider-building");
    geo.dispose();
    mat.dispose();
  }
});
