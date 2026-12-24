import { Vector3, type Camera } from "three";

export type CafeSeat = {
  id: string;
  label: string;
  trigger: [number, number];
  seatPos: [number, number, number];
  standPos: [number, number];
  lookYaw: number;
  servePos: [number, number];
  drinkPos: [number, number, number];
  foodPos: [number, number, number];
};

export type CafeObjectAnchor = {
  id: string;
  label: string;
  pos: [number, number, number];
  radius: number;
};

// Extra colliders for Condiment Station + Trash Bin (right) and Lounge Sofa + Coffee Table (left)
export const CAFE_EXTRA_WALLS: [number, number, number, number][] = [
  [5.02, -4.55, 6.0, -2.85],
  [-6.0, -4.6, -4.52, -3.1],
];

export const CAFE_SEATS: CafeSeat[] = [
  {
    id: "lounge-sofa",
    label: "Lounge Sofa",
    trigger: [-4.05, -3.85],
    seatPos: [-5.32, 1.22, -3.85],
    standPos: [-3.98, -3.85],
    lookYaw: -Math.PI / 2,
    servePos: [-3.48, -3.55],
    drinkPos: [-4.65, 0.482, -3.98],
    foodPos: [-4.65, 0.482, -3.68],
  },
  {
    id: "window-table-left",
    label: "Leather Lounge Chair",
    trigger: [-2.65, -2.3],
    seatPos: [-3.25, 1.16, -2.84],
    standPos: [-2.55, -2.3],
    lookYaw: Math.PI - 0.32,
    servePos: [-2.42, -2.05],
    drinkPos: [-3.6, 0.472, -2.14],
    foodPos: [-3.95, 0.472, -1.84],
  },
  {
    id: "dining-table-right",
    label: "Wingback Armchair",
    trigger: [2.75, -8.3],
    seatPos: [3.52, 1.2, -8.84],
    standPos: [2.75, -8.25],
    lookYaw: Math.PI,
    servePos: [2.72, -7.85],
    drinkPos: [3.54, 0.802, -7.9],
    foodPos: [3.94, 0.802, -7.84],
  },
];

export const CAFE_OBJECTS: CafeObjectAnchor[] = [
  {
    id: "espresso-machine",
    label: "Espresso Machine",
    pos: [-1.38, 1.5, -8.0],
    radius: 2.35,
  },
  {
    id: "pastry-case",
    label: "Pastry Display Case",
    pos: [0.75, 1.42, -7.95],
    radius: 2.25,
  },
  {
    id: "pos-terminal",
    label: "POS Terminal",
    pos: [1.75, 1.4, -7.9],
    radius: 2.25,
  },
  {
    id: "menu-board",
    label: "Menu Board",
    pos: [3.95, 2.15, -11.5],
    radius: 4.4,
  },
  {
    id: "coffee-shelves",
    label: "Coffee Beans & Syrups",
    pos: [-3.75, 1.8, -11.5],
    radius: 4.3,
  },
  {
    id: "takeaway-cups",
    label: "Takeaway Cup & Sleeve",
    pos: [-0.68, 1.08, -7.82],
    radius: 2.1,
  },
  {
    id: "chalkboard",
    label: "Today's Specials Board",
    pos: [-2.15, 0.7, -6.15],
    radius: 2.1,
  },
  {
    id: "condiment-station",
    label: "Condiment Station",
    pos: [5.42, 1.0, -3.85],
    radius: 2.35,
  },
  {
    id: "trash-can",
    label: "Trash & Recycling Bin",
    pos: [5.42, 0.65, -3.12],
    radius: 2.1,
  },
  {
    id: "lounge-sofa",
    label: "Lounge Sofa & Books",
    pos: [-5.42, 0.7, -3.85],
    radius: 2.3,
  },
  {
    id: "laptop-desk",
    label: "Work Table & Laptop",
    pos: [-4.2, 0.9, -8.1],
    radius: 2.4,
  },
  {
    id: "restroom-sign",
    label: "Restroom Sign",
    pos: [5.75, 2.0, -8.0],
    radius: 2.6,
  },
  {
    id: "staff-only",
    label: "Employees Only Sign",
    pos: [-5.75, 2.0, -8.0],
    radius: 2.6,
  },
  {
    id: "pickup-counter",
    label: "Pickup Counter",
    pos: [0.0, 1.08, -7.65],
    radius: 2.2,
  },
];

export const playerRoomPos = { x: 0, z: -1.25 };

const forwardVec = new Vector3();
const toObjVec = new Vector3();

export function nearestCafeSeat(x: number, z: number): CafeSeat | null {
  let best: CafeSeat | null = null;
  let bestDist = 1.25;
  for (const seat of CAFE_SEATS) {
    const d = Math.hypot(x - seat.trigger[0], z - seat.trigger[1]);
    if (d < bestDist) {
      bestDist = d;
      best = seat;
    }
  }
  return best;
}

export function focusedCafeObject(
  camera: Camera,
  pointMode = false,
): CafeObjectAnchor | null {
  camera.getWorldDirection(forwardVec);
  let best: CafeObjectAnchor | null = null;
  let bestScore = -1;
  const reachScale = pointMode ? 1.35 : 1;
  const minAlign = pointMode ? 0.78 : 0.62;

  for (const obj of CAFE_OBJECTS) {
    toObjVec.set(
      obj.pos[0] - camera.position.x,
      obj.pos[1] - camera.position.y,
      obj.pos[2] - camera.position.z,
    );
    const dist = toObjVec.length();
    const maxDist = obj.radius * reachScale;
    if (dist > maxDist || dist < 0.35) continue;
    toObjVec.divideScalar(dist);
    const alignment = forwardVec.dot(toObjVec);
    if (alignment < minAlign) continue;
    const score = alignment * 2 - dist / maxDist;
    if (score > bestScore) {
      bestScore = score;
      best = obj;
    }
  }
  return best;
}
