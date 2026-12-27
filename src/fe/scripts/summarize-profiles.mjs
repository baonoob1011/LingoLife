import { readFile } from "node:fs/promises";
import { join } from "node:path";

const directory = process.argv[2];
if (!directory) {
  throw new Error("Usage: node scripts/summarize-profiles.mjs <run-directory>");
}

const records = JSON.parse(
  await readFile(join(directory, "environment.json"), "utf8"),
);
const runs = Array.isArray(records) ? records : [records];
const groups = new Map();

for (const record of runs) {
  const profile = JSON.parse(
    await readFile(join(directory, record.profile), "utf8"),
  ).results[0];
  const variant = record.variant ?? record.mode;
  const row = {
    run: record.run,
    fps: profile.fps,
    p95: profile.p95,
    p99: profile.p99,
    max: profile.max,
    spikesOver100: profile.spikesOver100,
    calls: profile.counters.at(-1)?.calls,
    triangles: profile.counters.at(-1)?.triangles,
    worldReadyMs: profile.worldReadyMs,
    heapBytes: profile.heapBytes,
    renderer: profile.environment.renderer,
  };
  if (!groups.has(variant)) groups.set(variant, []);
  groups.get(variant).push(row);
}

const summarize = (rows, key) => {
  const values = rows
    .map((row) => row[key])
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  return {
    median: values[Math.floor(values.length / 2)] ?? null,
    min: values[0] ?? null,
    max: values.at(-1) ?? null,
  };
};

for (const [variant, rows] of groups) {
  console.log(
    JSON.stringify(
      {
        variant,
        runs: rows.length,
        renderer: [...new Set(rows.map((row) => row.renderer))],
        fps: summarize(rows, "fps"),
        p95: summarize(rows, "p95"),
        p99: summarize(rows, "p99"),
        maxFrame: summarize(rows, "max"),
        calls: summarize(rows, "calls"),
        triangles: summarize(rows, "triangles"),
        worldReadyMs: summarize(rows, "worldReadyMs"),
        heapBytes: summarize(rows, "heapBytes"),
        slowFrames: rows.map((row) => ({
          run: row.run,
          max: row.max,
          spikesOver100: row.spikesOver100,
        })),
      },
      null,
      2,
    ),
  );
}
