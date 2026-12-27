import { build } from "vite";
import { readFileSync, writeFileSync } from "node:fs";

const [{ output }] = await build({
  logLevel: "silent",
  build: {
    write: false,
    lib: { entry: "src/engine/people.ts", formats: ["es"] },
  },
});
const source = `data:text/javascript;base64,${Buffer.from(output[0].code).toString("base64")}`;
const { walks } = await import(source);
const indexByNode = new Map(walks.map((node, index) => [node, index]));
const nodes = walks.map((node, index) => ({
  code: `MAPLE_SIDEWALK_${String(index).padStart(3, "0")}`,
  x: node.x,
  y: 0,
  z: node.z,
  links: node.links.map((next) => indexByNode.get(next)),
}));
if (nodes.some((node) => node.links.includes(undefined))) {
  throw new Error("Sidewalk graph contains an unknown edge");
}
writeFileSync(
  "../be/src/main/resources/db/npc-sidewalk-graph.json",
  `${JSON.stringify({ sceneCode: "maple-street", nodes }, null, 2)}\n`,
);
const catalog = JSON.parse(
  readFileSync("../be/src/main/resources/db/npcs.json", "utf8"),
);
const outdoor = catalog.npcs.filter(
  (npc) => npc.sceneCode === "maple-street" && npc.active !== false,
);
function nearest(x, z) {
  return nodes.reduce(
    (best, node, index) =>
      Math.hypot(node.x - x, node.z - z) <
      Math.hypot(nodes[best].x - x, nodes[best].z - z)
        ? index
        : best,
    0,
  );
}
function path(start, goal) {
  const queue = [start];
  const previous = new Map([[start, start]]);
  for (const current of queue) {
    if (current === goal) break;
    for (const neighbor of nodes[current].links) {
      if (previous.has(neighbor)) continue;
      previous.set(neighbor, current);
      queue.push(neighbor);
    }
  }
  if (!previous.has(goal)) throw new Error(`Unreachable sidewalk node ${goal}`);
  const result = [];
  for (let current = goal; current !== start; current = previous.get(current))
    result.push(current);
  result.push(start);
  return result.reverse().map((index) => nodes[index].code);
}
const routes = outdoor.map((npc) => {
  const start = nearest(npc.posX, npc.posZ);
  const hash = [...npc.npcCode].reduce(
    (value, char) => (value * 31 + char.charCodeAt(0)) | 0,
    0,
  );
  const goal = (start + 9 + (Math.abs(hash) % 7)) % nodes.length;
  return {
    npcCode: npc.npcCode,
    routineCode: `${npc.npcCode}_PATROL`,
    waypointCodes: path(start, goal),
  };
});
writeFileSync(
  "../be/src/main/resources/db/npc-routes.json",
  `${JSON.stringify({ sceneCode: "maple-street", routes }, null, 2)}\n`,
);
console.log(
  `Exported ${nodes.length} sidewalk nodes and ${routes.length} active NPC routes`,
);
