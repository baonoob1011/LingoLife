import { Matrix4, Vector3, type Camera } from "three";
import type { InteriorLayout } from "../contracts/interior";
import { interiorPlacements } from "./interior/layoutRuntime";
import { cafeFeaturePivots } from "./interior/assetRegistry";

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

const originalCafeSeats = [...CAFE_SEATS];

export function configureCafeSeats(layout: InteriorLayout | null): void {
  configureCafeAnchors(layout);
  if (!layout || (!layout.zones.length && !layout.instances.length)) {
    CAFE_SEATS.splice(0, CAFE_SEATS.length, ...originalCafeSeats);
    return;
  }
  const seats = [originalCafeSeats[0]];
  for (const { instance, matrix } of interiorPlacements(layout)) {
    const seat = instance.propertyOverrides?.seat as
      | {
          id: string;
          trigger: number[];
          seatPos: number[];
          standPos: number[];
          lookYaw: number;
          servePos: number[];
          drinkPos: number[];
          foodPos: number[];
        }
      | undefined;
    if (!seat || !seat.id) continue;
    const point = (p: number[]) =>
      new Vector3(p[0], p[1], p[2]).applyMatrix4(matrix);
    const flat = (p: number[]): [number, number] => {
      const v = point([p[0], 0, p[2]]);
      return [v.x, v.z];
    };
    const tuple = (p: number[]): [number, number, number] => {
      const v = point(p);
      return [v.x, v.y, v.z];
    };
    const direction = new Vector3(
      Math.sin(seat.lookYaw),
      0,
      Math.cos(seat.lookYaw),
    ).transformDirection(matrix);
    seats.push({
      id: seat.id,
      label:
        originalCafeSeats.find((s) => s.id === seat.id)?.label ?? instance.name,
      trigger: flat(seat.trigger),
      seatPos: tuple(seat.seatPos),
      standPos: flat(seat.standPos),
      servePos: flat(seat.servePos),
      drinkPos: tuple(seat.drinkPos),
      foodPos: tuple(seat.foodPos),
      lookYaw: Math.atan2(direction.x, direction.z),
    });
  }
  CAFE_SEATS.splice(0, CAFE_SEATS.length, ...seats);
}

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
  {
    id: "order-counter",
    label: "Order Counter",
    pos: [1.72, 2.38, -7.82],
    radius: 2.6,
  },
  {
    id: "coffee-cup",
    label: "Coffee Cup",
    pos: [-3.6, 0.85, -5.9],
    radius: 2.1,
  },
  {
    id: "window",
    label: "Cafe Window",
    pos: [-5.85, 1.85, -6.0],
    radius: 2.8,
  },
  {
    id: "pendant-light",
    label: "Pendant Light",
    pos: [-1.8, 3.05, -4.5],
    radius: 3.4,
  },
  {
    id: "sugar-dispenser",
    label: "Sugar Dispenser",
    pos: [5.38, 1.12, -4.25],
    radius: 2.0,
  },
  {
    id: "coffee-grinder",
    label: "Coffee Grinder",
    pos: [-0.56, 1.38, -8.16],
    radius: 2.1,
  },
  {
    id: "syrup-bottles",
    label: "Syrup Bottles",
    pos: [-0.13, 1.2, -8.08],
    radius: 2.0,
  },
  {
    id: "tip-jar",
    label: "Tip Jar",
    pos: [1.98, 1.16, -7.65],
    radius: 2.1,
  },
  {
    id: "coffee-table",
    label: "Coffee Table",
    pos: [-4.65, 0.5, -3.85],
    radius: 2.1,
  },
  {
    id: "floor-lamp",
    label: "Floor Lamp",
    pos: [-5.54, 1.48, -2.89],
    radius: 2.3,
  },
  {
    id: "dining-table",
    label: "Dining Table",
    pos: [3.52, 0.78, -2.25],
    radius: 2.2,
  },
  {
    id: "armchair",
    label: "Armchair",
    pos: [-3.25, 0.85, -2.84],
    radius: 2.2,
  },
  {
    id: "potted-plant",
    label: "Potted Plant",
    pos: [5.2, 1.05, -11.2],
    radius: 2.8,
  },
  {
    id: "framed-art",
    label: "Wall Art",
    pos: [-5.85, 2.05, -4.0],
    radius: 2.6,
  },
  {
    id: "area-rug",
    label: "Area Rug",
    pos: [0.0, 0.15, -4.3],
    radius: 2.5,
  },
  {
    id: "entrance-door",
    label: "Entrance Door",
    pos: [0.0, 1.55, -0.18],
    radius: 2.5,
  },
  {
    id: "wait-here-mat",
    label: "Queue Sign",
    pos: [1.76, 0.12, -6.55],
    radius: 2.2,
  },
  {
    id: "milk-carafe",
    label: "Milk Carafe",
    pos: [5.62, 1.08, -3.51],
    radius: 2.1,
  },
];

const originalCafeObjects = [...CAFE_OBJECTS];
const anchorFeatures: Record<string, string> = {
  "espresso-machine": "CAFE-ESPRESSO",
  "pastry-case": "CAFE-PASTRY",
  "pos-terminal": "CAFE-POS",
  "takeaway-cups": "CAFE-COUNTER-DECOR",
  "pickup-counter": "CAFE-COUNTER",
};

function configureCafeAnchors(layout: InteriorLayout | null): void {
  if (!layout || (!layout.zones.length && !layout.instances.length)) {
    CAFE_OBJECTS.splice(0, CAFE_OBJECTS.length, ...originalCafeObjects);
    return;
  }
  const placements = new Map(
    interiorPlacements(layout).map((p) => [p.instance.code, p]),
  );
  const anchors = originalCafeObjects.flatMap((anchor) => {
    const feature = anchorFeatures[anchor.id];
    if (!feature) return [anchor];
    const placement = placements.get(feature);
    const pivot = cafeFeaturePivots[feature];
    if (!placement || !pivot) return [];
    const transform = placement.matrix
      .clone()
      .multiply(new Matrix4().makeTranslation(-pivot[0], -pivot[1], -pivot[2]));
    const pos = new Vector3(...anchor.pos).applyMatrix4(transform);
    return [
      { ...anchor, pos: [pos.x, pos.y, pos.z] as [number, number, number] },
    ];
  });
  CAFE_OBJECTS.splice(0, CAFE_OBJECTS.length, ...anchors);
}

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
