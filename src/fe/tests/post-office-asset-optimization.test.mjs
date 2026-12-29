import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const frontendRoot = path.resolve(
  fileURLToPath(new URL("..", import.meta.url)),
);
const originalUrl = "/assets/3d/previews/post-office-exterior.glb";
const optimizedUrl = "/assets/3d/previews/post-office-exterior-optimized.glb";

function fileForAsset(url) {
  return path.join(frontendRoot, "public", url.slice(1));
}

function readGlb(filePath) {
  const bytes = readFileSync(filePath);
  assert.equal(bytes.toString("ascii", 0, 4), "glTF");
  assert.equal(bytes.readUInt32LE(4), 2);
  assert.equal(bytes.readUInt32LE(8), bytes.length);

  const jsonLength = bytes.readUInt32LE(12);
  assert.equal(bytes.readUInt32LE(16), 0x4e4f534a);
  const json = JSON.parse(bytes.toString("utf8", 20, 20 + jsonLength));
  const binaryHeaderOffset = 20 + jsonLength;
  const binaryLength = bytes.readUInt32LE(binaryHeaderOffset);
  assert.equal(bytes.readUInt32LE(binaryHeaderOffset + 4), 0x004e4942);

  return {
    bytes,
    json,
    binary: bytes.subarray(
      binaryHeaderOffset + 8,
      binaryHeaderOffset + 8 + binaryLength,
    ),
  };
}

function getTriangleCount(json) {
  return json.meshes.reduce(
    (total, mesh) =>
      total +
      mesh.primitives.reduce((meshTotal, primitive) => {
        if (primitive.indices === undefined) return meshTotal;
        return meshTotal + json.accessors[primitive.indices].count / 3;
      }, 0),
    0,
  );
}

function getImageDimensions(glb) {
  return glb.json.images.map((image) => {
    const view = glb.json.bufferViews[image.bufferView];
    const offset = view.byteOffset ?? 0;
    return {
      width: glb.binary.readUInt32BE(offset + 16),
      height: glb.binary.readUInt32BE(offset + 20),
    };
  });
}

test("post office exterior uses a smaller GLB with the source asset preserved", () => {
  const originalPath = fileForAsset(originalUrl);
  const optimizedPath = fileForAsset(optimizedUrl);
  const original = readGlb(originalPath);
  const optimized = readGlb(optimizedPath);
  const previewIndex = JSON.parse(
    readFileSync(
      path.join(frontendRoot, "public/assets/3d/previews/index.json"),
      "utf8",
    ),
  );
  const brandConfig = JSON.parse(
    readFileSync(
      path.join(frontendRoot, "public/assets/brands/vnpost/brand.config.json"),
      "utf8",
    ),
  );
  const colliderTemplates = JSON.parse(
    readFileSync(
      path.join(frontendRoot, "src/engine/exteriorColliderTemplates.json"),
      "utf8",
    ),
  );

  assert.equal(previewIndex["post-office"].exterior, optimizedUrl);
  assert.equal(brandConfig.assets.exteriorGlb, optimizedUrl);
  assert.ok(colliderTemplates[optimizedUrl]?.length > 0);
  assert.equal(
    statSync(optimizedPath).size < statSync(originalPath).size,
    true,
  );
  assert.equal(optimized.json.meshes.length, original.json.meshes.length);
  assert.equal(optimized.json.materials.length, original.json.materials.length);
  assert.equal(
    getTriangleCount(optimized.json),
    getTriangleCount(original.json),
  );
  assert.deepEqual(optimized.json.nodes, original.json.nodes);
  assert.deepEqual(optimized.json.scenes, original.json.scenes);

  const originalImages = getImageDimensions(original);
  const optimizedImages = getImageDimensions(optimized);
  assert.equal(optimizedImages.length, originalImages.length);
  assert.ok(optimizedImages[1].width < originalImages[1].width);
  assert.ok(optimizedImages[1].height < originalImages[1].height);
  assert.ok(optimizedImages[2].width < originalImages[2].width);
  assert.ok(optimizedImages[2].height < originalImages[2].height);
});
