import assert from "node:assert/strict";
import { build } from "vite";

const [{ output }] = await build({
  logLevel: "silent",
  build: {
    write: false,
    lib: { entry: "src/engine/npcMotionRuntime.ts", formats: ["es"] },
  },
});
const runtime = await import(
  `data:text/javascript;base64,${Buffer.from(output[0].code).toString("base64")}`
);
const sample = (x, serverTick, revision, sceneId = 5) => ({
  id: 1,
  sceneId,
  x,
  y: 0,
  z: 0,
  rotY: 0,
  movementState: "WALKING",
  serverTick,
  revision,
});
const person = {
  id: 1,
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  moving: false,
  state: "Idle",
  phase: 0,
};
runtime.resetNpcMotions(5);
runtime.acceptNpcSnapshot(5, 10, [sample(0, 10, 1)], performance.now() - 200);
runtime.acceptNpcSnapshot(5, 11, [sample(10, 11, 2)], performance.now() - 50);
runtime.applyNpcMotion(person, 5, 0.016);
assert.ok(
  person.x > 4 && person.x < 8,
  `expected interpolation, got ${person.x}`,
);
assert.equal(person.moving, true);
runtime.acceptNpcSnapshot(5, 10, [sample(999, 10, 1)]);
runtime.applyNpcMotion(person, 5, 0.016);
assert.ok(person.x < 11, "stale snapshot overwrote a newer revision");
const beforeSceneChange = person.x;
runtime.resetNpcMotions(6);
runtime.applyNpcMotion(person, 5, 0.016);
assert.equal(person.x, beforeSceneChange);
assert.equal(person.moving, false);
runtime.acceptNpcSnapshot(5, 12, [sample(999, 12, 3)]);
runtime.applyNpcMotion(person, 5, 0.016);
assert.equal(person.x, beforeSceneChange);
