import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build } from "vite";
const [{ output }] = await build({
  logLevel: "silent",
  build: {
    write: false,
    lib: { entry: "src/engine/buildings.ts", formats: ["es"] },
  },
});
const { registry, portals, roomClear, entrance, outside } = await import(
  "data:text/javascript;base64," +
    Buffer.from(output[0].code).toString("base64")
);
test("Each footprint has its own room", () => {
  assert.equal(portals.length, registry.length);
  assert.equal(new Set(portals.map((b) => b.room.asset)).size, registry.length);
});
for (const b of portals)
  test(b.id + " entry, walls and two-way path", () => {
    const r = b.room;
    assert.equal(entrance(b.x, b.z - b.side), b);
    assert.equal(entrance(b.x, b.z - 2 * b.side), undefined);
    assert.ok(outside(b.x, b.z - b.side));
    assert.ok(!outside(b.x, b.z));
    assert.equal(
      readFileSync("public" + r.asset).toString("ascii", 0, 4),
      "glTF",
    );
    assert.ok(roomClear(r, ...r.spawn));
    assert.ok(!roomClear(r, ...r.staff));
    assert.ok(!roomClear(r, 0, 0));
    assert.ok(!roomClear(r, b.id === "market" ? 10 : 6, -4));
    for (const [a, c, d, e] of r.walls)
      assert.ok(!roomClear(r, (a + d) / 2, (c + e) / 2));
    for (let i = 0; i <= 100; i++)
      assert.ok(
        roomClear(r, 0, r.spawn[1] + ((r.talk[1] - r.spawn[1]) * i) / 100),
      );
  });
test("TGDD streams the electronics display with its branded wall", () => {
  const shop = registry.find((b) => b.id === "pet-shop");
  const bytes = readFileSync("public" + shop.storefrontPreviewAsset);
  const gltf = JSON.parse(
    bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)),
  );
  assert.deepEqual(
    gltf.nodes.map((node) => node.name),
    ["ElectronicsWindow"],
  );
  const parts = gltf.meshes[0].primitives;
  const wall = parts.find(
    (part) => gltf.materials[part.material].name === "ShowroomLogo",
  );
  const texture =
    gltf.materials[wall.material].pbrMetallicRoughness.baseColorTexture;
  assert.equal(
    gltf.images[gltf.textures[texture.index].source].name,
    "interior-main-wall",
  );
  const triangles = parts.reduce(
    (total, part) => total + gltf.accessors[part.indices].count / 3,
    0,
  );
  const manifest = JSON.parse(
    readFileSync("public/assets/3d/previews/index.json", "utf8"),
  );
  assert.equal(triangles, manifest[shop.id].triangles);
  assert.ok(triangles < 4000);
});
test("Street displays are standalone, bounded, lightweight and distinct from gameplay assets", () => {
  const urls = new Set();
  for (const b of registry) {
    const url = b.storefrontPreviewAsset;
    assert.ok(
      url && url !== b.fullInteriorAsset && url !== b.exteriorAsset,
      b.id,
    );
    urls.add(url);
    assert.ok(b.previewVisibilityDistance > 0);
    assert.ok(readFileSync("public" + b.exteriorAsset).length > 0);
    const bytes = readFileSync("public" + url);
    const gltf = JSON.parse(
      bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)),
    );
    assert.equal(gltf.nodes.length, 1, b.id);
    const [primitive] = gltf.meshes[0].primitives;
    assert.ok(primitive.attributes.COLOR_0 !== undefined);
    const { min, max } = gltf.accessors[primitive.attributes.POSITION];
    assert.ok(
      min[0] > -b.width / 2 + 0.45 &&
        max[0] < b.width / 2 - 0.45 &&
        max[2] < 0 &&
        -min[2] < Math.abs(b.rear - b.z),
      b.id,
    );
    assert.ok(gltf.accessors[primitive.indices].count / 3 < 15000, b.id);
  }
  assert.equal(urls.size, registry.length);
});
