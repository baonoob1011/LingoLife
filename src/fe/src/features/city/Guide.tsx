import { people } from "../../engine/people";
import { fleet } from "../../engine/traffic";
import { useEffect, useState } from "react";
import {
  cells,
  bounds,
  grid,
  footprints,
  current,
  distance,
  nodes,
  sites,
  route,
  meters,
  type Point,
} from "../../engine/city";
import { markers } from "../../engine/world";
import { stats } from "../../engine/CityScene";
import { cab } from "../../engine/ride";
import { counter } from "../../infrastructure/visits";
import { Desk } from "./Desk";
const names: Record<string, string> = {
  home: "Maple House",
  cafe: "Juniper Coffee",
  market: "Maple Market",
  diner: "Sunny Diner",
  library: "Public Library",
  school: "English School",
};
const places = [
  ...sites.map((s) => ({
    name: s.name,
    id: s.id,
    x: s.entrance[0],
    z: s.entrance[1],
    district: current(s.entrance[0], s.entrance[1])!.district,
    category: s.role,
  })),
  ...markers
    .filter((m) => m.objectId.startsWith("ENTRANCE_"))
    .map((m) => ({
      name: names[m.locationId],
      id: m.locationId,
      x: m.position[0],
      z: m.position[2],
      district: "Maple Street",
      category: m.locationId,
    })),
];
const colors = [
  "#b7d3bc",
  "#e6c5a1",
  "#dad29f",
  "#b2cfd6",
  "#deafa1",
  "#a6c8b6",
  "#e6ddbf",
];
const zones = [...new Set(cells.map((c) => c.district))];
const aliases: Record<string, string> = {
  cafe: "coffee shop",
  market: "supermarket",
  "bus-terminal": "bus stop bus station",
  "international-airport": "airport",
};
function drawing(
  player: Point,
  full: boolean,
  points: Point[],
  target?: Point,
) {
  const scale = full ? 1 : 0.36;
  return (
    <svg
      aria-label="City streets"
      viewBox={
        full
          ? [
              bounds[0],
              bounds[1],
              bounds[2] - bounds[0],
              bounds[3] - bounds[1],
            ].join(" ")
          : player.x - 60 + " " + (player.z - 60) + " 120 120"
      }
    >
      {cells.map((c) => (
        <g key={c.id}>
          <rect
            x={c.bounds[0]}
            y={c.bounds[1]}
            width={grid.width}
            height={grid.depth}
            fill="#fff"
          />
          <rect
            x={c.bounds[0] + grid.radius}
            y={c.bounds[1]}
            width={grid.width - 2 * grid.radius}
            height={grid.depth}
            fill={colors[zones.indexOf(c.district) % 7]}
          />
          <rect
            x={c.bounds[0]}
            y={c.z - grid.radius}
            width={grid.width}
            height={2 * grid.radius}
            fill="#fff"
          />
          {footprints
            .filter((b) => b.cell === c.id)
            .map((b) => (
              <rect
                key={b.id}
                x={b.x - b.width / 2}
                y={Math.min(b.z, b.rear)}
                width={b.width}
                height={Math.abs(b.z - b.rear)}
                fill="#123d34"
                opacity={0.18}
              />
            ))}
        </g>
      ))}
      {points.length > 0 && (
        <polyline
          fill="none"
          stroke="#de5227"
          strokeWidth={4 * scale}
          points={points.map((p) => p.x + "," + p.z).join(" ")}
        />
      )}
      {places.map((p) => (
        <circle
          key={p.id}
          cx={p.x}
          cy={p.z}
          r={3 * scale}
          fill={p === target ? "#f3480f" : "#20554e"}
        />
      ))}
      {full &&
        zones.map((zone, i) => {
          const group = cells.filter((c) => c.district === zone);
          const c = group[Math.floor(group.length / 2)];
          return (
            <text
              key={i}
              x={c.x}
              y={c.z - 14}
              textAnchor="middle"
              fontSize="7"
              fontWeight="700"
              fill="#173d38"
            >
              {zone}
            </text>
          );
        })}
      {target && (
        <circle
          cx={target.x}
          cy={target.z}
          r={7 * scale}
          stroke="#e45219"
          strokeWidth={2 * scale}
          fill="none"
        />
      )}
      <circle
        cx={player.x}
        cy={player.z}
        r={6 * scale}
        fill="#1955cd"
        stroke="white"
        strokeWidth={2 * scale}
      />
    </svg>
  );
}
export function Guide({
  x,
  z,
  quality,
  change,
}: {
  x: number;
  z: number;
  quality: number;
  change: (value: number) => void;
}) {
  const [open, toggle] = useState(false),
    [query, search] = useState(""),
    [target, pick] = useState<(typeof places)[number]>(),
    [visited, update] = useState<string[]>([]);
  const [filter, select] = useState("");
  const [meter, show] = useState(false);
  const [reading, sample] = useState({ ...stats });
  useEffect(() => {
    function press(e: KeyboardEvent) {
      if (e.code === "Escape") toggle(false);
      if (
        e.code === "KeyM" &&
        !e.repeat &&
        !(e.target instanceof HTMLInputElement)
      )
        toggle((v) => !v);
    }
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, []);
  useEffect(() => {
    if (open)
      counter()
        .then((v) => update(v.visited))
        .catch(() => update([]));
  }, [open]);
  useEffect(() => {
    if (meter) {
      const timer = setInterval(() => sample({ ...stats }), 900);
      return () => clearInterval(timer);
    }
  }, [meter]);
  const player = { x, z };
  const district = current(x, z)?.district;
  const nearby = sites.find(
    (s) => Math.hypot(x - s.desk[0], z - s.desk[1]) < 1.95,
  );
  const path = target ? route(player, target) : [];
  const remaining = meters(path);
  const q = query
    .toLowerCase()
    .replace(/^nearest /, "")
    .trim();
  const results = places
    .filter(
      (p) =>
        (!filter || filter === p.district) &&
        [p.name, p.district, p.category, aliases[p.id]]
          .join(" ")
          .toLowerCase()
          .includes(q),
    )
    .sort((a, b) => distance(player, a) - distance(player, b));
  return (
    <>
      <button
        className="mini"
        onClick={() => toggle(true)}
        aria-label="City map"
      >
        {drawing(player, false, path, target)}
        <strong>{district} · M</strong>
      </button>
      {target && !open && (
        <button className="guide" onClick={() => pick(undefined)}>
          {target.name} ·{" "}
          {distance(player, target) < 3 ? "Here" : Math.round(remaining) + " m"}{" "}
          ×
        </button>
      )}
      {open && (
        <section className="atlas" role="dialog" aria-label="LifeLingo City">
          <div className="legend">
            <div className="line">
              <h2>LifeLingo City</h2>
              <button onClick={() => toggle(false)}>Close</button>
            </div>
            <input
              autoFocus
              aria-label="Find a place"
              value={query}
              onChange={(e) => search(e.target.value)}
              placeholder="Nearest coffee shop…"
            />
            <select
              value={filter}
              aria-label="District"
              onChange={(e) => select(e.target.value)}
            >
              <option value="">All districts</option>
              {zones.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
            <div className="results">
              {!results.length && <p>No matching locations.</p>}
              {results.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    pick(p);
                    toggle(false);
                  }}
                >
                  {visited.includes(p.id) ? "✓ " : ""}
                  {p.name}
                  <small>
                    {p.district} · {Math.round(distance(player, p))} m
                  </small>
                </button>
              ))}
            </div>
            <div className="line">
              <select
                aria-label="Quality"
                value={quality}
                onChange={(e) => change(Number(e.target.value))}
              >
                {["Low", "Medium", "High", "Ultra"].map((n, i) => (
                  <option key={n} value={i}>
                    {n}
                  </option>
                ))}
              </select>
              <button onClick={() => show(!meter)}>Stats</button>
            </div>
          </div>
          <div>
            {drawing(player, true, path, target)}
            <small>
              {nodes.length} junctions · {visited.length} counters visited ·
              Select a stop to navigate
            </small>
          </div>
        </section>
      )}
      {!open && nearby && cab.phase === "CRUISING" && (
        <Desk site={nearby} onVisit={update} />
      )}
      {meter && (
        <div className="perf">
          {reading.fps.toFixed(1)} FPS · {reading.ms.toFixed(1)} ms ·{" "}
          {reading.calls} calls · {reading.triangles} tris · {reading.neighbors}{" "}
          cells · {reading.active} staff · {reading.vehicles}/{fleet.length}{" "}
          vehicles · {people.length} walkers · F3 paths
        </div>
      )}
    </>
  );
}
