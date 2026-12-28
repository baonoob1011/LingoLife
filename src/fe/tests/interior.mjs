import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "vite";

const [{ output }] = await build({
  logLevel: "silent",
  build: {
    write: false,
    lib: { entry: "src/engine/interior/layoutRuntime.ts", formats: ["es"] },
  },
});
const runtime = await import(
  "data:text/javascript;base64," +
    Buffer.from(output[0].code).toString("base64")
);

function instance(id, overrides = {}) {
  return {
    id,
    code: String(id),
    name: String(id),
    definitionId: 1,
    coordinateSpace: "SCENE",
    status: "ACTIVE",
    parentId: null,
    posX: 0,
    posY: 0,
    posZ: 0,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    scaleX: 1,
    scaleY: 1,
    scaleZ: 1,
    ...overrides,
  };
}

function layout(instances, renderer = "cafe-table") {
  return {
    zones: [],
    instances,
    definitions: [
      {
        id: 1,
        defaultProperties: { renderer, collider: { halfX: 1, halfZ: 0.5 } },
      },
    ],
  };
}

test("parent transforms, rotation and scale place colliders with the model", () => {
  const data = layout([
    instance(1, { posX: 5, rotY: Math.PI / 2, scaleX: 2 }),
    instance(2, { parentId: 1, coordinateSpace: "LOCAL", posX: 1 }),
  ]);
  const child = runtime.interiorPlacements(data)[1].matrix.elements;
  assert.ok(Math.abs(child[12] - 5) < 1e-6);
  assert.ok(Math.abs(child[14] + 2) < 1e-6);
  runtime.setInteriorColliders("cafe.glb", data);
  assert.ok(runtime.interiorBlocked("cafe.glb", 5, -2, 0.29));
  assert.ok(!runtime.interiorBlocked("cafe.glb", 8, 0, 0.29));
  runtime.setInteriorColliders("cafe.glb", null);
  assert.ok(!runtime.interiorBlocked("cafe.glb", 5, -2, 0.29));
});

test("cycles, missing parents, world space and unknown renderers do not create colliders", () => {
  const data = layout([
    instance(1, { parentId: 2, coordinateSpace: "LOCAL" }),
    instance(2, { parentId: 1, coordinateSpace: "LOCAL" }),
    instance(3, { parentId: 99, coordinateSpace: "LOCAL" }),
    instance(4, { coordinateSpace: "WORLD" }),
  ]);
  assert.equal(runtime.interiorPlacements(data).length, 0);
  runtime.setInteriorColliders("unknown.glb", layout([instance(5)], "unknown"));
  assert.ok(!runtime.interiorBlocked("unknown.glb", 0, 0, 0.29));
  runtime.setInteriorColliders("unknown.glb", null);
});

test("registered local GLB assets are accepted and unsafe URLs are ignored", () => {
  const data = layout([instance(1)]);
  const definition = data.definitions[0];
  definition.defaultProperties = { collider: { halfX: 1, halfZ: 1 } };
  Object.assign(definition, {
    assetType: "GLB",
    assetStatus: "ACTIVE",
    assetUri: "/assets/models/table.glb",
  });
  assert.equal(
    runtime.interiorPlacements(data)[0].assetUrl,
    "/assets/models/table.glb",
  );
  definition.assetUri = "/assets/../private.glb";
  assert.equal(runtime.interiorPlacements(data).length, 0);
  definition.assetUri = "https://example.com/table.glb";
  assert.equal(runtime.interiorPlacements(data).length, 0);
});
