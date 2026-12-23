import assert from "node:assert/strict";
import { build } from "vite";
const [{ output }] = await build({
  logLevel: "silent",
  build: {
    write: false,
    lib: { entry: "src/engine/traffic.ts", formats: ["es"] },
  },
});
const { step, fleet, people } = await import(
  "data:text/javascript;base64," +
    Buffer.from(output[0].code).toString("base64")
);

const spawn = JSON.parse(
  (await import("node:fs")).readFileSync(
    "public/assets/3d/worlds/maple.json",
    "utf8",
  ),
).markers.find((m) => m.objectId === "SPAWN_PLAYER").position;
assert.equal(fleet.length, 12);
for (const [i, a] of fleet.entries())
  for (const b of fleet.slice(i + 1))
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 3.9, a.kind + " " + b.kind);
assert.equal(people.length, 24);
let previous = fleet.map(() => 0),
  boarded = false,
  exited = false;
const states = new Set();
for (let i = 0; i < 12000; i++) {
  step(0.025, i * 0.025, spawn[0], spawn[2], false, null);
  for (const p of people) {
    states.add(p.state);
    assert.ok(p.stuck < 4.1, "NPC " + p.id + " stuck at " + p.x + "," + p.z);
  }
  if (people[6].riding) boarded = true;
  else if (boarded) exited = true;
  if (i % 4000 === 3999) {
    fleet.forEach((c, j) => assert.ok(c.travel - previous[j] > 20, c.kind));
    previous = fleet.map((c) => c.travel);
  }
}
assert.ok(boarded && exited);
for (const state of [
  "Waiting",
  "CrossingRoad",
  "Shopping",
  "Working",
  "Sitting",
  "ReturningHome",
])
  assert.ok(states.has(state), state);
assert.ok(people.every((p) => p.phase > 100));
