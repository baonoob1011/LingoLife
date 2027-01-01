import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "vite";

const { bounds } = JSON.parse(readFileSync("public/assets/3d/city/index.json"));

async function loadModule(entry, tag = "") {
  const [{ output }] = await build({
    logLevel: "silent",
    build: {
      write: false,
      lib: { entry, formats: ["es"] },
    },
  });
  return import(
    "data:text/javascript;base64," +
      Buffer.from(output[0].code).toString("base64") +
      tag
  );
}

const lanesMod = await loadModule("src/engine/lanes.ts");
const bikeMod = await loadModule("src/engine/bikeCollision.ts");

test("weighted pathfinding detours around lanes blocked by stalled or outside-driver vehicles", () => {
  const { lanes, findLaneRoute, lanePoint } = lanesMod;
  // From 1:0 -> 0:0 to 0:-1 -> 1:-1: direct goes via 0:0 -> 0:-1; detour goes via 0:0 -> -1:0 -> -1:-1 -> 0:-1
  const start = lanes.find((l) => l.a.id === "1:0" && l.b.id === "0:0");
  const goal = lanes.find((l) => l.a.id === "0:-1" && l.b.id === "1:-1");
  assert.ok(start && goal, "expected start and goal lanes");

  const cleanRoute = findLaneRoute(start, goal, { time: 0, vehicles: [] });
  assert.ok(cleanRoute.length >= 2);
  const middleLane = cleanRoute[1];
  const blockerPos = lanePoint(middleLane, 12);
  const dx = Math.sign(middleLane.b.x - middleLane.a.x);
  const dz = Math.sign(middleLane.b.z - middleLane.a.z);
  const blockerYaw = Math.atan2(-dz, dx);

  // Place an outside-driver vehicle on the shortest intermediate lane
  const detourRoute = findLaneRoute(start, goal, {
    time: 0,
    vehicles: [
      {
        vehicle: {},
        x: blockerPos.x,
        z: blockerPos.z,
        yaw: blockerYaw,
        speed: 0,
        blockedFor: 5,
        outside: true,
      },
    ],
  });
  assert.notEqual(
    detourRoute[1],
    middleLane,
    "vehicle should detour around lane with outside driver",
  );

  // Also test multiple stalled vehicles on the shortest intermediate lane
  const stalledDetour = findLaneRoute(start, goal, {
    time: 0,
    vehicles: [
      {
        vehicle: {},
        x: blockerPos.x,
        z: blockerPos.z,
        yaw: blockerYaw,
        speed: 0,
        blockedFor: 4.5,
        outside: false,
      },
      {
        vehicle: {},
        x: blockerPos.x - dx * 6,
        z: blockerPos.z - dz * 6,
        yaw: blockerYaw,
        speed: 0,
        blockedFor: 4.5,
        outside: false,
      },
    ],
  });
  assert.notEqual(
    stalledDetour[1],
    middleLane,
    "vehicle should detour around lane with stalled vehicles",
  );
});

test("hysteresis prevents unnecessary rerouting when cost savings are small", () => {
  const { lanes, rerouteAtJunction, lanePoint } = lanesMod;
  const incoming = lanes.find((l) => l.a.id === "1:0" && l.b.id === "0:0");
  const outgoing = lanes.find((l) => l.a.id === "0:0" && l.b.id === "0:-1");
  const goal = lanes.find((l) => l.a.id === "0:-1" && l.b.id === "1:-1");
  assert.ok(incoming && outgoing && goal);

  const car = {
    goal,
    kind: "sedan",
    plan: [],
    laneRoute: [incoming, outgoing, goal],
    blockedFor: 4,
    rerouteCooldown: 0,
    junctionWaitSince: 0,
  };

  // With empty roads, current shortest branch should not reroute
  const changed = rerouteAtJunction(car, incoming, outgoing, {
    time: 0,
    vehicles: [],
  });
  assert.equal(changed, false);

  // With an outside driver blocking outgoing, hysteresis threshold is easily exceeded
  const pos = lanePoint(outgoing, 10);
  const rerouted = rerouteAtJunction(car, incoming, outgoing, {
    time: 0,
    vehicles: [
      {
        vehicle: {},
        x: pos.x,
        z: pos.z,
        yaw: Math.PI / 2,
        speed: 0,
        blockedFor: 6,
        outside: true,
      },
    ],
  });
  assert.equal(rerouted, true);
  assert.ok(car.rerouteCooldown >= 3);
  assert.equal(car.blockedFor, 0);
});

test("300-second full-fleet simulation has zero overlaps, zero gridlocks > 15s, and stays within road bounds", async () => {
  const traffic = await loadModule("src/engine/traffic.ts", "#sim300");
  const { intersectsBike } = bikeMod;
  const dt = 0.05;
  const totalSeconds = 300;
  const steps = Math.round(totalSeconds / dt);
  let maxBlocked = 0;
  let visitedParkLoop = false;

  // Verify initial spawn has zero vehicle-to-vehicle overlaps
  for (let i = 0; i < traffic.fleet.length; i++) {
    for (let j = i + 1; j < traffic.fleet.length; j++) {
      assert.equal(
        intersectsBike(traffic.fleet[i], traffic.fleet[j]),
        false,
        `initial spawn overlap between fleet[${i}] and fleet[${j}]`,
      );
    }
  }

  for (let s = 1; s <= steps; s++) {
    const time = s * dt;
    // Keep player far off-road so we test pure autonomous fleet flow
    traffic.step(dt, time, 100, 100, false, null);

    for (let i = 0; i < traffic.fleet.length; i++) {
      const a = traffic.fleet[i];
      if (a.blockedFor > maxBlocked) maxBlocked = a.blockedFor;
      assert.ok(
        a.blockedFor <= 15,
        `fleet[${i}] (${a.kind}) gridlocked for ${a.blockedFor.toFixed(1)}s at t=${time.toFixed(1)}s`,
      );
      if (a.x > 80) visitedParkLoop = true;
      assert.ok(
        a.x >= bounds[0] - 8 && a.x <= 124.2 && a.z >= -52 && a.z <= 52,
        `fleet[${i}] (${a.kind}) left road bounds at (${a.x.toFixed(2)}, ${a.z.toFixed(2)})`,
      );
      for (let j = i + 1; j < traffic.fleet.length; j++) {
        const b = traffic.fleet[j];
        assert.equal(
          intersectsBike(a, b),
          false,
          `overlap between fleet[${i}](${a.kind}) and fleet[${j}](${b.kind}) at t=${time.toFixed(1)}s`,
        );
      }
      // Verify no active pedestrian walks through any vehicle body
      for (const person of traffic.people) {
        if (person.riding || person.stationary) continue;
        // Boarding and alighting intentionally move the passenger through the
        // stopped bus doorway before the seated/riding state is committed.
        if (
          a.kind === "bus" &&
          (person.busAction === "Boarding" || person.busAction === "Alighting")
        )
          continue;
        assert.equal(
          traffic.overlaps(a, person.x, person.z, 0.05),
          false,
          `pedestrian ${person.id} clipped through fleet[${i}](${a.kind}) at t=${time.toFixed(1)}s`,
        );
      }
    }
  }

  // Every vehicle in the fleet should have traveled a meaningful distance over 5 minutes
  for (let i = 0; i < traffic.fleet.length; i++) {
    assert.ok(
      traffic.fleet[i].travel > 80,
      `fleet[${i}] (${traffic.fleet[i].kind}) only traveled ${traffic.fleet[i].travel.toFixed(1)}m in 300s`,
    );
  }
  assert.ok(maxBlocked <= 15);
  assert.ok(
    visitedParkLoop,
    "expected fleet vehicles to use the new 2-way park perimeter road loop",
  );
});
test("a wrong-way bus backs clear of an opposing taxi and resumes on its lane", async () => {
  const sim = await loadModule("src/engine/traffic.ts", "#busRecovery");
  const bus = sim.fleet.find((vehicle) => vehicle.kind === "bus");
  Object.assign(bus, {
    x: 50,
    z: 1.7,
    yaw: Math.PI,
    speed: 0,
    plan: [{ x: 30, z: 1.7 }],
  });
  Object.assign(sim.taxi, { x: 44.7, z: 1.7, yaw: 0, speed: 0 });
  const dt = 0.025;
  for (let i = 0; i < 640; i++) {
    const { x, z } = bus;
    sim.step(dt, i * dt, 100, 100, false, null);
    assert.ok(Math.hypot(bus.x - x, bus.z - z) < 0.2);
    assert.ok(!bikeMod.intersectsBike(bus, sim.taxi));
  }
  assert.ok(bus.reverseTravel > 0);
  assert.ok(bus.z < 0 && bus.x < 45 && sim.taxi.x > 50);
});
