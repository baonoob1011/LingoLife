import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "vite";
const [{ output }] = await build({
  logLevel: "silent",
  build: {
    write: false,
    lib: { entry: "src/engine/traffic.ts", formats: ["es"] },
  },
});
const { fleet, taxi, step, ahead, stops, pose, stop, length } = await import(
  "data:text/javascript;base64," +
    Buffer.from(output[0].code).toString("base64")
);
test("entrances map to right-side curb nodes", () => {
  assert.throws(() => stop("airport"));
  for (const s of stops) {
    const p = pose(s.node);
    assert.ok(Math.abs(p.x - s.x) < 0.001);
    assert.ok(p.z * s.side > 0);
  }
});
test("a pedestrian stops the taxi, then all six stops are reachable without overtaking", () => {
  const position = taxi.travel;
  for (let i = 0; i < 120; i++)
    step(1 / 60, 5, taxi.x - 2.5, taxi.z, false, null);
  assert.equal(taxi.travel, position);
  let t = 0;
  for (const s of stops) {
    const target = taxi.travel + (ahead(taxi.node, s.node) || length);
    for (let j = 0; j < 3000 && target - taxi.travel > 0.001; j++) {
      t += 0.02;
      step(0.02, t, s.x, s.z, false, target);
      for (const c of fleet)
        for (const d of fleet)
          if (c !== d) assert.ok(ahead(c.node, d.node) > 5.39);
    }
    assert.ok(Math.abs(target - taxi.travel) < 0.01, s.id);
    assert.ok(Math.abs(taxi.z) > 2.9);
  }
});
