import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { build } from "vite";
const [{ output }] = await build({
  logLevel: "silent",
  build: {
    write: false,
    lib: { entry: "src/engine/world.ts", formats: ["es"] },
  },
});
const { chunks, markers, clear, nearby, onMap } = await import(
  "data:text/javascript;base64," +
    Buffer.from(output[0].code).toString("base64")
);
test("engine imports only technical modules", () => {
  for (const file of readdirSync("src/engine", { recursive: true }).filter(
    (name) => /\.tsx?$/.test(name),
  ))
    assert.doesNotMatch(
      readFileSync("src/engine/" + file, "utf8"),
      /from ["'][^"']*(pages|features|app|infrastructure)\//,
    );
});
test("doors clear and counter solid", () => {
  const doors = markers.filter((m) => m.objectId.startsWith("DOOR_"));
  assert.equal(doors.length, 6);
  for (const {
    position: [x, , z],
  } of doors) {
    for (let d = -1; d <= 1; d += 0.1) assert.ok(clear(x, z + d));
    assert.ok(!clear(x + 2, z));
  }
  const cafe = doors.find((m) => m.locationId === "cafe").position[0];
  assert.ok(!clear(cafe, -13));
  assert.ok(clear(19, 0));
  assert.ok(!clear(264, 0));
  assert.equal(nearby(cafe, -12), "Coffee machine");
  assert.equal(nearby(0, 0), "");
});
test("unique markers and valid chunk headers", () => {
  assert.equal(new Set(markers.map((m) => m.objectId)).size, markers.length);
  for (const c of chunks) {
    const b = readFileSync("public" + c.assetPath);
    assert.equal(b.readUInt32LE(8), b.length);
    assert.equal(b.toString("ascii", 0, 4), "glTF");
    const g = JSON.parse(b.toString("utf8", 20, 20 + b.readUInt32LE(12)));
    assert.ok(!g.nodes.some((n) => n.name === "Cube"));
    assert.equal(
      g.meshes
        .flatMap((m) => m.primitives)
        .reduce((n, p) => n + g.accessors[p.indices].count / 3, 0),
      c.triangles,
    );
  }
});
test("player and walker footprints can enter and leave all 35 addresses", () => {
  const catalog = JSON.parse(
    readFileSync("public/assets/3d/city/index.json", "utf8"),
  );
  for (const f of catalog.footprints) {
    const center = catalog.cells.find((c) => c.id === f.cell);
    const pavement = center.z + f.side * catalog.grid.crossing;
    const inside = f.z + f.side;
    for (let i = 0; i <= 50; i++)
      assert.ok(clear(f.x, pavement + ((inside - pavement) * i) / 50), f.id);
  }
});
test("Each outward street has a continuation beyond the playable collider", () => {
  const load = (path) => JSON.parse(readFileSync("public/assets/3d/" + path));
  const county = load("environment/county.json"),
    city = load("city/index.json");
  assert.deepEqual(county.bounds, city.bounds);
  const [l, n, r, s] = city.bounds;
  const exits = new Set(
    county.connections.map(({ origin, direction, length }) => {
      const [x, z] = origin,
        [dx, dz] = direction;
      assert.ok(length > city.grid.width);
      assert.ok(!onMap(x + dx, z + dz) && !clear(x + dx, z + dz));
      return [x, z, dx, dz].join();
    }),
  );
  for (const { x, z } of city.nodes) {
    if (x === l || x === r)
      assert.ok(exits.has([x, z, x === l ? -1 : 1, 0].join()));
    if (z === 0 || z === n + city.grid.depth / 2)
      assert.ok(exits.has([x, z === 0 ? s : n, 0, z === 0 ? 1 : -1].join()));
  }
  assert.equal(exits.size, 10);
  for (const x of [l, l + 0.27, r - 0.27, r, NaN, Infinity])
    assert.ok(!onMap(x, 0));
  assert.ok(onMap(0, 0));
  const bytes = readFileSync("public/assets/3d/environment/County.glb");
  const gltf = JSON.parse(
    bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)),
  );
  for (const name of [
    "Extensions",
    "Foothills",
    "Maple near",
    "Maple distant",
    "Office lights",
    "Lanterns",
  ])
    assert.ok(gltf.nodes.some((node) => node.name === name));
});
