import { create } from "zustand";

export interface RoomVisitor {
  key: string;

  pose: { x: number; z: number; yaw: number; seat: number };
}

export const pharmacyPresence = create(() => ({
  x: 0,
  z: -1.25,
  yaw: 0,
  others: [] as RoomVisitor[],
}));
