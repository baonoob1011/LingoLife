import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
const data = JSON.parse(readFileSync("src/engine/store/products.json", "utf8"));
const asset = (name) => readFileSync("public/assets/3d/products/" + name);
test("Every store SKU has a purchasable label and translation", () => {
  assert.equal(data.length, 104);
  assert.equal(new Set(data.map((p) => p.title)).size, data.length);
  for (const [id, p] of data.entries()) {
    assert.equal(p.id, id);
    assert.ok(p.price > 0 && p.vi.length > 0);
    assert.equal(asset(id + ".webp").toString("ascii", 8, 12), "WEBP");
  }
  assert.equal(asset("labels.ktx2").toString("ascii", 1, 7), "KTX 20");
});
for (const [level, limit] of [
  ["shelf", 500],
  ["inspect", 5000],
]) {
  test(level + " decodes all families within the triangle budget", async () => {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const file = asset(level + ".glb");
    const { scene } = await loader.parseAsync(
      file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
      "",
    );
    for (const family of new Set(data.map((p) => p.family))) {
      const geometry = scene.getObjectByName(family).geometry;
      assert.ok(
        geometry.attributes.uv.count === geometry.attributes.position.count,
      );
      assert.ok(geometry.index.count / 3 <= limit, family);
    }
  });
}
