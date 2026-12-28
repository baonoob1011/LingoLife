import type { Camera } from "three";

type Anchor = { x: number; y: number; z: number };

type Seat = {
  occupied: boolean;
  sit: Anchor;
  stand: Pick<Anchor, "x" | "z">;
  y: number;
  yaw: number;
};

export function sit(camera: Camera, seat: Seat, focus?: Anchor) {
  if (seat.occupied) return false;
  seat.occupied = true;
  const { x, y, z } = seat.sit;
  camera.position.set(x, y, z);
  camera.rotation.set(0, seat.yaw, 0);
  if (focus) camera.lookAt(focus.x, focus.y, focus.z);
  return true;
}

export function stand(camera: Camera, seat: Seat, eyeHeight: number) {
  seat.occupied = false;
  camera.position.set(seat.stand.x, seat.y + eyeHeight, seat.stand.z);
  camera.rotation.set(0, seat.yaw, 0);
}
