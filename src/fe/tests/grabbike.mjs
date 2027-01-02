import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build } from "vite";

const [{ output }] = await build({
  logLevel: "silent",
  plugins: [
    {
      name: "grab-traffic-fixture",
      transform(source, id) {
        if (id.endsWith("/engine/grabBike.ts"))
          return (
            source +
            '\nexport {acceptVehicleSnapshot} from "./vehicleSyncRuntime";export { step as stepTraffic, fleet } from "./traffic";export {intersectsBike} from "./bikeCollision";'
          );
      },
    },
  ],
  build: {
    write: false,
    lib: { entry: "src/engine/grabBike.ts", formats: ["es"] },
  },
});

const {
  grabBikes,
  stepGrabBikes,
  stepTraffic,
  fleet,
  intersectsBike,
  openGrabBikeDialog,
  selectGrabBikeDestination,
  putOnGrabBikeHelmet,
  startGrabBikeRide,
  stopGrabBikeNow,
  payAndExitGrabBike,
  cancelGrabBikeRide,
  transitionGrabBike,
  getGrabBikeSyncSnapshots,
  useGrabBike,
} = await import(
  "data:text/javascript;base64," +
    Buffer.from(output[0].code).toString("base64")
);

test("GrabBike GLB asset is valid glTF binary", () => {
  const bytes = readFileSync("public/assets/3d/vehicles/grabbike.glb");
  assert.equal(bytes.toString("ascii", 0, 4), "glTF");
  assert.equal(bytes.readUInt32LE(8), bytes.length);
});

test("GrabBike ride state machine validates transitions and prevents duplicate bookings", () => {
  const bike1 = grabBikes[0];
  const bike2 = grabBikes[1];
  cancelGrabBikeRide();

  assert.equal(openGrabBikeDialog(bike1, "p1"), true);
  assert.equal(bike1.rideState, "WAITING_FOR_PASSENGER");
  // Prevent duplicate booking by same passenger on another bike
  assert.equal(openGrabBikeDialog(bike2, "p1"), false);
  // Prevent another passenger occupying the same seat
  assert.equal(openGrabBikeDialog(bike1, "p2"), false);

  // Invalid jump directly to COMPLETED throws
  assert.throws(() => transitionGrabBike(bike1, "COMPLETED"));

  const quote = selectGrabBikeDestination("market", "GS25");
  assert.ok(quote && quote.fareVnd >= 15000);
  assert.equal(putOnGrabBikeHelmet(), true);
  assert.equal(startGrabBikeRide(), true);
  assert.equal(bike1.rideState, "IN_TRANSIT");

  assert.equal(stopGrabBikeNow(), true);
  assert.equal(bike1.rideState, "ARRIVED");
  assert.equal(payAndExitGrabBike(), true);
  assert.equal(bike1.rideState, "AVAILABLE");
  assert.equal(useGrabBike.getState().activeBikeId, null);
});

test("GrabBike multiplayer AOI snapshot includes only nearby dynamic fields", () => {
  const near = getGrabBikeSyncSnapshots(grabBikes[0].x, grabBikes[0].z, 10);
  assert.ok(near.some((s) => s.vehicleId === grabBikes[0].vehicleId));
  const sample = near[0];
  assert.deepEqual(Object.keys(sample).sort(), [
    "driverId",
    "passengerId",
    "rideState",
    "speed",
    "vehicleId",
    "x",
    "yaw",
    "z",
  ]);
});

test("GrabBike reaches GS25 through live traffic and repeated signal changes", () => {
  const rider = grabBikes[0];
  assert.ok(openGrabBikeDialog(rider));
  assert.ok(selectGrabBikeDestination("market", "GS25"));
  assert.ok(startGrabBikeRide());
  const patrol = grabBikes.filter((bike) => bike.patrol);
  const initial = patrol.map((bike) => bike.travel);
  const dt = 0.025;
  for (let frame = 0; frame < 90 / dt; frame++) {
    stepTraffic(dt, frame * dt, rider.x, rider.z, false, null, grabBikes);
    assertSeparated();
    stepGrabBikes(dt, frame * dt, rider.x, rider.z);
    assertSeparated();
  }
  assert.equal(rider.rideState, "ARRIVED");
  assert.ok(payAndExitGrabBike());
  patrol.forEach((bike, index) => {
    assert.ok(Number.isFinite(bike.travel) && bike.travel > initial[index]);
  });
});

test("GrabBike GLB preserves skinned limbs and steering attachment hierarchy", () => {
  const bytes = readFileSync("public/assets/3d/vehicles/grabbike.glb");
  const gltf = JSON.parse(
    bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)),
  );
  const nodes = new Map(gltf.nodes.map((node) => [node.name, node]));
  const children = (name) =>
    nodes.get(name).children.map((i) => gltf.nodes[i].name);
  assert.ok(children("Fork").includes("Wheel_Front"));
  assert.ok(children("passengerSeatAnchor").includes("PassengerView"));
  for (const side of ["left", "right"]) {
    assert.ok(children("Handlebars").includes(side + "HandlebarAnchor"));
    for (const rider of ["Driver", "Passenger"])
      assert.ok(nodes.has(side + rider + "FootAnchor"));
  }
  for (const role of ["Driver", "Passenger"]) {
    const body = nodes.get(role + "Rig_Twill");
    const bones = gltf.skins[body.skin].joints.map((i) => gltf.nodes[i].name);
    for (const suffix of ["L", "R"]) {
      for (const part of [
        "UpperArm",
        "Forearm",
        "Hand",
        "Thigh",
        "Calf",
        "Foot",
      ]) {
        assert.ok(bones.includes(role + part + suffix));
      }
    }
    for (const { attributes } of gltf.meshes[body.mesh].primitives) {
      assert.ok(Number.isInteger(attributes.JOINTS_0));
      assert.ok(Number.isInteger(attributes.WEIGHTS_0));
    }
  }
});

function assertSeparated() {
  for (const bike of grabBikes) {
    for (const car of fleet)
      assert.ok(
        !intersectsBike(bike, car),
        bike.vehicleId + " overlaps " + car.kind,
      );
    for (const other of grabBikes)
      if (other !== bike) assert.ok(!intersectsBike(bike, other));
  }
}

test("GrabBike collider accounts for heading, parallel traffic and taxi mirrors", () => {
  assert.equal(grabBikes.length, 3);
  const taxi = { x: 0, z: 0, yaw: 0, kind: "taxi" };
  assert.ok(intersectsBike(taxi, { x: 0, z: 0, yaw: 0 }));
  assert.ok(!intersectsBike(taxi, { x: 0, z: 1.7, yaw: 0 }));
  assert.ok(intersectsBike(taxi, { x: 0, z: 1.7, yaw: Math.PI / 2 }));
});

test("a trapped scooter waits for rear clearance then backs into its own lane", async () => {
  const sim = await import(
    "data:text/javascript;base64," +
      Buffer.from(output[0].code).toString("base64") +
      "#head-on"
  );
  const bike = sim.grabBikes.find((unit) => unit.patrol);
  const bus = sim.fleet.find((car) => car.kind === "bus");
  Object.assign(bus, { x: 49, z: -1.7, yaw: Math.PI, speed: 0 });
  Object.assign(bike, {
    x: 45,
    z: -1.7,
    yaw: 0,
    speed: 0,
    stuckFor: 4,
    plan: [{ x: 60, z: -1.7 }],
  });
  for (let i = 0; i < 220; i++) {
    const { x, z } = bike;
    sim.stepGrabBikes(0.025, i * 0.025, i < 40 ? 44 : 100, i < 40 ? -1.7 : 100);
    if (i < 40) assert.equal(bike.x, 45);
    assert.ok(Math.hypot(bike.x - x, bike.z - z) < 0.1);
    assert.ok(!sim.intersectsBike(bike, bus));
  }
  assert.ok(bike.x < 41 && bike.z > 1);
});

test("restored junction traffic clears a trapped taxi without clipping", async () => {
  const sim = await import(
    "data:text/javascript;base64," +
      Buffer.from(output[0].code).toString("base64") +
      "#junction"
  );
  const poses = [
    [22.765, -1.469, 11.471],
    [41.797, -1.955, -53.387],
    [32.161, -1.7, -229.336],
    [25.006, 1.91, -199.169],
    [36.361, -1.7, -216.77],
  ];
  sim.acceptVehicleSnapshot(
    true,
    poses.map(([x, z, yaw], index) => ({
      index,
      x,
      z,
      yaw,
      speed: 0,
      turn: 0,
      station: false,
      doorOpen: 0,
      brake: true,
    })),
  );
  const dt = 0.025;
  for (let frame = 1; frame <= 2400; frame++) {
    const time = frame * dt;
    sim.stepTraffic(dt, time, 100, 100, false, null, sim.grabBikes);
    sim.stepGrabBikes(dt, time, 100, 100);
    for (const [i, v] of sim.fleet.entries()) {
      for (const other of [...sim.fleet.slice(i + 1), ...sim.grabBikes])
        assert.ok(
          !sim.intersectsBike(v, other),
          v.kind + " overlap at " + time,
        );
    }
  }
  for (const v of sim.fleet) assert.ok(v.travel > 20, v.kind + " stuck");
});

test("available GrabBike immediately separates if a fleet car spawns/teleports onto it", () => {
  const bike = grabBikes[0];
  const car = fleet[1];
  bike.rideState = "AVAILABLE";
  bike.x = car.x;
  bike.z = car.z;
  bike.yaw = car.yaw;
  assert.equal(intersectsBike(car, bike), true);
  stepGrabBikes(0.025, 1.0, 100, 100);
  assert.equal(intersectsBike(car, bike), false);
});
