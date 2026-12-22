import assert from "node:assert/strict";
import { build } from "vite";
const [{ output }] = await build({
  logLevel: "silent",
  build: {
    write: false,
    lib: { entry: "src/engine/traffic.ts", formats: ["es"] },
  },
});
const { dispatchCity, step, fleet, stop } = await import(
  "data:text/javascript;base64," +
    Buffer.from(output[0].code).toString("base64")
);

const park = stop("public-park");
const goal = dispatchCity(park.id);
const previous = fleet.map(() => 0),
  idle = previous.slice();
let parked = 0;
for (let i = 0; i < 6600; i++) {
  step(0.025, i * 0.025, park.x, park.z, false, goal);
  if (Math.abs(goal - fleet[0].travel) < 0.001) parked++;
  for (const [j, c] of fleet.entries()) {
    if (j === 0) continue;
    if (c.travel - previous[j] > 0.2) {
      previous[j] = c.travel;
      idle[j] = 0;
    }
    assert.ok(
      ++idle[j] < 1600,
      c.kind + " blocked for 40 seconds at " + c.x + "," + c.z,
    );
  }
}
assert.ok(
  parked > 2400,
  "Taxi must occupy the park curb for at least one minute",
);
