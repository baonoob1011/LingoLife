import { create } from "zustand";
export type Visitor = {
  key: string;
  pose: { x: number; z: number; yaw: number; seat: number };
};
export const presence = create(() => ({
  others: [] as Visitor[],
  x: 0,
  z: -1,
  yaw: 0,
}));
