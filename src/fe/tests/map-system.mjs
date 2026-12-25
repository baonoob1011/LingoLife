import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "vite";

const [{ output: coordOut }] = await build({
  logLevel: "silent",
  build: {
    write: false,
    lib: {
      entry: "src/engine/map/MapCoordinateService.ts",
      formats: ["es"],
    },
  },
});
const {
  getWorldBounds,
  worldToMap,
  mapToWorld,
  getPlayerMapPosition,
  getBuildingEntrancePosition,
} = await import(
  "data:text/javascript;base64," +
    Buffer.from(coordOut[0].code).toString("base64")
);

const [{ output: navOut }] = await build({
  logLevel: "silent",
  build: {
    write: false,
    lib: {
      entry: "src/engine/map/MapNavigationService.ts",
      formats: ["es"],
    },
  },
});
const { computePedestrianRoute } = await import(
  "data:text/javascript;base64," +
    Buffer.from(navOut[0].code).toString("base64")
);

test("worldToMap and mapToWorld are exact inverses across city bounds and corners", () => {
  const wb = getWorldBounds();
  assert.ok(wb.span >= wb.width && wb.span >= wb.depth);
  assert.equal(wb.orthoMaxX - wb.orthoMinX, wb.orthoMaxZ - wb.orthoMinZ);

  const samples = [
    [wb.centerX, wb.centerZ],
    [wb.minX, wb.minZ],
    [wb.maxX, wb.minZ],
    [wb.minX, wb.maxZ],
    [wb.maxX, wb.maxZ],
  ];
  for (const [x, z] of samples) {
    const pt = worldToMap(x, z, 2048, wb);
    assert.ok(pt.u >= 0 && pt.u <= 2048, `u out of bounds: ${pt.u}`);
    assert.ok(pt.v >= 0 && pt.v <= 2048, `v out of bounds: ${pt.v}`);
    const back = mapToWorld(pt.u, pt.v, 2048, wb);
    assert.ok(Math.abs(back.x - x) < 1e-6);
    assert.ok(Math.abs(back.z - z) < 1e-6);
  }
});

test("player heading maps Three.js yaw to compass degrees cleanly", () => {
  const wb = getWorldBounds();
  assert.equal(
    Math.round(getPlayerMapPosition(0, 0, 0, 1000, wb).headingDeg),
    0,
  );
  assert.equal(
    Math.round(getPlayerMapPosition(0, 0, -Math.PI / 2, 1000, wb).headingDeg),
    90,
  );
  assert.equal(
    Math.round(getPlayerMapPosition(0, 0, Math.PI / 2, 1000, wb).headingDeg),
    270,
  );
});

test("building entrance positions resolve inside unified map bounds", () => {
  const wb = getWorldBounds();
  for (const id of [
    "cafe",
    "bakery",
    "market",
    "pharmacy",
    "union-bank",
    "police-station",
    "hotel",
    "gym",
    "public-park",
  ]) {
    const pos = getBuildingEntrancePosition(id, 1000, wb);
    assert.ok(pos, `Missing entrance for ${id}`);
    assert.ok(pos.u > 0 && pos.u < 1000);
    assert.ok(pos.v > 0 && pos.v < 1000);
  }
});

test("A* pedestrian navigation routes cleanly along sidewalks to city buildings", () => {
  const wb = getWorldBounds();
  const origin = { x: 0, z: -1 };
  for (const id of ["bakery", "pharmacy", "hotel", "gym", "police-station"]) {
    const dest = getBuildingEntrancePosition(id, 1000, wb);
    const nav = computePedestrianRoute(origin, { x: dest.x, z: dest.z });
    assert.ok(nav.points.length >= 3, `Short route for ${id}`);
    assert.ok(nav.totalMeters > 5, `Zero meters for ${id}`);
    assert.equal(nav.arrived, false);
  }
  const near = computePedestrianRoute(origin, { x: 0.5, z: -1 });
  assert.equal(near.arrived, true);
});

test("unified world bounds include the full South District (Cathedral & Jardin Royal Park)", () => {
  const wb = getWorldBounds();
  assert.ok(wb.maxZ >= 69.5, `Expected maxZ >= 69.5, got ${wb.maxZ}`);
  assert.ok(
    wb.orthoMaxZ > 70,
    `Expected orthoMaxZ > 70 to frame South balustrade, got ${wb.orthoMaxZ}`,
  );

  const southLandmarks = [
    ["St. Maple Cathedral", 0, 28.6],
    ["Jardin Royal Swan Lake", 47.6, 28.6],
    ["Versailles Rose Garden", 47.6, 44.8],
    ["La Victoire Monument", 47.6, 63.4],
    ["South Park Balustrade", 47.6, 68.0],
  ];
  for (const [label, x, z] of southLandmarks) {
    const pt = worldToMap(x, z, 1000, wb);
    assert.ok(
      pt.u > 0 && pt.u < 1000 && pt.v > 0 && pt.v < 1000,
      `${label} mapped outside [0..1000]: (${pt.u.toFixed(1)}, ${pt.v.toFixed(1)})`,
    );
    const back = mapToWorld(pt.u, pt.v, 1000, wb);
    assert.ok(Math.abs(back.x - x) < 1e-6);
    assert.ok(Math.abs(back.z - z) < 1e-6);
  }
});
