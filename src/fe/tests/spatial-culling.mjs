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
  distanceSqPointToAabbXZ,
} = await loadTsModule("src/engine/spatial/WorldSpatialIndex.ts");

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

    // Move player away so edgeObj exits hysteresis (>75m), then move to 70m (still culled until <=65m)
    cam.lookAt(0, 1.62, -10);
    cam.updateMatrixWorld(true);
    evaluateWorldCulling(0, 20, cam, 1); // edgeObj minZ=-72..maxZ=-68 => dist=88m > 75m => culled
    assert.equal(edgeObj.visible, false);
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

