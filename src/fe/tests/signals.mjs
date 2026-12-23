import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "vite";
async function engine(name) {
  const [{ output }] = await build({
    logLevel: "silent",
    build: {
      write: false,
      lib: { entry: "src/engine/" + name + ".ts", formats: ["es"] },
    },
  });
  return import(
    "data:text/javascript;base64," +
      Buffer.from(output[0].code).toString("base64")
  );
}
const { signalAt, canStep, stopLine, signalCorners } = await engine("signals");
const { signalDistance, lanePoint, lanes } = await engine("lanes");
test("Opposing lanes share a countdown, perpendicular movements never conflict", () => {
  for (let t = 0; t < 52; t++) {
    for (const vertical of [false, true]) {
      const phase = signalAt(t, vertical),
        other = signalAt(t, !vertical);
      assert.ok(phase.seconds >= 1 && phase.walkSeconds >= 1);
      assert.deepEqual(signalAt(t + 0.999, vertical), phase);
      assert.notEqual(signalAt(t + phase.seconds, vertical).color, phase.color);
      assert.notEqual(
        signalAt(t + phase.walkSeconds, vertical).walk,
        phase.walk,
      );
      if (phase.color !== "red") assert.equal(other.color, "red");
      if (phase.walk) {
        assert.equal(other.color, "red");
        assert.equal(phase.color, "green");
        assert.equal(signalAt(t + 5, !vertical).color, "red");
      }
    }
  }
  assert.equal(signalAt(10).color, "amber");
  assert.equal(signalAt(12).color, "red");
  assert.equal(signalAt(12, true).color, "red");
});
test("Drivers stop before the crossing and clear the junction once committed", () => {
  for (const lane of lanes) {
    const dx = lane.b.x - lane.a.x,
      dz = lane.b.z - lane.a.z;
    const yaw = Math.atan2(-dz, dx);
    const car = (d) => ({
      ...lanePoint(lane, Math.hypot(dx, dz) - stopLine - d),
      yaw,
    });
    const green = dx === 0 ? 14 : 1,
      red = dx === 0 ? 1 : 14;
    assert.equal(signalDistance(car(1), green), Infinity);
    assert.ok(Math.abs(signalDistance(car(1), red) - 1) < 0.001);
    assert.ok(signalDistance(car(0), red) < 0.001);
    assert.ok(signalDistance(car(-0.5), red) > 1);
  }
});
test("Pedestrians wait at both curbs but can finish after the countdown", () => {
  for (const side of [-1, 1]) {
    const a = { x: 23.8 + side * 3.5, z: 4.76 };
    assert.ok(canStep(a, 23.8 + side * 3.3, a.z, 2));
    assert.ok(!canStep(a, 23.8 + side * 3.3, a.z, 15));
    const b = { x: 19.04, z: side * 3.5 };
    assert.ok(!canStep(b, b.x, side * 3.3, 2));
    assert.ok(canStep(b, b.x, side * 3.3, 15));
    assert.ok(canStep({ ...b, z: side * 3 }, b.x, side * 2.8, 2));
  }
});
test("NPCs enter only on WALK and finish crossings on both axes", async () => {
  const { people, step } = await engine("traffic");
  const active = new Set(),
    axes = new Set();
  for (let i = 0; i < 4800; i++) {
    const t = i * 0.025;
    step(0.025, t, -4.356, -3.65, false, null);
    for (const p of people) {
      if (!p.crossing) {
        active.delete(p.id);
        continue;
      }
      if (active.has(p.id)) continue;
      const goal = p.route[0];
      const vertical = Math.abs(goal.z - p.z) > Math.abs(goal.x - p.x);
      assert.ok(signalAt(t, vertical).walk, "NPC " + p.id + " at " + t);
      axes.add(vertical);
      active.add(p.id);
    }
  }
  assert.equal(axes.size, 2);
});
test("traffic lights stay inside the playable boundary", async () => {
  const { bounds, nodes, grid } = await engine("city");
  for (const { x, z } of signalCorners) {
    assert.ok(x > bounds[0] && x < bounds[2] && z > bounds[1] && z < bounds[3]);
  }
  for (const n of nodes) {
    const nearby = signalCorners.filter(
      (c) =>
        Math.abs(c.x - n.x) < grid.front && Math.abs(c.z - n.z) < grid.front,
    );
    assert.equal(nearby.length, n.x === bounds[0] || n.x === bounds[2] ? 2 : 4);
  }
});
