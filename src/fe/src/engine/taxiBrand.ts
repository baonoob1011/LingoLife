/**
 * Centralized VinFast VF e34 Xanh SM Electric Taxi brand configuration.
 * Internal IDs ("taxi", "taxi-stand") stay unchanged for DB, traffic, and routing compatibility.
 */
export const TAXI_BRAND = {
  brandId: "xanhsm",
  vehicleId: "taxi",
  stationId: "taxi-stand",
  displayName: "Xanh SM Taxi",
  shortName: "XANH SM",
  stationName: "Xanh SM Taxi Station",
  stationRendering: {
    // Keep the thin facade panels clear of moving shadow-map self intersections.
    receiveShadow: false,
  },
  hailLabel: "Hail Xanh SM Taxi",
  enterLabel: "Enter Xanh SM Taxi",
  vehicleModel: "VinFast VF e34",
  vehicleAsset: "/assets/3d/vehicles/xanh-sm-taxi.glb",
  colors: {
    cyan: "#28BDBF",
    cyanDark: "#168B8E",
    cyanDeep: "#0D5E63",
    gold: "#FBCD48",
    white: "#FFFFFF",
    obsidian: "#121820",
  },
} as const;
