/**
 * Centralized VinBus Electric Bus brand & route configuration.
 * Internal vehicle ID ("bus") stays unchanged for traffic, route, and multiplayer compatibility.
 */
export const BUS_BRAND = {
  brandId: "vinbus",
  vehicleId: "bus",
  displayName: "VinBus Electric Bus",
  shortName: "VINBUS",
  vehicleAsset: "/assets/3d/vehicles/vinbus.glb",
  route: {
    number: "E02",
    destination: "PUBLIC PARK",
    corridor: "MAPLE ST · CITY LOOP",
  },
  colors: {
    ecoGreen: "#58C405",
    leafGreen: "#45A304",
    deepBlack: "#11161C",
    white: "#FFFFFF",
    ledAmber: "#FACC15",
  },
} as const;
