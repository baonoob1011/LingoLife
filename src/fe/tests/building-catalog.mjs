import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const city = JSON.parse(
  readFileSync(new URL("../public/assets/3d/city/index.json", import.meta.url)),
);
const catalog = JSON.parse(
  readFileSync(
    new URL("../../be/src/main/resources/db/buildings.json", import.meta.url),
  ),
);

test("building catalog preserves all source footprints and E portals", () => {
  assert.equal(catalog.worldCode, "maple-city");
  assert.equal(catalog.buildings.length, city.footprints.length);
  assert.equal(new Set(catalog.buildings.map((entry) => entry.code)).size, 35);
  assert.equal(catalog.zones.length, city.cells.length);

  for (const footprint of city.footprints) {
    const building = catalog.buildings.find(
      (entry) => entry.code === footprint.id,
    );
    assert.ok(building, footprint.id);
    assert.equal(building.zoneCode, `maple-city:${footprint.cell}`);
    assert.equal(building.posX, footprint.x);
    assert.equal(building.posZ, footprint.z);
    assert.equal(building.width, footprint.width);
    assert.equal(building.depth, Math.abs(footprint.rear - footprint.z));
    assert.equal(building.footprintRearZ, footprint.rear);
    assert.equal(building.facingSide, footprint.side);
    assert.equal(building.entrance.posX, footprint.x);
    assert.equal(building.entrance.posZ, footprint.z);
  }
});
