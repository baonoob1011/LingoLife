import test from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/engine/driverEncounter.ts", import.meta.url), "utf8");
const compiled = ts.transpile(source, { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 });
const { encounters, updateDriverEncounter } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);

test("all retained vehicle types stop for a player ahead and speak once", () => {
  for (const [index, kind] of ["taxi", "sedan", "bus"].entries()) {
    const car = { x: 0, z: 0, yaw: 0, speed: 0, kind };
    for (let i = 0; i < 160; i++) updateDriverEncounter(index, car, .05, 4, 0);
    assert.equal(encounters[index].phase, "WAITING_CLEAR");
    for (let i = 0; i < 260; i++) updateDriverEncounter(index, car, .05, 4, 0);
    assert.equal(encounters[index].phase, "STOPPED");
    for (let i = 0; i < 80; i++) updateDriverEncounter(index, car, .05, 20, 0);
    assert.equal(encounters[index].phase, "DRIVING");
  }
});

test("side and rear positions do not trigger and service taxi can opt out", () => {
  const car = { x: 0, z: 0, yaw: 0, speed: 0, kind: "taxi" };
  updateDriverEncounter(10, car, .05, -2, 0);
  updateDriverEncounter(10, car, .05, 3, 3);
  updateDriverEncounter(10, car, .05, 3, 0, false);
  assert.equal(encounters[10].phase, "DRIVING");
});
