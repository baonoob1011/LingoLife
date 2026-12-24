import { Vector3, type Camera } from "three";

export type WallBox = [number, number, number, number];

/**
 * Colliders for Maple Gas & Cylinder Delivery (12m x 12m interior: x in [-6, 6], z in [-12, 0]).
 * Center corridor x = 0 stays completely clear from spawn (0, -1.25) to talk (0, -6.5).
 */
export const GAS_WALLS: WallBox[] = [
  // Order & Dispatch Counter (Z-COUNT)
  [-1.75, -8.15, 1.75, -7.05],
  // Back-left manager/dispatch desk & supply shelving
  [-5.75, -11.4, -2.55, -9.85],
  // Front-left customer waiting bench & showroom planter
  [-5.75, -1.75, -3.55, -0.75],
  // Accessories & Stove Showroom Shelf along left wall (Z-ACC)
  [-5.75, -6.9, -4.15, -2.1],
  // Cylinder Storage Cage along right-back (Z-STORE)
  [2.65, -11.4, 5.75, -6.05],
  // Digital Weight Scale plinth
  [2.05, -6.25, 2.75, -5.4],
  // Delivery Motorbike parked in front-right open bay (Z-BIKE)
  [2.5, -3.35, 4.95, -1.25],
];

export const GAS_SPAWN: [number, number] = [0, -1.25];
export const GAS_EXIT: [number, number] = [0, -0.5];
export const GAS_CLERK_POS: [number, number] = [0, -8.7];
export const GAS_TALK_POS: [number, number] = [0, -6.5];

/**
 * Outdoor coordinates of gas-station on Main Street (city/index.json:
 * entrance = [62.16, 4.8464], footprint z = 5.8464, facade wall ~5.47, side = 1).
 * Parked bike sits along the sidewalk curb facing +X (eastbound) clear of the doorway & rack.
 */
export const GAS_OUTDOOR_FRONT = {
  x: 62.16,
  z: 5.8464,
  entranceZ: 4.8464,
  side: 1,
  bikeX: 64.25,
  bikeZ: 4.48,
  bikeYaw: 0,
};

/** Sam Tran (Delivery Rider) interior navigation waypoints */
export const SAM_WAYPOINTS = {
  idle: [1.85, -7.8] as [number, number],
  storagePick: [2.4, -8.45] as [number, number],
  scaleCheck: [1.75, -5.85] as [number, number],
  aislePass: [1.7, -4.2] as [number, number],
  bikeLoad: [2.25, -2.3] as [number, number],
  bayCenter: [3.65, -2.25] as [number, number],
};

export type GasObjectAnchor = {
  id: string;
  label: string;
  zone: "Z-COUNT" | "Z-STORE" | "Z-ACC" | "Z-BIKE";
  pos: [number, number, number];
  radius: number;
};

/** 18 SRS-mandated Object Vocabulary interactive anchors (FR-CGS-02) */
export const GAS_OBJECT_ANCHORS: GasObjectAnchor[] = [
  // Cylinders & Storage (6)
  {
    id: "gas-cylinder-12kg",
    label: "12kg Gas Cylinder",
    zone: "Z-STORE",
    pos: [3.2, 0.55, -7.6],
    radius: 2.35,
  },
  {
    id: "gas-cylinder-45kg",
    label: "45kg Commercial Cylinder",
    zone: "Z-STORE",
    pos: [3.3, 0.85, -9.8],
    radius: 2.55,
  },
  {
    id: "portable-gas-canister",
    label: "Portable Gas Canister",
    zone: "Z-ACC",
    pos: [-4.45, 1.25, -3.0],
    radius: 2.2,
  },
  {
    id: "empty-tank-rack",
    label: "Empty Tank Rack",
    zone: "Z-STORE",
    pos: [4.55, 0.7, -6.55],
    radius: 2.4,
  },
  {
    id: "safety-seal",
    label: "Safety Seal",
    zone: "Z-STORE",
    pos: [2.95, 0.92, -6.9],
    radius: 2.15,
  },
  {
    id: "weight-scale",
    label: "Digital Weight Scale",
    zone: "Z-STORE",
    pos: [2.38, 0.75, -5.8],
    radius: 2.1,
  },
  // Accessories & Safety (6)
  {
    id: "gas-regulator",
    label: "Safety Gas Regulator",
    zone: "Z-ACC",
    pos: [-4.45, 1.22, -4.1],
    radius: 2.15,
  },
  {
    id: "gas-hose",
    label: "Reinforced Gas Hose",
    zone: "Z-ACC",
    pos: [-4.45, 0.85, -4.5],
    radius: 2.15,
  },
  {
    id: "cylinder-valve",
    label: "Cylinder Valve",
    zone: "Z-ACC",
    pos: [-4.45, 1.55, -4.9],
    radius: 2.15,
  },
  {
    id: "portable-stove",
    label: "Portable Gas Stove",
    zone: "Z-ACC",
    pos: [-4.45, 1.25, -5.65],
    radius: 2.2,
  },
  {
    id: "gas-leak-detector",
    label: "Gas Leak Detector",
    zone: "Z-ACC",
    pos: [-4.45, 1.62, -6.35],
    radius: 2.2,
  },
  {
    id: "fire-extinguisher",
    label: "Fire Extinguisher",
    zone: "Z-ACC",
    pos: [-5.45, 0.95, -7.8],
    radius: 2.4,
  },
  // Counter & Delivery (6)
  {
    id: "delivery-motorbike",
    label: "Delivery Motorbike",
    zone: "Z-BIKE",
    pos: [3.65, 0.85, -2.25],
    radius: 2.55,
  },
  {
    id: "rear-cargo-rack",
    label: "Rear Cargo Rack",
    zone: "Z-BIKE",
    pos: [3.65, 0.78, -3.02],
    radius: 2.45,
  },
  {
    id: "bungee-straps",
    label: "Bungee Straps",
    zone: "Z-BIKE",
    pos: [3.65, 1.12, -2.64],
    radius: 2.35,
  },
  {
    id: "hand-truck",
    label: "Cylinder Hand Truck",
    zone: "Z-STORE",
    pos: [2.65, 0.78, -9.0],
    radius: 2.2,
  },
  {
    id: "delivery-board",
    label: "Delivery Schedule Board",
    zone: "Z-COUNT",
    pos: [0.0, 2.15, -11.6],
    radius: 5.5,
  },
  {
    id: "deposit-receipt",
    label: "Deposit Receipt & POS",
    zone: "Z-COUNT",
    pos: [-0.95, 1.06, -7.42],
    radius: 2.1,
  },
];

const lookDir = new Vector3();
const toObj = new Vector3();

/** Finds the closest gas-shop object anchor the player is looking near (for [E] Inspect). */
export function focusedGasObject(camera: Camera): GasObjectAnchor | null {
  camera.getWorldDirection(lookDir);
  let best: GasObjectAnchor | null = null;
  let bestScore = -1;
  for (const obj of GAS_OBJECT_ANCHORS) {
    toObj.set(
      obj.pos[0] - camera.position.x,
      obj.pos[1] - camera.position.y,
      obj.pos[2] - camera.position.z,
    );
    const dist = toObj.length();
    if (dist > obj.radius || dist < 0.25) continue;
    toObj.divideScalar(dist);
    const dot = lookDir.dot(toObj);
    if (dot < 0.78) continue;
    const score = dot * 2.2 - dist * 0.32;
    if (score > bestScore) {
      bestScore = score;
      best = obj;
    }
  }
  return best;
}
