import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { format, resolveConfig } from "prettier";
import { Box3, Mesh } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

// Only geometry bounds are used. Embedded images need no decoding in this offline pass.
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({
  width: 1,
  height: 1,
  close() {},
});

const readJson = (path) =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const city = readJson("../public/assets/3d/city/index.json");
const previews = readJson("../public/assets/3d/previews/index.json");
const urls = new Set(Object.values(city.kit).map((item) => item.url));
for (const item of Object.values(previews))
  if (item.exterior) urls.add(item.exterior);
for (const lot of city.cells.flatMap((cell) => cell.lots)) {
  const url = previews[lot.site]?.exterior ?? city.kit[lot.asset]?.url;
  if (url) urls.add(url);
}

const templates = {};
for (const url of [...urls].sort()) {
  const bytes = readFileSync(new URL("../public" + url, import.meta.url));
  const data = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  );
  const gltf = await new GLTFLoader().parseAsync(data, "");
  const scene = gltf.scene;
  if (scene.children.length <= 1 && scene.children[0] instanceof Mesh) continue;
  scene.updateWorldMatrix(true, true);
  const boxes = [];
  scene.traverse((object) => {
    if (!(object instanceof Mesh) || !object.visible) return;
    const box = new Box3().setFromObject(object);
    if (box.isEmpty() || box.max.y <= 0.22 || box.min.y >= 1.65) return;
    boxes.push([...box.min.toArray(), ...box.max.toArray()]);
  });
  if (boxes.length) templates[url] = boxes;
}
const output = new URL(
  "../src/engine/exteriorColliderTemplates.json",
  import.meta.url,
);
const config = await resolveConfig(fileURLToPath(output));
writeFileSync(
  output,
  await format(JSON.stringify(templates), { ...config, parser: "json" }),
);
