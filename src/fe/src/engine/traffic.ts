import { markers } from "./world";
const radius = 2.05,
  end = 19.4,
  straight = 2 * end,
  half = straight + Math.PI * radius;
export const length = half * 2;
export const ahead = (from: number, to: number) =>
  (to - from + length) % length;
export const stops = markers
  .filter((m) => m.objectId.startsWith("ENTRANCE_"))
  .map((m) => {
    const [x, , z] = m.position,
      side = Math.sign(z);
    return {
      id: m.locationId,
      x,
      z: side * 4.65,
      side,
      node: (side === 1 ? 0 : half) + end + x * side,
    };
  });
export function stop(id: string) {
  const result = stops.find((s) => s.id === id);
  if (!result) throw Error("Unknown stop");
  return result;
}
export function pose(node: number, offset = 0) {
  const side = node < half ? 1 : -1;
  const d = node % half;
  const angle = Math.max(0, d - straight) / radius;
  return {
    x: side * (Math.min(straight, d) - end + radius * Math.sin(angle)),
    z: side * (radius * Math.cos(angle) + offset),
    yaw: angle + (side === 1 ? 0 : Math.PI),
  };
}
export const fleet = [half + 10, 12, 36, half + 29, 24, half + 39].map(
  (node, index) => ({
    node,
    speed: 0,
    travel: 0,
    offset: 0,
    brake: false,
    kind: ["taxi", "sedan", "van", "suv", "bus", "truck"][index],
    ...pose(node),
  }),
);
export const taxi = fleet[0];
export const signals = [end + 16, half + end + 16];
export function overlaps(
  car: typeof taxi,
  x: number,
  z: number,
  margin = 0.28,
) {
  const c = Math.cos(car.yaw),
    s = Math.sin(car.yaw),
    dx = x - car.x,
    dz = z - car.z;
  return (
    Math.abs(dx * c - dz * s) < 2.1 + margin &&
    Math.abs(dx * s + dz * c) < 0.99 + margin
  );
}
export const free = (x: number, z: number) =>
  !fleet.some((c) => overlaps(c, x, z));
export function step(
  dt: number,
  time: number,
  x: number,
  z: number,
  passenger: boolean,
  target: number | null,
) {
  const red = time % 12 < 3;
  for (const car of fleet) {
    const left =
      car === taxi && target !== null
        ? Math.max(0, target - car.travel)
        : Infinity;
    let gap = left;
    for (const other of fleet)
      if (other !== car)
        gap = Math.min(gap, Math.max(0, ahead(car.node, other.node) - 6.4));
    if (red)
      for (const signal of signals) {
        const distance = ahead(car.node, signal);
        if (distance > 3) gap = Math.min(gap, Math.max(0, distance - 3.1));
      }
    if (!passenger) {
      const dx = x - car.x,
        dz = z - car.z,
        c = Math.cos(car.yaw),
        s = Math.sin(car.yaw);
      const forward = dx * c - dz * s;
      const crossing = [-16, 5, 16].some((v) => Math.abs(v - x) < 1.3);
      if (forward > 0 && Math.abs(dx * s + dz * c) < (crossing ? 2.3 : 1.5))
        gap = Math.min(gap, Math.max(0, forward - 2.65));
    }
    const speed = Math.min(
      car.node % half > straight - 2 ? 2.7 : 5.4,
      Math.sqrt(5 * gap),
    );
    car.brake = speed < car.speed || gap < 0.3;
    car.speed += Math.max(-dt * 4, Math.min(dt * 2.8, speed - car.speed));
    const move = Math.min(gap, car.speed * dt);
    const next = (car.node + move) % length;
    const offset =
      car === taxi
        ? Math.min(0.91, Math.max(0, car.offset - dt * 0.65, (6 - left) * 0.16))
        : 0;
    const p = pose(next, offset);
    if (!passenger && overlaps({ ...car, ...p }, x, z, 0.26)) {
      car.speed = 0;
      continue;
    }
    car.node = next;
    car.travel += move;
    car.offset = offset;
    Object.assign(car, p);
    if (gap <= move) car.speed = 0;
  }
  return red;
}
