import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build } from "vite";

const graph = JSON.parse(
  readFileSync("../be/src/main/resources/db/npc-sidewalk-graph.json", "utf8"),
);
const routes = JSON.parse(
  readFileSync("../be/src/main/resources/db/npc-routes.json", "utf8"),
);
const catalog = JSON.parse(
  readFileSync("../be/src/main/resources/db/npcs.json", "utf8"),
);
const activeOutdoor = catalog.npcs.filter(
  (npc) => npc.sceneCode === "maple-street" && npc.active !== false,
);
assert.equal(activeOutdoor.length, 12);
assert.equal(routes.routes.length, activeOutdoor.length);
const nodes = new Map(
  graph.nodes.map((node, index) => [node.code, { ...node, index }]),
);
const [{ output }] = await build({
  logLevel: "silent",
  build: {
    write: false,
    lib: { entry: "src/engine/world.ts", formats: ["es"] },
  },
});
const { clear } = await import(
  `data:text/javascript;base64,${Buffer.from(output[0].code).toString("base64")}`
);
for (const route of routes.routes) {
  assert.ok(activeOutdoor.some((npc) => npc.npcCode === route.npcCode));
  assert.ok(route.waypointCodes.length >= 2);
  for (const [index, code] of route.waypointCodes.entries()) {
    const node = nodes.get(code);
    assert.ok(node, code);
    if (index === 0) continue;
    const previous = nodes.get(route.waypointCodes[index - 1]);
    assert.ok(
      previous.links.includes(node.index),
      `${route.npcCode}: disconnected route`,
    );
    const steps = Math.ceil(
      Math.hypot(node.x - previous.x, node.z - previous.z) / 0.2,
    );
    for (let sample = 0; sample <= steps; sample++) {
      const t = sample / steps;
      assert.ok(
        clear(
          previous.x + (node.x - previous.x) * t,
          previous.z + (node.z - previous.z) * t,
        ),
        `${route.npcCode}: route crosses a collider between ${previous.code} and ${node.code}`,
      );
    }
  }
}
