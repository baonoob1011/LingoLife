import { create } from "zustand";
import type { CafeSeat } from "../cafeObjects";
import type { InteriorLayout } from "../../contracts/interior";
import { interiorPlacements } from "../interior/layoutRuntime";
import { Matrix4, Vector3 } from "three";
export const brand = "GS25";
import products from "./products.json";
const root = "/assets/3d/products/";
const dimensions: Record<string, number[]> = {
  bag: [0.18, 0.28, 0.078],
  bar: [0.086, 0.194, 0.03],
  box: [0.165, 0.235, 0.075],
  tray: [0.233, 0.083, 0.175],
  loaf: [0.19, 0.16, 0.14],
  soap: [0.11, 0.225, 0.07],
  tube: [0.084, 0.18, 0.055],
  cup: [0.145, 0.16, 0.145],
  bottle: [0.093, 0.255, 0.093],
  can: [0.084, 0.163, 0.084],
  carton: [0.098, 0.209, 0.085],
  coffee: [0.1, 0.155, 0.1],
  onigiri: [0.144, 0.129, 0.055],
  sandwich: [0.16, 0.155, 0.075],
  tub: [0.131, 0.125, 0.131],
};
export const productAssetRegistry = products.map((product) => ({
  ...product,
  dimensions: dimensions[product.family],
  asset: root + "shelf.glb",
  material: "Printed coating",
  texture: root + "labels.ktx2",
  lod: {
    inspect: root + "inspect.glb",
    label: root + product.id + ".webp",
    range: 8,
  },
  interaction: { action: "inspect", sku: product.id },
}));
export const catalog = productAssetRegistry;
export const zones = [...new Set(catalog.map((p) => p.category))].map(
  (name, i) => ({
    name,
    x: i < 8 ? (i % 2 ? 3.7 : -3.7) : (i - 9.5) * 4.4,
    z: i < 8 ? -7 - 4 * Math.floor(i / 2) : -23.3,
    w: i < 8 ? 5.4 : 4.24,
    items: catalog.filter((p) => p.category === name),
  }),
);
let managedShelves: { inverse: Matrix4; width: number; name: string }[] | null =
  null;
let managedCheckouts:
  { inverse: Matrix4; halfX: number; name: string }[] | null = null;
const shelfPoint = new Vector3();
export function setStoreInteriorLayout(layout: InteriorLayout | null): void {
  managedCheckouts =
    !layout || (!layout.zones.length && !layout.instances.length)
      ? null
      : interiorPlacements(layout).flatMap(({ renderer, matrix }) => {
          if (renderer !== "gs25-checkout" && renderer !== "gs25-self-checkout")
            return [];
          const self = renderer === "gs25-self-checkout";
          return [
            {
              inverse: matrix.clone().invert(),
              halfX: self ? 0.5 : 1.95,
              name: self ? "Self-checkout" : "Checkout",
            },
          ];
        });
  managedShelves =
    !layout || (!layout.zones.length && !layout.instances.length)
      ? null
      : interiorPlacements(layout).flatMap(({ renderer, instance, matrix }) => {
          if (renderer !== "gs25-shelf" && renderer !== "gs25-cooler")
            return [];
          const zone = zones.find(
            (item) => item.name === instance.propertyOverrides?.catalogCategory,
          );
          return zone
            ? [
                {
                  inverse: matrix.clone().invert(),
                  width: zone.w,
                  name: zone.name,
                },
              ]
            : [];
        });
}
export const money = (c: number) => "$" + (c / 100).toFixed(2);
export const stations = [
  "Make coffee",
  "Add hot water",
  "Prepare instant noodles",
  "Use microwave",
  "Get ice",
];
export const seats: CafeSeat[] = Array.from({ length: 4 }, (_, i) => {
  const x = 3.4 + i * 1.55;
  return {
    id: "market-" + i,
    label: "Window seat",
    seatPos: [x, 1.24, -1.65],
    standPos: [x, -2.48],
    trigger: [x, -2.48],
    lookYaw: Math.PI,
    servePos: [x, -2.5],
    foodPos: [x, 1, -0.85],
    drinkPos: [x + 0.25, 1, -0.85],
  };
});
export const actors: [string, number, number, number][] = [
  ["Cashier", -4.4, -1.75, Math.PI],
  ["Manager", -7, -2, Math.PI],
  ["Stock clerk", -5, -12.1, 0],
  ["Cook", 8.65, -16, 1.57],
  ["Cleaner", 8.6, -3, 0],
  ["Customer", 4, -16.1, 0],
  ["Customer", -6, -21.85, Math.PI],
];
export const walls = [
  ...zones.map(({ x, z, w }) => [x - w / 2, z - 0.58, x + w / 2, z + 0.58]),
  [-6.5, -3.35, -2.6, -2.45],
  [-8.6, -3.4, -7.5, -2.55],
  [-2, -1.7, -1, -0.65],
  [2, -1.25, 9, -0.3],
  [8.7, -14.6, 10, -5.4],
  [-10, -20, -8, -14],
  ...seats.map(({ seatPos: [x] }) => [x - 0.31, -1.96, x + 0.31, -1.34]),
  ...actors.map(([, x, z]) => [x - 0.23, z - 0.23, x + 0.23, z + 0.23]),
];
export function action(x: number, z: number) {
  if (Math.hypot(x + 1.5, z + 1.2) < 1.2) return "Pick up basket";
  if (managedCheckouts) {
    const checkout = managedCheckouts.find(({ inverse, halfX }) => {
      shelfPoint.set(x, 0, z).applyMatrix4(inverse);
      return (
        Math.abs(shelfPoint.x) < halfX + 0.5 && Math.abs(shelfPoint.z) < 2.1
      );
    });
    if (checkout) return checkout.name;
  } else if (z > -5 && x < -2.4) return x < -7 ? "Self-checkout" : "Checkout";
  if (x > 7.25 && z < -5.1 && z > -15)
    return stations[Math.min(4, Math.max(0, Math.round((-z - 6.4) / 1.8)))];
  const npc = actors.find(([, a, b]) => Math.hypot(a - x, b - z) < 1.15);
  if (npc) return "Ask " + npc[0];
  if (managedShelves) {
    return (
      managedShelves.find(({ inverse, width }) => {
        shelfPoint.set(x, 0, z).applyMatrix4(inverse);
        return (
          Math.abs(shelfPoint.x) < width / 2 + 0.42 &&
          Math.abs(shelfPoint.z) < 1.87
        );
      })?.name ?? ""
    );
  }
  const zone = zones.find(
    (a) => Math.abs(a.x - x) < a.w / 2 + 0.42 && Math.abs(a.z - z) < 1.87,
  );
  return zone?.name ?? "";
}
export const store = create(() => ({
  panel: "",
  basket: false,
  items: [] as number[],
  owned: [] as number[],
  eating: "",
}));
