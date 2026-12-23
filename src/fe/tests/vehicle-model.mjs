import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { build } from "vite";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Vector3 } from "three";

const [{ output }] = await build({
  logLevel: "silent",
  build: {
    write: false,
    lib: { entry: "src/engine/vehicleModel.ts", formats: ["es"] },
    rollupOptions: {
      external: ["three"],
      output: { paths: { three: import.meta.resolve("three") } },
    },
  },
});
const { vehicleModel } = await import(
  "data:text/javascript;base64," +
    Buffer.from(output[0].code).toString("base64")
);
const bytes = readFileSync("public/assets/3d/vehicles/taxi.glb");
const { scene } = await new GLTFLoader().parseAsync(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  "",
);
function inventory(root) {
  root.updateMatrixWorld(true);
  const vertices = [],
    v = new Vector3();
  let meshes = 0,
    indices = 0;
  root.traverse((o) => {
    if (!o.isMesh) return;
    meshes++;
    const attr = o.geometry.attributes.position;
    indices += o.geometry.index.count;
    for (let i = 0; i < attr.count; i++) {
      v.fromBufferAttribute(attr, i).applyMatrix4(o.matrixWorld);
      vertices.push(
        v
          .toArray()
          .map((x) => Math.round(x * 10000))
          .join(","),
      );
    }
  });
  return { meshes, indices, vertices: vertices.sort() };
}
test("fleet batching preserves vehicle geometry, shared assets and animated pivots", () => {
  const source = inventory(scene);
  const model = vehicleModel(scene);
  assert.equal(vehicleModel(scene), model);
  assert.equal(inventory(scene).meshes, source.meshes);
  const result = inventory(model);
  assert.ok(result.meshes < source.meshes / 2);
  assert.equal(result.indices, source.indices);
  assert.deepEqual(result.vertices, source.vertices);
  for (const key of [
    "Wheel_FL",
    "Wheel_FR",
    "Wheel_RL",
    "Wheel_RR",
    "Door_RR",
    "Steering_Wheel",
    "Taxi_Sign",
    "Brake_Lights",
    "Indicator_R",
    "Headlights",
  ]) {
    const pivot = model.getObjectByName(key);
    assert.ok(pivot, key);
    assert.equal(
      inventory(pivot).indices,
      inventory(scene.getObjectByName(key)).indices,
      key,
    );
  }
});
