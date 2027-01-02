/**
 * Centralized VinBus Electric Bus brand & route configuration.
 * Internal vehicle ID ("bus") stays unchanged for traffic, route, and multiplayer compatibility.
 */
export const BUS_BRAND = {
  brandId: "vinbus",
  vehicleId: "bus",
  displayName: "VinBus Electric Bus",
  shortName: "VINBUS",
  vehicleAsset: "/assets/3d/vehicles/vinbus.glb?v=2",
  route: {
    number: "E02",
    destination: "CITY LOOP",
    corridor: "MAPLE ST · CATHEDRAL · JARDIN ROYAL",
  },
  passengers: {
    roles: ["Student", "Shopper", "Visitor", "Commuter"],
    seats: [
      { x: -1.75, z: -0.64 },
      { x: -1.75, z: 0.64 },
      { x: -1.07, z: -0.64 },
      { x: -1.07, z: 0.64 },
      { x: -0.39, z: -0.64 },
      { x: 0.89, z: 0.64 },
    ],
    // Center of the middle Door_RR opening (blade spans X in [-0.44, +0.44], hinge at X = +0.44).
    door: { x: 0.0, z: 0.95 },
    seatHeight: 0.35,
    floorHeight: 0.36,
    doorSeconds: 0.7,
    transferSeconds: 2.2,
    minDwellSeconds: 1.2,
    stopDetectionRadius: 4,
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

export const BUS_STOPS = [
  {
    id: "bus-stop",
    name: "Maple Street",
    from: "1:0",
    to: "0:0",
    curb: [60.92, -4.27],
    queueFacing: [0, 1],
  },
  {
    id: "public-park",
    name: "North Public Park",
    from: "1:-1",
    to: "0:-1",
    curb: [42.28, -36.6],
    queueFacing: [0, 1],
  },
  {
    id: "cathedral-south",
    name: "St. Maple Cathedral",
    from: "0:1",
    to: "-1:1",
    curb: [0, 39.8],
    queueFacing: [0, 1],
  },
  {
    id: "jardin-royal",
    name: "Jardin Royal",
    from: "1:0",
    to: "1:-1",
    curb: [75, -20],
    queueFacing: [-1, 0],
  },
] as const;
