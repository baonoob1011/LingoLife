/**
 * Centralized VinFast VF 3 electric mini SUV brand & variant configuration.
 * Reuses a single shared GLB across all 7 configurable color variants with 3-tier LOD.
 */
export type Vf3ColorKey =
  "yellow" | "white" | "red" | "blue" | "green" | "pink" | "gray";

export const VF3_COLORS: Record<
  Vf3ColorKey,
  { name: string; body: string; roof: string }
> = {
  yellow: { name: "Summer Yellow", body: "#F2C929", roof: "#111419" },
  white: { name: "Infinity Blanc", body: "#F2F4F7", roof: "#111419" },
  red: { name: "Crimson Red", body: "#C8232C", roof: "#111419" },
  blue: { name: "Zenith Blue", body: "#2563EB", roof: "#111419" },
  green: { name: "Urban Mint", body: "#5FA88F", roof: "#111419" },
  pink: { name: "Rose Pink", body: "#E98EB0", roof: "#111419" },
  gray: { name: "Urban Gray", body: "#6B7280", roof: "#6B7280" },
};

export const VF3_BRAND = {
  brandId: "vinfast-vf3",
  displayName: "VinFast VF 3",
  vehicleAsset: "/assets/3d/vehicles/vinfast-vf3.glb",
  wheelRadius: 0.31,
  lodDistances: {
    lod0Max: 16,
    lod1Max: 30,
    cullMax: 45,
  },
  // Maps generic passenger car fleet kinds to configurable official VF 3 colors (Yellow primary!)
  colorByKind: {
    sedan: "yellow" as Vf3ColorKey,
    suv: "blue" as Vf3ColorKey,
    hatchback: "red" as Vf3ColorKey,
    estate: "green" as Vf3ColorKey,
  },
} as const;

export function isVf3PassengerCar(
  kind: string,
): kind is keyof typeof VF3_BRAND.colorByKind {
  return kind in VF3_BRAND.colorByKind;
}

export function getVf3ColorVariant(kind: string) {
  return isVf3PassengerCar(kind)
    ? VF3_COLORS[VF3_BRAND.colorByKind[kind]]
    : VF3_COLORS.yellow;
}
