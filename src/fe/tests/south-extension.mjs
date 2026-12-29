import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build } from "vite";

const [{ output }] = await build({
  logLevel: "silent",
  build: {
    write: false,
    lib: { entry: "src/engine/southExtension.ts", formats: ["es"] },
  },
});

const {
  CHURCH_PRECINCT_BOUNDS,
  EUROPEAN_PARK_BOUNDS,
  EUROPEAN_PARK_OFFSET,
  inSouthExtension,
  inChurchPrecinct,
  inEuropeanPark,
  europeanParkBridgeY,
  southExtensionClear,
  isSouthGateBarrierTriangle,
  isSouthOverpassBridgeTriangle,
  isSouthOverpassLanternTriangle,
  isEastAvenueBarrierTriangle,
  isEastParkExtensionPropTriangle,
  isEastParkLanternTriangle,
  isChurchLotPlaceholderBuildingTriangle,
  isEastParkPlaceholderBuildingTriangle,
  isTreeInsideChurchPrecinct,
  isTreeInsideEuropeanPark,
  SOUTH_GATE_BARRIER_BOX,
} = await import(
  "data:text/javascript;base64," +
    Buffer.from(output[0].code).toString("base64")
);

test("Cathedral Precinct fence and gates are 100% mirror-symmetric on East and South sides", () => {
  const {
    minX,
    maxX,
    minZ,
    maxZ,
    eastGateMinZ,
    eastGateMaxZ,
    southGateMinX,
    southGateMaxX,
  } = CHURCH_PRECINCT_BOUNDS;
  const eastNorthWing = eastGateMinZ - minZ;
  const eastSouthWing = maxZ - eastGateMaxZ;
  assert.ok(
    Math.abs(eastNorthWing - eastSouthWing) < 1e-6,
    `East fence asymmetric: ${eastNorthWing} vs ${eastSouthWing}`,
  );
  const southWestWing = southGateMinX - minX;
  const southEastWing = maxX - southGateMaxX;
  assert.ok(
    Math.abs(southWestWing - southEastWing) < 1e-6,
    `South fence asymmetric: ${southWestWing} vs ${southEastWing}`,
  );
});

test("opened Middle South gateway lets player walk seamlessly into the Cathedral forecourt and around the Grand Cathedral", () => {
  for (let z = 15.6; z <= 37.6; z += 0.5) {
    assert.ok(
      inSouthExtension(23.8, z) && southExtensionClear(23.8, z),
      `expected road passable at z=${z}`,
    );
  }
  // Unused residential houses east of Middle South Avenue & south past the Cathedral are fenced off
  assert.ok(!southExtensionClear(29.2, 28.6));
  assert.ok(!southExtensionClear(32.0, 28.6));
  assert.ok(!southExtensionClear(23.8, 38.2));
  assert.ok(!southExtensionClear(23.8, 42.0));
  // Walk west through the centered 6.0m East Grand Gate (z = 28.6) up to the marble fountain forecourt
  for (let x = 23.8; x >= 15.2; x -= 0.6) {
    assert.ok(
      southExtensionClear(x, 28.6),
      `expected cathedral entrance clear at x=${x}`,
    );
  }
  // Walk around the fountain (north side z = 26.2) straight to the Cathedral approach steps (x = 9.5)
  assert.ok(southExtensionClear(13.0, 26.0));
  assert.ok(southExtensionClear(9.8, 28.6));
  // Perimeter promenade walkways around North, South & West sides of the Cathedral are passable
  assert.ok(southExtensionClear(2.0, 21.0));
  assert.ok(southExtensionClear(2.0, 36.2));
  assert.ok(southExtensionClear(-16.0, 28.6));
  assert.ok(inChurchPrecinct(0, 28.6));
  // Secondary South Gate at x = 0, z = 37.6 is passable
  assert.ok(southExtensionClear(0, 37.6));
  // North Cathedral Christmas Market Walk is smoothly walkable off Middle South Avenue
  for (let x = 18.0; x >= -16.0; x -= 2.0) {
    assert.ok(
      southExtensionClear(x, 18.55),
      `expected Christmas Market Walk clear at x=${x}`,
    );
  }
  // Adjacent shop rear walls & chalet stalls remain blocked at the border
  assert.ok(!inSouthExtension(12, 17.5));
  assert.ok(!inSouthExtension(35, 17.5));
});

test("Cathedral walls, fountain, perimeter fence, and removed northern treeline behave accurately", () => {
  // Raised motorized gate housings on Middle South Avenue
  assert.ok(!southExtensionClear(20.12, 16.32));
  assert.ok(!southExtensionClear(27.48, 16.32));
  // Grand Cathedral main nave, transepts & central courtyard fountain are solid
  assert.ok(!southExtensionClear(0, 28.6));
  assert.ok(!southExtensionClear(-4.2, 23.2));
  assert.ok(!southExtensionClear(-4.2, 34.0));
  assert.ok(!southExtensionClear(13.0, 28.6));
  // Symmetric perimeter stone/iron fence walls block passing through
  assert.ok(!southExtensionClear(0, 19.6)); // North wall
  assert.ok(!southExtensionClear(-17.4, 28.6)); // West wall
  assert.ok(!southExtensionClear(17.4, 22.0)); // East north wing
  assert.ok(!southExtensionClear(17.4, 34.5)); // East south wing
  assert.ok(!southExtensionClear(-8.0, 37.6)); // South west wing
  assert.ok(!southExtensionClear(8.0, 37.6)); // South east wing
  // Former overpass bridge pier footprints remain smoothly walkable
  assert.ok(southExtensionClear(19.1, 34.5));
  assert.ok(southExtensionClear(28.4, 34.5));
  // Northern treeline (z = 18.96) is cleanly removed so the North fence is unobstructed
  assert.ok(isTreeInsideChurchPrecinct(2.6, 18.96));
  assert.ok(isTreeInsideChurchPrecinct(-12.4, 18.96));
  assert.ok(isTreeInsideChurchPrecinct(-1.0, 28.16));
  // Trees across the road east of Middle South Avenue remain untouched
  assert.ok(!isTreeInsideChurchPrecinct(30.45, 23.16));
});

test("County.glb filters strip barrier, overpass bridge, bridge lanterns, and Row-1 houses cleanly", () => {
  const buf = readFileSync("public/assets/3d/environment/County.glb");
  const jlen = buf.readUInt32LE(12);
  const g = JSON.parse(buf.toString("utf8", 20, 20 + jlen));
  const binOff = 20 + jlen + 8;

  const readAcc = (accIdx) => {
    const a = g.accessors[accIdx];
    const bv = g.bufferViews[a.bufferView];
    const off = binOff + (bv.byteOffset || 0) + (a.byteOffset || 0);
    const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const Arr =
      a.componentType === 5126
        ? Float32Array
        : a.componentType === 5123
          ? Uint16Array
          : Uint32Array;
    return new Arr(buf.buffer, buf.byteOffset + off, a.count * comps);
  };

  const extNode = g.nodes.find((n) => n.name === "Extensions");
  const extPrim = g.meshes[extNode.mesh].primitives[0];
  const extPos = readAcc(extPrim.attributes.POSITION);
  const extIdx = readAcc(extPrim.indices);
  let barrierRemoved = 0;
  let bridgeRemoved = 0;

  for (let t = 0; t < extIdx.length; t += 3) {
    const a = extIdx[t] * 3;
    const b = extIdx[t + 1] * 3;
    const c = extIdx[t + 2] * 3;
    if (
      isSouthGateBarrierTriangle(
        extPos[a],
        extPos[a + 1],
        extPos[a + 2],
        extPos[b],
        extPos[b + 1],
        extPos[b + 2],
        extPos[c],
        extPos[c + 1],
        extPos[c + 2],
      )
    ) {
      barrierRemoved++;
    }
    if (
      isSouthOverpassBridgeTriangle(
        extPos[a],
        extPos[a + 1],
        extPos[a + 2],
        extPos[b],
        extPos[b + 1],
        extPos[b + 2],
        extPos[c],
        extPos[c + 1],
        extPos[c + 2],
      )
    ) {
      bridgeRemoved++;
    }
  }
  assert.ok(barrierRemoved > 100 && barrierRemoved < 300);
  assert.ok(bridgeRemoved > 400 && bridgeRemoved < 650);
  assert.ok(SOUTH_GATE_BARRIER_BOX.minX < SOUTH_GATE_BARRIER_BOX.maxX);

  const lanternNode = g.nodes.find((n) => n.name === "Lanterns");
  const lanternPrim = g.meshes[lanternNode.mesh].primitives[0];
  const lanternPos = readAcc(lanternPrim.attributes.POSITION);
  const lanternIdx = readAcc(lanternPrim.indices);
  let bridgeLanternsRemoved = 0;
  for (let t = 0; t < lanternIdx.length; t += 3) {
    const a = lanternIdx[t] * 3;
    const b = lanternIdx[t + 1] * 3;
    const c = lanternIdx[t + 2] * 3;
    if (
      isSouthOverpassLanternTriangle(
        lanternPos[a],
        lanternPos[a + 1],
        lanternPos[a + 2],
        lanternPos[b],
        lanternPos[b + 1],
        lanternPos[b + 2],
        lanternPos[c],
        lanternPos[c + 1],
        lanternPos[c + 2],
      )
    ) {
      bridgeLanternsRemoved++;
    }
  }
  assert.equal(bridgeLanternsRemoved, 20);

  const sbNode = g.nodes.find((n) => n.name === "South blocks");
  const sbPrim = g.meshes[sbNode.mesh].primitives[0];
  const sbPos = readAcc(sbPrim.attributes.POSITION);
  const sbIdx = readAcc(sbPrim.indices);
  let lotHousesRemoved = 0;
  let remainingSouthHouses = 0;
  for (let t = 0; t < sbIdx.length; t += 3) {
    const a = sbIdx[t] * 3;
    const b = sbIdx[t + 1] * 3;
    const c = sbIdx[t + 2] * 3;
    if (
      isChurchLotPlaceholderBuildingTriangle(
        sbPos[a],
        sbPos[a + 1],
        sbPos[a + 2],
        sbPos[b],
        sbPos[b + 1],
        sbPos[b + 2],
        sbPos[c],
        sbPos[c + 1],
        sbPos[c + 2],
      )
    ) {
      lotHousesRemoved++;
    } else {
      remainingSouthHouses++;
    }
  }
  assert.ok(lotHousesRemoved > 800 && lotHousesRemoved < 1300);
  assert.ok(remainingSouthHouses > 5000);
});

test("Jardin Royal European Park relocated to East District: walkability, bridge elevation, lake water bounds, and GLB filters behave accurately", () => {
  const ox = EUROPEAN_PARK_OFFSET.x;
  const oz = EUROPEAN_PARK_OFFSET.z;

  // Park sits immediately east of East Avenue (x = 71.4, sidewalk edge x = 77.8)
  assert.ok(Math.abs(EUROPEAN_PARK_BOUNDS.minX - 77.8) < 1e-6);
  assert.ok(Math.abs(EUROPEAN_PARK_BOUNDS.maxX - 112.6) < 1e-6);
  assert.ok(Math.abs(EUROPEAN_PARK_BOUNDS.minZ - -40.4) < 1e-6);
  assert.ok(Math.abs(EUROPEAN_PARK_BOUNDS.maxZ - 8.0) < 1e-6);

  // Walk straight East from East Avenue (x = 71.4) through the West Grand Gate to the lakeside promenade
  for (let x = 71.4; x <= 38.0 + ox; x += 0.8) {
    assert.ok(
      southExtensionClear(x, 28.6 + oz),
      `expected West Park Entrance clear at x=${x}`,
    );
  }
  assert.ok(inEuropeanPark(47.6 + ox, 28.6 + oz));
  // Old South-East lot is no longer part of Jardin Royal Park
  assert.ok(!inEuropeanPark(47.6, 28.6));

  // Walk smoothly North-to-South across the arched Venetian Marble Footbridge over the Swan Lake
  for (let z = 22.0 + oz; z <= 35.5 + oz; z += 0.5) {
    assert.ok(
      southExtensionClear(47.6 + ox, z),
      `expected Venetian footbridge passable at z=${z}`,
    );
  }
  assert.ok(Math.abs(europeanParkBridgeY(47.6 + ox, 28.6 + oz) - 1.28) < 1e-6);
  // At inner lake water edge (centerZ ± 5.15), bridge deck sits well above water (y = 0.21m) so zero flooding occurs
  assert.ok(europeanParkBridgeY(47.6 + ox, 28.6 + oz + 5.15) > 0.42);
  assert.ok(europeanParkBridgeY(47.6 + ox, 28.6 + oz - 5.15) > 0.42);
  assert.equal(europeanParkBridgeY(47.6 + ox, 22.0 + oz), 0);
  assert.equal(europeanParkBridgeY(35.0 + ox, 28.6 + oz), 0);

  // Swan Lake water basins left & right of the bridge are solid so players never fall into water
  assert.ok(!southExtensionClear(43.0 + ox, 28.6 + oz));
  assert.ok(!southExtensionClear(52.0 + ox, 28.6 + oz));

  // East Belvedere Rotunda terrace, Middle Rose Garden & South Orangerie Forecourt are walkable
  assert.ok(southExtensionClear(60.4 + ox, 28.6 + oz));
  assert.ok(southExtensionClear(47.6 + ox, 37.6 + oz));
  // Continuous East balustrade & empty ground outside park bounds are sealed off
  assert.ok(!southExtensionClear(65.0 + ox, 28.6 + oz));
  assert.ok(!southExtensionClear(65.0 + ox, 44.8 + oz));
  assert.ok(!southExtensionClear(114.0, -15.0));
  assert.ok(!southExtensionClear(95.0, -42.0));
  assert.ok(!southExtensionClear(95.0, 10.0));
  // West South entrances, Arched Rose Colonnade gallery & East Blossom promenade are cleanly walkable
  for (let x = 30.2 + ox; x <= 42.0 + ox; x += 1.0) {
    assert.ok(
      southExtensionClear(x, 44.8 + oz),
      `expected Rose Colonnade clear at x=${x}`,
    );
  }
  for (let x = 53.0 + ox; x <= 63.5 + ox; x += 1.0) {
    assert.ok(
      southExtensionClear(x, 44.8 + oz),
      `expected East Blossom Avenue clear at x=${x}`,
    );
  }
  assert.ok(southExtensionClear(30.2 + ox, 59.5 + oz));
  // South Arboretum Cross-Promenade is completely unobstructed where obelisks used to intrude
  assert.ok(southExtensionClear(36.6 + ox, 58.6 + oz));
  assert.ok(southExtensionClear(58.6 + ox, 58.6 + oz));
  // Relocated Marble Obelisks centered inside green lawn floral rings remain solid
  assert.ok(!southExtensionClear(35.2 + ox, 55.4 + oz));
  assert.ok(!southExtensionClear(60.0 + ox, 55.4 + oz));
  // Colonnade marble column curbs & repositioned Bistro tables are solid
  assert.ok(!southExtensionClear(35.6 + ox, 43.25 + oz));
  assert.ok(!southExtensionClear(59.6 + ox, 40.9 + oz));
  // Walkable forecourt directly in front of the Crystal Orangerie Conservatory
  assert.ok(southExtensionClear(47.6 + ox, 58.2 + oz));
  // Middle Reflection Fountain & Crystal Orangerie Pavilion footprints are solid
  assert.ok(!southExtensionClear(47.6 + ox, 44.8 + oz));
  assert.ok(!southExtensionClear(47.6 + ox, 63.4 + oz));

  // Placeholder trees inside the East District park footprint are filtered cleanly, while old South-East trees are restored
  assert.ok(isTreeInsideEuropeanPark(78.1, -35.0));
  assert.ok(isTreeInsideEuropeanPark(95.2, -15.2));
  assert.ok(isTreeInsideEuropeanPark(108.0, 5.0));
  assert.ok(!isTreeInsideEuropeanPark(46.6, 46.16));
  assert.ok(!isTreeInsideEuropeanPark(0, 28.6));

  // Verify County.glb East blocks houses, East Avenue barriers, East park props & lanterns filter counts
  const buf = readFileSync("public/assets/3d/environment/County.glb");
  const jlen = buf.readUInt32LE(12);
  const g = JSON.parse(buf.toString("utf8", 20, 20 + jlen));
  const binOff = 20 + jlen + 8;
  const readAcc = (accIdx) => {
    const a = g.accessors[accIdx];
    const bv = g.bufferViews[a.bufferView];
    const off = binOff + (bv.byteOffset || 0) + (a.byteOffset || 0);
    const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const Arr =
      a.componentType === 5126
        ? Float32Array
        : a.componentType === 5123
          ? Uint16Array
          : Uint32Array;
    return new Arr(buf.buffer, buf.byteOffset + off, a.count * comps);
  };

  const ebNode = g.nodes.find((n) => n.name === "East blocks");
  const ebPrim = g.meshes[ebNode.mesh].primitives[0];
  const ebPos = readAcc(ebPrim.attributes.POSITION);
  const ebIdx = readAcc(ebPrim.indices);
  let eastHousesRemoved = 0;
  for (let t = 0; t < ebIdx.length; t += 3) {
    const a = ebIdx[t] * 3;
    const b = ebIdx[t + 1] * 3;
    const c = ebIdx[t + 2] * 3;
    if (
      isEastParkPlaceholderBuildingTriangle(
        ebPos[a],
        ebPos[a + 1],
        ebPos[a + 2],
        ebPos[b],
        ebPos[b + 1],
        ebPos[b + 2],
        ebPos[c],
        ebPos[c + 1],
        ebPos[c + 2],
      )
    ) {
      eastHousesRemoved++;
    }
  }
  assert.ok(eastHousesRemoved > 4000 && eastHousesRemoved < 5000);

  const extNode = g.nodes.find((n) => n.name === "Extensions");
  const extPrim = g.meshes[extNode.mesh].primitives[0];
  const extPos = readAcc(extPrim.attributes.POSITION);
  const extIdx = readAcc(extPrim.indices);
  let eastBarriersRemoved = 0;
  let eastPropsRemoved = 0;
  for (let t = 0; t < extIdx.length; t += 3) {
    const a = extIdx[t] * 3;
    const b = extIdx[t + 1] * 3;
    const c = extIdx[t + 2] * 3;
    if (
      isEastAvenueBarrierTriangle(
        extPos[a],
        extPos[a + 1],
        extPos[a + 2],
        extPos[b],
        extPos[b + 1],
        extPos[b + 2],
        extPos[c],
        extPos[c + 1],
        extPos[c + 2],
      )
    ) {
      eastBarriersRemoved++;
    }
    if (
      isEastParkExtensionPropTriangle(
        extPos[a],
        extPos[a + 1],
        extPos[a + 2],
        extPos[b],
        extPos[b + 1],
        extPos[b + 2],
        extPos[c],
        extPos[c + 1],
        extPos[c + 2],
      )
    ) {
      eastPropsRemoved++;
    }
  }
  assert.ok(eastBarriersRemoved > 500 && eastBarriersRemoved < 750);
  assert.ok(eastPropsRemoved > 1000);
  // Center guardrail along East Avenue north & south segments is fully stripped
  assert.ok(
    isEastAvenueBarrierTriangle(
      71.4,
      0.5,
      -43.0,
      71.5,
      0.5,
      -43.0,
      71.4,
      1.0,
      -43.0,
    ),
  );
  assert.ok(
    isEastAvenueBarrierTriangle(
      71.4,
      0.5,
      12.0,
      71.5,
      0.5,
      12.0,
      71.4,
      1.0,
      12.0,
    ),
  );
  // Transverse north & south end roadblocks remain intact
  assert.ok(
    !isEastAvenueBarrierTriangle(
      71.4,
      0.5,
      -48.55,
      71.5,
      0.5,
      -48.55,
      71.4,
      1.0,
      -48.55,
    ),
  );
  assert.ok(
    !isEastAvenueBarrierTriangle(
      71.4,
      0.5,
      16.25,
      71.5,
      0.5,
      16.25,
      71.4,
      1.0,
      16.25,
    ),
  );

  const lanNode = g.nodes.find((n) => n.name === "Lanterns");
  const lanPrim = g.meshes[lanNode.mesh].primitives[0];
  const lanPos = readAcc(lanPrim.attributes.POSITION);
  const lanIdx = readAcc(lanPrim.indices);
  let eastLanternsRemoved = 0;
  for (let t = 0; t < lanIdx.length; t += 3) {
    const a = lanIdx[t] * 3;
    const b = lanIdx[t + 1] * 3;
    const c = lanIdx[t + 2] * 3;
    if (
      isEastParkLanternTriangle(
        lanPos[a],
        lanPos[a + 1],
        lanPos[a + 2],
        lanPos[b],
        lanPos[b + 1],
        lanPos[b + 2],
        lanPos[c],
        lanPos[c + 1],
        lanPos[c + 2],
      )
    ) {
      eastLanternsRemoved++;
    }
  }
  assert.ok(eastLanternsRemoved > 100);
});
