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
  passengers: {
    roles: ["Student", "Shopper", "Visitor", "Commuter"],
    count: 4,
    stopIds: ["bus-stop", "public-park"],
    seats: [
      { x: -1.55, z: -0.48 },
      { x: -1.55, z: 0.48 },
      { x: -0.65, z: -0.48 },
      { x: -0.65, z: 0.48 },
      { x: 1.25, z: -0.48 },
      { x: 1.25, z: 0.48 },
    ],
    door: { x: 0.44, z: 0.95 },
    seatHeight: 0.52,
    doorSeconds: 0.8,
    transferSeconds: 2.2,
    minDwellSeconds: 1.2,
    queueSpacing: 0.95,
  },
  colors: {
    ecoGreen: "#58C405",
    leafGreen: "#45A304",
    deepBlack: "#11161C",
    white: "#FFFFFF",
    ledAmber: "#FACC15",
  },
} as const;
