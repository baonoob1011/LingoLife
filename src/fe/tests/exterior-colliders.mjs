import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Box3, Mesh } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { createServer } from "vite";

globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({
  width: 1,
  height: 1,
  close() {},
});

const templates = JSON.parse(
  readFileSync(
    new URL("../src/engine/exteriorColliderTemplates.json", import.meta.url),
    "utf8",
  ),
);

test("streamed exterior collider templates match the source GLB bounds", async () => {
  for (const url of [
    "/assets/3d/previews/bakery-exterior.glb",
    "/assets/3d/previews/fast-food-exterior.glb",
    "/assets/3d/previews/cinema-exterior-optimized.glb",
    "/assets/3d/previews/pharmacy-exterior-optimized.glb",
    "/assets/3d/previews/pnj-exterior-optimized.glb",
    "/assets/3d/previews/vinmec-exterior-optimized-v2.glb",
  ]) {
    const bytes = readFileSync(new URL("../public" + url, import.meta.url));
    const data = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength,
    );
    const { scene } = await new GLTFLoader().parseAsync(data, "");
    scene.updateWorldMatrix(true, true);
    const boxes = [];
    scene.traverse((object) => {
      if (!(object instanceof Mesh) || !object.visible) return;
      const box = new Box3().setFromObject(object);
      if (!box.isEmpty() && box.max.y > 0.22 && box.min.y < 1.65) {
        boxes.push([...box.min.toArray(), ...box.max.toArray()]);
      }
    });
    assert.deepEqual(templates[url], boxes, url);
  }
});

test("exterior props block movement before any visual GLB is loaded", async () => {
  const server = await createServer({
    configFile: false,
    appType: "custom",
    server: { middlewareMode: true },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  try {
    const { worldObjectsClear } = await server.ssrLoadModule(
      "/src/engine/worldColliders.ts",
    );
    const city = JSON.parse(
      readFileSync(
        new URL("../public/assets/3d/city/index.json", import.meta.url),
        "utf8",
      ),
    );
    const lot = city.cells
      .flatMap((cell) => cell.lots)
      .find((item) => item.site === "bakery");
    const boxes = templates["/assets/3d/previews/bakery-exterior.glb"];
    const box = boxes.find(([x0, y0, z0, x1, y1, z1]) => {
      const x = lot.x - (lot.side * (x0 + x1)) / 2;
      const z = lot.z - (lot.side * (z0 + z1)) / 2;
      return (
        y0 < 1.65 &&
        y1 > 0.22 &&
        x1 - x0 >= 0.08 &&
        x1 - x0 <= 3.2 &&
        z1 - z0 >= 0.08 &&
        z1 - z0 <= 3.2 &&
        !(Math.abs(x - lot.x) < 1.25 && Math.abs(z - lot.z) < 1.45)
      );
    });
    assert.ok(lot && box);
    const x = lot.x - (lot.side * (box[0] + box[3])) / 2;
    const z = lot.z - (lot.side * (box[2] + box[5])) / 2;
    assert.equal(worldObjectsClear(x, z, x, z, "maple-street", true), false);
  } finally {
    await server.close();
  }
});
