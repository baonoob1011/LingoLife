import madge from "madge";
import { readFile } from "node:fs/promises";

const graph = await madge("src", {
  fileExtensions: ["ts", "tsx"],
  tsConfig: "tsconfig.json",
});
const cycles = graph.circular();
const baseline = JSON.parse(await readFile("cycle-baseline.json", "utf8"));
const knownCycles = new Set(baseline);
const currentCycles = new Set(cycles.map((cycle) => cycle.join(" -> ")));
const newCycles = [...currentCycles].filter((cycle) => !knownCycles.has(cycle));
const resolvedCycles = [...knownCycles].filter(
  (cycle) => !currentCycles.has(cycle),
);

if (newCycles.length > 0) {
  console.error("New circular frontend imports found:");
  for (const cycle of newCycles) console.error(cycle);
  process.exitCode = 1;
} else {
  console.log(
    `No new circular frontend imports found; ${currentCycles.size} existing cycle(s) are baselined.`,
  );
}

if (resolvedCycles.length > 0) {
  console.log(
    `Remove resolved cycle(s) from cycle-baseline.json: ${resolvedCycles.join("; ")}`,
  );
}
