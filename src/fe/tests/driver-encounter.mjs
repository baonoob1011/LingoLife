import test from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { readFileSync } from "node:fs";

const source = readFileSync(
  new URL("../src/engine/driverEncounter.ts", import.meta.url),
  "utf8",
);
const compiled = ts.transpile(source, {
  module: ts.ModuleKind.ESNext,
  target: ts.ScriptTarget.ES2022,
});
const {
  computeDoorOpenFactor,
  encounters,
  ENTER_DURATION,
  EXIT_DURATION,
  GUARDRAIL_EDGE_CLEARANCE,
  resolveDriverLocalPosition,
  resolveDriverMotionPose,
  updateDriverEncounter,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

test("all retained vehicle types stop for a player close ahead and speak once", () => {
  for (const [index, kind] of ["taxi", "sedan", "bus"].entries()) {
    const car = { x: 0, z: 0, yaw: 0, speed: 0, kind };
    for (let i = 0; i < 160; i++) updateDriverEncounter(index, car, 0.05, 3, 0);
    assert.equal(encounters[index].phase, "WAITING_CLEAR");
    for (let i = 0; i < 300; i++) updateDriverEncounter(index, car, 0.05, 3, 0);
    assert.equal(encounters[index].phase, "STOPPED");
    for (let i = 0; i < 80; i++) updateDriverEncounter(index, car, 0.05, 20, 0);
    assert.equal(encounters[index].phase, "DRIVING");
  }
});

test("distant player ahead does not trigger car driver to exit", () => {
  const car = { x: 0, z: 0, yaw: 0, speed: 0, kind: "sedan" };
  for (let i = 0; i < 40; i++) updateDriverEncounter(11, car, 0.05, 5, 0);
  assert.equal(encounters[11].phase, "DRIVING");
});

test("side and rear positions do not trigger and service taxi can opt out", () => {
  const car = { x: 0, z: 0, yaw: 0, speed: 0, kind: "taxi" };
  updateDriverEncounter(10, car, 0.05, -2, 0);
  updateDriverEncounter(10, car, 0.05, 3, 3);
  updateDriverEncounter(10, car, 0.05, 3, 0, false);
  assert.equal(encounters[10].phase, "DRIVING");
});

test("exiting driver stays inside east and west perimeter guardrails", () => {
  const worldBounds = [-23.8, -48.495, 71.4, 16.165];
  // East edge southbound lane (car.x = 69.7, steel median guardrail at x = 71.47)
  const east = resolveDriverLocalPosition(
    { x: 69.7, z: -12, yaw: -Math.PI / 2 },
    1.24,
    -2.28,
    worldBounds,
  );
  assert.ok(
    east.worldX <= worldBounds[2] - GUARDRAIL_EDGE_CLEARANCE + 1e-6,
    `east driver crossed guardrail: worldX=${east.worldX}`,
  );
  assert.ok(
    east.pz <= -1.0,
    `east driver too close to car body: pz=${east.pz}`,
  );

  // West edge northbound lane (car.x = -22.1, steel median guardrail at x = -23.87)
  const west = resolveDriverLocalPosition(
    { x: -22.1, z: -12, yaw: Math.PI / 2 },
    1.24,
    -2.28,
    worldBounds,
  );
  assert.ok(
    west.worldX >= worldBounds[0] + GUARDRAIL_EDGE_CLEARANCE - 1e-6,
    `west driver crossed guardrail: worldX=${west.worldX}`,
  );
  assert.ok(
    west.pz <= -1.0,
    `west driver too close to car body: pz=${west.pz}`,
  );
});

test("driver never passes through the open door blade while exiting or entering", () => {
  const worldBounds = [-23.8, -48.495, 71.4, 16.165];
  for (const [kind, doorRearSweepX] of [
    ["sedan", 0.2],
    ["taxi", 0.49],
  ]) {
    const car = { x: 10, z: 0, yaw: 0, kind };
    for (const phase of ["DRIVER_EXITING", "DRIVER_ENTERING"]) {
      const duration =
        phase === "DRIVER_EXITING" ? EXIT_DURATION : ENTER_DURATION;
      for (let t = 0; t <= duration; t += 0.05) {
        const open = computeDoorOpenFactor(phase, t, kind);
        const pose = resolveDriverMotionPose(car, phase, t, worldBounds);
        if (open > 0.05 && pose.pz < -0.7) {
          assert.ok(
            pose.px <= doorRearSweepX,
            `${kind} ${phase} t=${t.toFixed(2)}: driver clipped open door (px=${pose.px.toFixed(2)}, doorTip=${doorRearSweepX})`,
          );
        }
      }
    }
  }
});

test("bus right-side Door_RR opens only during curb step-out/step-in and closes before walking", () => {
  // Exit: closed at start, open at 1.0s while stepping out, closed by 1.75s while walking forward
  assert.equal(computeDoorOpenFactor("DRIVER_EXITING", 0.1, "bus"), 0);
  assert.equal(computeDoorOpenFactor("DRIVER_EXITING", 1.0, "bus"), 1);
  assert.equal(computeDoorOpenFactor("DRIVER_EXITING", 1.75, "bus"), 0);
  assert.equal(computeDoorOpenFactor("TALKING", 1.0, "bus"), 0);
  // Enter: closed while walking back (0.5s), open at 1.5s while boarding, closed at 2.4s
  assert.equal(computeDoorOpenFactor("DRIVER_ENTERING", 0.5, "bus"), 0);
  assert.equal(computeDoorOpenFactor("DRIVER_ENTERING", 1.5, "bus"), 1);
  assert.equal(computeDoorOpenFactor("DRIVER_ENTERING", 2.4, "bus"), 0);
});
