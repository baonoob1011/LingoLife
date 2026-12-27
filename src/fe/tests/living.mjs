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
assert.equal(people.length, 12);
let previous = fleet.map(() => 0),
  staticPositions = people.map(({ x, y, z, yaw }) => ({ x, y, z, yaw }));
const states = new Set();
for (let i = 0; i < 12000; i++) {
  step(0.025, i * 0.025, spawn[0], spawn[2], false, null);
  for (const [index, p] of people.entries()) {
    states.add(p.state);
    assert.ok(
      p.stationary &&
        p.x === staticPositions[index].x &&
        p.y === staticPositions[index].y &&
        p.z === staticPositions[index].z &&
        p.yaw === staticPositions[index].yaw,
      "NPC " + p.id + " changed its seeded transform",
    );
    assert.equal(p.crossing, false);
  }
  if (i % 4000 === 3999) {
    fleet.forEach((c, j) => assert.ok(c.travel - previous[j] > 20, c.kind));
    previous = fleet.map((c) => c.travel);
  }
}
assert.deepEqual(states, new Set(["Idle"]));
