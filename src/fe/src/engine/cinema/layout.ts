export const shows = [
  {
    title: "Sprite Fright",
    id: "_cMxraX_5RE",
    format: "Standard",
    time: "16:00",
    width: 12,
    accent: "#b72e48",
  },
  {
    title: "Sintel",
    id: "eRsGyueVLvQ",
    format: "Premium",
    time: "18:30",
    width: 13,
    accent: "#ac7138",
  },
  {
    title: "Tears of Steel",
    id: "R6MlUcmOul8",
    format: "Grand",
    time: "21:00",
    width: 15,
    accent: "#354995",
  },
];
export const doors = [-7, 0, 7];
export const hosts = [
  {
    role: "Ticket seller",
    x: -5,
    z: -0.95,
    line: "What movie would you like to see?",
  },
  {
    role: "Popcorn seller",
    x: 5,
    z: -0.95,
    line: "Would you like anything to eat or drink?",
  },
  {
    role: "Usher",
    x: 1.7,
    z: -6,
    line: "Can I help you find your seat or auditorium?",
  },
  {
    role: "Manager",
    x: -9,
    z: -4,
    line: "Do you have a question about subtitles?",
  },
  {
    role: "Cleaner",
    x: 9,
    z: -4,
    line: "Hi! The bins are beside the counters.",
  },
  { role: "Moviegoer", x: 6, z: 5, line: "What did you think of the movie?" },
];
export const fixtures: [string, number, number, number, number][] = [
  ["desk", -5, 0, 6, 0.85],
  ["desk", 5, 0, 6, 0.85],
  ["kiosk", -9, 2, 0.6, 0.82],
  ["kiosk", -9, 3.6, 0.6, 0.82],
  ["sofa", 8, 6, 3.6, 1],
  ["sofa", -6, 6, 3.6, 1],
  ["bin", 9, 0, 0.65, 0.65],
  ["bin", -9, 0, 0.65, 0.65],
  ["rope", -6.6, 2.5, 0.2, 2.8],
  ["rope", -3.4, 2.5, 0.2, 2.8],
];
export const rowCount = 6;
export const seatsPerRow = 10;
export const pitch = 1.55;
export const rowZ = (row: number) => -3 + row * pitch;
export const tier = (z: number) =>
  Math.max(0, Math.min(rowCount - 1, Math.floor((z + 4.1) / pitch))) * 0.21;
export const seats = shows.map((_, room) =>
  Array.from({ length: rowCount * seatsPerRow }, (_, i) => {
    const row = Math.floor(i / seatsPerRow),
      number = (i % seatsPerRow) + 1,
      center = (seatsPerRow + 1) / 2,
      x =
        Math.sign(number - center) *
        (1.25 + (Math.abs(number - center) - 0.5) * (room === 1 ? 1.14 : 0.99)),
      z = rowZ(row),
      y = tier(z),
      label = String.fromCharCode(65 + row) + number;
    return {
      id: room + "-" + label,
      room,
      label,
      row: row + 1,
      number,
      x,
      y,
      z,
      yaw: 0,
      sit: { x, y: y + 1.18, z: z - 0.15 },
      stand: { x, z: z - 0.78 },
      audience: i === 22 || i === 47,
      occupied: i === 22 || i === 47,
    };
  }),
);
export type Seat = (typeof seats)[number][number];

export function passable(room: number, x: number, z: number) {
  if (room < 0)
    return (
      Math.abs(x) < 10.6 &&
      Math.abs(z) < 8.6 &&
      !fixtures.some(
        ([, a, b, w, d]) =>
          Math.abs(x - a) < w / 2 + 0.27 && Math.abs(z - b) < d / 2 + 0.27,
      ) &&
      !hosts.some((h) => Math.hypot(x - h.x, z - h.z) < 0.57)
    );
  return (
    Math.abs(x) < 8.45 &&
    z > -10.7 &&
    z < 9.6 &&
    !seats[room].some(
      (s) => Math.abs(s.x - x) < 0.71 && Math.abs(s.z - z) < 0.61,
    )
  );
}

export function nearbySeat(room: number, x: number, z: number) {
  return seats[room].find(
    (s) => Math.abs(x - s.x) < 0.49 && z < s.z - 0.59 && z > s.z - 1.01,
  );
}
