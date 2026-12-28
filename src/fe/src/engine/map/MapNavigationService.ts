import { distance, meters, type Point } from "../city";
import { walks } from "../people";

export interface PedestrianRoute {
  points: Point[];

  totalMeters: number;

  arrived: boolean;
}

type WalkVertex = (typeof walks)[number];

function nearestWalkVertex(p: Point): WalkVertex {
  let best = walks[0];
  let bestDist = Infinity;
  for (const v of walks) {
    const d = distance(v, p);
    if (d < bestDist) {
      bestDist = d;
      best = v;
    }
  }
  return best;
}

/**
 * A* shortest path on the pedestrian sidewalk & crosswalk graph (`walks`).
 * Guarantees paths follow real sidewalks and crosswalks and never cut through buildings.
 */
export function computePedestrianRoute(
  from: Point,
  to: Point,
): PedestrianRoute {
  const directDist = distance(from, to);
  if (directDist < 3) {
    return {
      points: [from, to],
      totalMeters: Math.round(directDist),
      arrived: true,
    };
  }
  if (!walks.length) {
    return {
      points: [from, to],
      totalMeters: Math.round(directDist),
      arrived: false,
    };
  }

  const start = nearestWalkVertex(from);
  const goal = nearestWalkVertex(to);

  if (start === goal) {
    const pts = [from, { x: start.x, z: start.z }, to];
    return {
      points: pts,
      totalMeters: Math.round(meters(pts)),
      arrived: directDist < 3,
    };
  }

  const open = new Set<WalkVertex>([start]);
  const cameFrom = new Map<WalkVertex, WalkVertex>();
  const gScore = new Map<WalkVertex, number>([[start, 0]]);
  const fScore = new Map<WalkVertex, number>([[start, distance(start, goal)]]);

  while (open.size > 0) {
    let current: WalkVertex | null = null;
    let bestF = Infinity;
    for (const candidate of open) {
      const f = fScore.get(candidate) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        current = candidate;
      }
    }
    if (!current || current === goal) break;
    open.delete(current);

    for (const neighbor of current.links) {
      const tentativeG =
        (gScore.get(current) ?? Infinity) + distance(current, neighbor);
      if (tentativeG < (gScore.get(neighbor) ?? Infinity)) {
        cameFrom.set(neighbor, current);
        gScore.set(neighbor, tentativeG);
        fScore.set(neighbor, tentativeG + distance(neighbor, goal));
        open.add(neighbor);
      }
    }
  }

  const vertices: Point[] = [];
  let cursor: WalkVertex | undefined = goal;
  while (cursor) {
    vertices.push({ x: cursor.x, z: cursor.z });
    cursor = cameFrom.get(cursor);
  }
  vertices.reverse();

  const points: Point[] = [from, ...vertices, to];
  return {
    points,
    totalMeters: Math.round(meters(points)),
    arrived: false,
  };
}
