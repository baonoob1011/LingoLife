import assert from "node:assert/strict";
import { build } from "vite";
const [{ output }] = await build({
  logLevel: "silent",
  build: {
    write: false,
    lib: { entry: "src/engine/traffic.ts", formats: ["es"] },
  },
});
const simulation =
  "data:text/javascript;base64," +
  Buffer.from(output[0].code).toString("base64");
const { step, fleet, people } = await import(simulation);

const spawn = JSON.parse(
  (await import("node:fs")).readFileSync(
    "public/assets/3d/worlds/maple.json",
    "utf8",
  ),
).markers.find((m) => m.objectId === "SPAWN_PLAYER").position;
// Seven configured drivers plus the player taxi, changed in c1fdf99.
assert.equal(fleet.length, 8);
for (const [i, a] of fleet.entries())
  for (const b of fleet.slice(i + 1))
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 3.9, a.kind + " " + b.kind);
assert.equal(people.length, 24);
let previous = fleet.map(() => 0),
  boarded = false,
  exited = false;
const states = new Set();
// Measure displacement independently of the steering timer so circling in place fails.
const progress = people.map(({ x, z }) => ({ x, z, frame: 0 }));
for (let i = 0; i < 12000; i++) {
  step(0.025, i * 0.025, spawn[0], spawn[2], false, null);
  for (const p of people) {
    states.add(p.state);
    const last = progress[p.id];
    if (
      p.riding ||
      p.wait > 0 ||
      p.state === "Waiting" ||
      Math.hypot(p.x - last.x, p.z - last.z) > 0.55
    ) {
      progress[p.id] = { x: p.x, z: p.z, frame: i };
    }
    assert.ok(
      i - last.frame < 600,
      "NPC " + p.id + " stalled for 15s at " + p.x + "," + p.z,
    );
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

// Reproduce a walker sliding against the storefront corner without a crowd.
const corner = await import(simulation + "#corner");
for (const q of corner.people) q.wait = 60;
const walker = corner.people[7];
const goal = { x: 34.28, z: -4.76 };
Object.assign(walker, {
  x: 29.78,
  z: -5.84,
  wait: 0,
  state: "Walking",
  route: [goal],
});
for (let i = 0; i < 400 && walker.route.length; i++) {
  const { x, z } = walker;
  corner.step(0.025, i * 0.025, spawn[0], spawn[2], false, null);
  assert.ok(Math.hypot(walker.x - x, walker.z - z) < 0.07, "unexpected jump");
}
assert.ok(
  Math.hypot(walker.x - goal.x, walker.z - goal.z) < 0.1,
  "blocked at storefront corner",
);
