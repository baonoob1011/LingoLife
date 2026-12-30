import data from "../../public/assets/3d/city/index.json";
import {
  PARK_EAST_ROAD_X,
  PARK_NORTH_ROAD_Z,
  PARK_SOUTH_ROAD_Z,
  SOUTH_CATHEDRAL_ROAD_Z,
} from "./southExtension";

export const { cells, sites, bounds, grid, footprints } = data;
export const nodes = [
  ...data.nodes.map((node) => {
    if (node.id === "-1:0") {
      return { ...node, links: [...node.links, "-1:1"] };
    }
    if (node.id === "0:0") {
      return { ...node, links: [...node.links, "0:1"] };
    }
    if (node.id === "1:-1") {
      return { ...node, links: [...node.links, "1:-2"] };
    }
    if (node.id === "1:0") {
      return { ...node, links: [...node.links, "1:1"] };
    }
    return node;
  }),
  {
    id: "-1:1",
    x: bounds[0],
    z: SOUTH_CATHEDRAL_ROAD_Z,
    links: ["-1:0", "0:1"],
  },
  {
    id: "0:1",
    x: bounds[0] + grid.width,
    z: SOUTH_CATHEDRAL_ROAD_Z,
    links: ["0:0", "-1:1"],
  },
  {
    id: "1:-2",
    x: bounds[2],
    z: PARK_NORTH_ROAD_Z,
    links: ["1:-1", "2:-2"],
  },
  {
    id: "2:-2",
    x: PARK_EAST_ROAD_X,
    z: PARK_NORTH_ROAD_Z,
    links: ["1:-2", "2:1"],
  },
  {
    id: "2:1",
    x: PARK_EAST_ROAD_X,
    z: PARK_SOUTH_ROAD_Z,
    links: ["2:-2", "1:1"],
  },
  {
    id: "1:1",
    x: bounds[2],
    z: PARK_SOUTH_ROAD_Z,
    links: ["1:0", "2:1"],
  },
];

export function isPerimeterCornerNode(node: {
  x: number;
  z: number;
  links: readonly string[];
}): boolean {
  return (
    node.links.length <= 2 &&
    (node.z > bounds[3] ||
      node.x > bounds[2] ||
      node.z < bounds[1] ||
      (node.x === bounds[2] && (node.z < -40 || node.z > 8)))
  );
}
export type Site = (typeof sites)[number];
export const kit: Record<string, { triangles: number; url: string }> = {
  ...data.kit,
  Host0: { triangles: 220, url: "/assets/3d/city/Host0.glb" },
  Host1: { triangles: 220, url: "/assets/3d/city/Host1.glb" },
  Host2: { triangles: 220, url: "/assets/3d/city/Host2.glb" },
  Host3: { triangles: 220, url: "/assets/3d/city/Host3.glb" },
};
export const blocks = new Map(cells.map((c) => [c.id, c]));
export const current = (x: number, z: number) =>
  blocks.get(Math.round(x / grid.width) + ":" + Math.round(z / grid.depth));
export function allowed(x: number, z: number, r: number) {
  const cell = current(x, z);
  return (
    !!cell &&
    x > bounds[0] + r &&
    x < bounds[2] - r &&
    z > bounds[1] + r &&
    z < bounds[3] - r &&
    !cell.walls.some(
      ([a, b, c, d]) => x > a - r && x < c + r && z > b - r && z < d + r,
    )
  );
}

export type Point = { x: number; z: number };
export const distance = (a: Point, b: Point) =>
  Math.hypot(b.x - a.x, b.z - a.z);
const graph = new Map(nodes.map((n) => [n.id, n]));
export type StreetEdgeCost = (from: Point, to: Point) => number;

export function path(start: string, finish: string, edgeCost?: StreetEdgeCost) {
  if (edgeCost) {
    const costs = new Map([[start, 0]]);
    const previous = new Map<string, string>();
    const pending = new Set(graph.keys());
    while (pending.size) {
      let current: string | undefined;
      let currentCost = Infinity;
      for (const id of pending) {
        const cost = costs.get(id) ?? Infinity;
        if (cost < currentCost) {
          current = id;
          currentCost = cost;
        }
      }
      if (!current || !Number.isFinite(currentCost)) break;
      pending.delete(current);
      if (current === finish) break;
      const node = graph.get(current);
      if (!node) continue;
      for (const nextId of node.links) {
        if (!pending.has(nextId)) continue;
        const next = graph.get(nextId);
        if (!next) continue;
        const weight = Math.max(0.01, edgeCost(node, next));
        const candidate = currentCost + weight;
        if (candidate < (costs.get(nextId) ?? Infinity)) {
          costs.set(nextId, candidate);
          previous.set(nextId, current);
        }
      }
    }
    if (!costs.has(finish)) throw Error("Disconnected street");
    const route = [];
    for (let id = finish; id; id = previous.get(id) ?? "") {
      const node = graph.get(id);
      if (node) route.unshift(node);
    }
    return route;
  }

  const queue = [start],
    seen = new Map([[start, ""]]);
  for (const id of queue) {
    if (id === finish) break;
    for (const link of graph.get(id)?.links ?? [])
      if (!seen.has(link)) {
        seen.set(link, id);
        queue.push(link);
      }
  }
  if (!seen.has(finish)) throw Error("Disconnected street");
  const route: Point[] = [];
  for (let id = finish; id; id = seen.get(id)!) route.unshift(graph.get(id)!);
  return route;
}

export function route(from: Point, to: Point) {
  const a = current(from.x, from.z),
    b = current(to.x, to.z);
  if (!a || !b) {
    throw new Error(
      `Road endpoint outside city cells: from (${from.x}, ${from.z}), to (${to.x}, ${to.z})`,
    );
  }
  if (a.z === b.z)
    return [from, { x: from.x, z: a.z }, { x: to.x, z: b.z }, to];
  const choices = a.nodes.flatMap((i) =>
    b.nodes.map((j) => [
      from,
      { x: from.x, z: a.z },
      ...path(i, j),
      { x: to.x, z: b.z },
      to,
    ]),
  );
  return choices.sort((a, b) => meters(a) - meters(b))[0];
}
export const meters = (p: Point[]) =>
  p.slice(1).reduce((sum, node, i) => sum + distance(p[i], node), 0);
export function road(
  from: Point & { yaw: number },
  to: Point & { side: number },
  edgeCost?: StreetEdgeCost,
) {
  const a = current(from.x, from.z)!,
    b = current(to.x, to.z)!;
  const east = Math.cos(from.yaw) > 0;
  const first = a.nodes[east ? 1 : 0],
    last = b.nodes[to.side === 1 ? 0 : 1];
  const dest = { x: to.x, z: b.z + to.side * grid.berth };
  const start = { x: from.x, z: a.z };
  const direct =
    !edgeCost &&
    a.z === b.z &&
    (to.x - from.x) * to.side > 6 &&
    east === (to.side === 1);
  const points = [
    start,
    ...(direct ? [] : path(first, last, edgeCost)),
    { x: to.x, z: b.z },
  ];
  const way: Point[] = [from];
  for (let i = 1; i < points.length; i++) {
    const u = points[i - 1],
      v = points[i],
      len = distance(u, v);
    if (len < 0.1) continue;
    const dx = (v.x - u.x) / len,
      dz = (v.z - u.z) / len;
    const lane = (d: number) => ({
      x: u.x + dx * d - (grid.radius / 2) * dz,
      z: u.z + dz * d + (grid.radius / 2) * dx,
    });
    if (i > 1) way.push(lane(Math.min(3, len / 3)));
    way.push(lane(len - Math.min(3, len / 3)));
  }
  way.push(dest);
  return way.map(({ x, z }) => ({ x, z }));
}
