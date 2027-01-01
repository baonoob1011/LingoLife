import assert from "node:assert/strict";
import { build } from "vite";

const [{ output }] = await build({
  logLevel: "silent",
  build: {
    write: false,
    lib: { entry: "src/engine/traffic.ts", formats: ["es"] },
  },
});
const simulation =
  "data:text/javascript;base64," +
  Buffer.from(output[0].code).toString("base64");
const { hydrateFleetFromCatalog, people } = await import(simulation);

hydrateFleetFromCatalog([
  {
    vehicleCode: "maple-bus-01",
    kind: "bus",
    playerTaxi: false,
    scheduledPassengerCount: 2,
  },
]);

const busPassengers = people.filter((person) => person.busPassenger);
assert.equal(busPassengers.length, 2);
assert.deepEqual(
  busPassengers.map((person) => person.busQueueIndex),
  [0, 1],
);

hydrateFleetFromCatalog([]);
assert.equal(people.filter((person) => person.busPassenger).length, 0);
