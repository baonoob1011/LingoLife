import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const pilotDirectory = join(process.cwd(), "pilot-assets", "v8-bridge");

test("offline bridge pilot has valid GLB chunks with preserved triangle count and spatial bounds", async () => {
  const manifest = JSON.parse(
    await readFile(join(pilotDirectory, "manifest.json"), "utf8"),
  );
  assert.equal(manifest.cellSize, 32);
  assert.equal(manifest.sourceMeshes, 100);
  assert.equal(manifest.expandedInstances, 40);
  assert.ok(manifest.chunks.length >= 2);

  let triangles = 0;
  for (const chunk of manifest.chunks) {
    const bytes = await readFile(join(pilotDirectory, chunk.file));
    assert.equal(bytes.toString("ascii", 0, 4), "glTF");
    assert.equal(bytes.readUInt32LE(4), 2);
    assert.equal(bytes.readUInt32LE(8), bytes.byteLength);
    assert.equal(chunk.byteLength, bytes.byteLength);
    assert.equal(chunk.roundtrip.meshes, chunk.bakedMeshes);
    assert.deepEqual(chunk.roundtrip, chunk.source);
    assert.ok(
      chunk.bounds.min.every((value, axis) => value < chunk.bounds.max[axis]),
    );
    triangles += chunk.roundtrip.triangles;
  }
  assert.equal(triangles, 5748);
});
