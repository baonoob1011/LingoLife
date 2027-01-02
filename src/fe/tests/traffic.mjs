import { readFileSync } from "node:fs";
const { grid } = JSON.parse(readFileSync("public/assets/3d/city/index.json"));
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
const {
  fleet,
  taxi,
  step,
  ahead,
  mapleStops: stops,
  pose,
  stop,
  length,
  dispatchCity,
} = await import(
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
          if (c !== d && c.loop === d.loop)
            assert.ok(ahead(c.node, d.node) > 5.39);
    }
    assert.ok(Math.abs(target - taxi.travel) < 0.01, s.id);
    assert.ok(Math.abs(Math.abs(taxi.z) - grid.berth) < 0.01);
  }
});
test("street graph drives from Maple to the bakery and back through town", () => {
  for (const id of ["bakery", "gym", "cafe"]) {
    const goal = dispatchCity(id);
    assert.ok(goal > taxi.travel);
    for (let i = 0; i < 9000 && goal - taxi.travel > 0.00001; i++)
      step(0.02, i * 0.02, 0, 0, true, goal);
    const s = stop(id);
    assert.ok(
      Math.abs(taxi.x - s.x) < 0.01 &&
        Math.abs(
          taxi.z -
            (Math.round(s.z / grid.depth) * grid.depth + s.side * grid.berth),
        ) < 0.01,
      id,
    );
  }
});
test("idle taxi visits both streets and can take a call on a connector", async () => {
  const sim = await import(
    "data:text/javascript;base64," +
      Buffer.from(output[0].code).toString("base64") +
      "#patrol"
  );
  let time = 0;
  const tick = (target = null) => {
    time += 0.025;
    sim.step(0.025, time, 0, 8, false, target);
  };
  while (time < 45 && sim.taxi.z > -12) tick();
  assert.ok(sim.taxi.z < -12, "taxi left Maple Street");
  const target = sim.dispatchCity("cafe");
  while (time < 180 && target - sim.taxi.travel > 0.001) tick(target);
  assert.ok(Math.abs(sim.taxi.x - sim.stop("cafe").x) < 0.01);
  assert.ok(Math.abs(sim.taxi.z - sim.stop("cafe").side * grid.berth) < 0.01);
  sim.releaseCity();
  const departure = sim.taxi.travel;
  for (let i = 0; i < 2400; i++) tick();
  assert.ok(sim.taxi.travel - departure > grid.width);
  const taxis = sim.fleet.filter((car) => car.kind === "taxi");
  assert.deepEqual(taxis, [sim.taxi]);
  assert.ok(sim.fleet.every((car) => car.travel > grid.width));
});
