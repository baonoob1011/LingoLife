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
  inSouthExtension,
  inChurchPrecinct,
  inEuropeanPark,
  europeanParkBridgeY,
  southExtensionClear,
  isSouthGateBarrierTriangle,
  isSouthOverpassBridgeTriangle,
  isSouthOverpassLanternTriangle,
  isChurchLotPlaceholderBuildingTriangle,
  isEastParkPlaceholderBuildingTriangle,
  isEastParkHedgeTriangle,
  isEastParkUtilityPoleTriangle,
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
  for (let z = 15.6; z <= 68.5; z += 0.5) {
    assert.ok(
      inSouthExtension(23.8, z) && southExtensionClear(23.8, z),
      `expected road passable at z=${z}`,
    );
  }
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

test("Jardin Royal European Park & Swan Lake layout, bridge elevation, lake water bounds, and GLB filters behave accurately", () => {
  // West Grand Park Gate mirrors St. Maple Cathedral East Grand Gate symmetrically across Middle South Avenue (x = 23.8)
  assert.ok(
    Math.abs(
      EUROPEAN_PARK_BOUNDS.minX - 23.8 - (23.8 - CHURCH_PRECINCT_BOUNDS.maxX),
    ) < 1e-6,
  );
  assert.equal(
    EUROPEAN_PARK_BOUNDS.westGateMinZ,
    CHURCH_PRECINCT_BOUNDS.eastGateMinZ,
  );
  assert.equal(
    EUROPEAN_PARK_BOUNDS.westGateMaxZ,
    CHURCH_PRECINCT_BOUNDS.eastGateMaxZ,
  );

  // Walk straight East from Middle South Avenue through the West Park Entrance to the lakeside promenade
  for (let x = 23.8; x <= 38.0; x += 0.8) {
    assert.ok(
      southExtensionClear(x, 28.6),
      `expected West Park Entrance clear at x=${x}`,
    );
  }
  assert.ok(inEuropeanPark(47.6, 28.6));

  // Walk smoothly North-to-South across the arched Venetian Marble Footbridge over the Swan Lake
  for (let z = 22.0; z <= 35.5; z += 0.5) {
    assert.ok(
      southExtensionClear(47.6, z),
      `expected Venetian footbridge passable at z=${z}`,
    );
  }
  assert.ok(Math.abs(europeanParkBridgeY(47.6, 28.6) - 1.28) < 1e-6);
  // At inner lake water edge (z = 28.6 ± 5.15), bridge deck sits well above water (y = 0.21m) so zero flooding occurs
  assert.ok(europeanParkBridgeY(47.6, 28.6 + 5.15) > 0.42);
  assert.ok(europeanParkBridgeY(47.6, 28.6 - 5.15) > 0.42);
  assert.equal(europeanParkBridgeY(47.6, 22.0), 0);
  assert.equal(europeanParkBridgeY(35.0, 28.6), 0);

  // Swan Lake water basins left & right of the bridge are solid so players never fall into water
  assert.ok(!southExtensionClear(43.0, 28.6));
  assert.ok(!southExtensionClear(52.0, 28.6));

  // East Belvedere Rotunda terrace, Middle Rose Garden & South Orangerie Forecourt are walkable
  assert.ok(southExtensionClear(60.4, 28.6));
  assert.ok(southExtensionClear(65.0, 28.6));
  assert.ok(southExtensionClear(47.6, 37.6));
  // West South entrances, Arched Rose Colonnade gallery & East Blossom promenade are cleanly walkable
  for (let x = 30.2; x <= 42.0; x += 1.0) {
    assert.ok(
      southExtensionClear(x, 44.8),
      `expected Rose Colonnade clear at x=${x}`,
    );
  }
  for (let x = 53.0; x <= 65.0; x += 1.0) {
    assert.ok(
      southExtensionClear(x, 44.8),
      `expected East Blossom Avenue clear at x=${x}`,
    );
  }
  assert.ok(southExtensionClear(30.2, 59.5));
  // South Arboretum Cross-Promenade is completely unobstructed where obelisks used to intrude
  assert.ok(southExtensionClear(36.6, 58.6));
  assert.ok(southExtensionClear(58.6, 58.6));
  // Relocated Marble Obelisks centered inside green lawn floral rings remain solid
  assert.ok(!southExtensionClear(35.2, 55.4));
  assert.ok(!southExtensionClear(60.0, 55.4));
  // Colonnade marble column curbs & repositioned Bistro tables are solid
  assert.ok(!southExtensionClear(35.6, 43.25));
  assert.ok(!southExtensionClear(59.6, 40.9));
  // Walkable forecourt directly in front of the Crystal Orangerie Conservatory
  assert.ok(southExtensionClear(47.6, 58.2));
  // Middle Reflection Fountain & Crystal Orangerie Pavilion footprints are solid
  assert.ok(!southExtensionClear(47.6, 44.8));
  assert.ok(!southExtensionClear(47.6, 63.4));

  // Placeholder trees across all 3 East Park rows are filtered cleanly
  assert.ok(isTreeInsideEuropeanPark(30.45, 23.16));
  assert.ok(isTreeInsideEuropeanPark(46.6, 46.16));
  assert.ok(isTreeInsideEuropeanPark(46.6, 58.16));
  assert.ok(!isTreeInsideEuropeanPark(0, 28.6));

  // Verify County.glb East Row-1 + Row-2 + Row-3 houses & hedges filter counts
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

  const sbNode = g.nodes.find((n) => n.name === "South blocks");
  const sbPrim = g.meshes[sbNode.mesh].primitives[0];
  const sbPos = readAcc(sbPrim.attributes.POSITION);
  const sbIdx = readAcc(sbPrim.indices);
  let parkHousesRemoved = 0;
  for (let t = 0; t < sbIdx.length; t += 3) {
    const a = sbIdx[t] * 3;
    const b = sbIdx[t + 1] * 3;
    const c = sbIdx[t + 2] * 3;
    if (
      isEastParkPlaceholderBuildingTriangle(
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
      parkHousesRemoved++;
    }
  }
  assert.ok(parkHousesRemoved > 3200 && parkHousesRemoved < 4100);

  const extNode = g.nodes.find((n) => n.name === "Extensions");
  const extPrim = g.meshes[extNode.mesh].primitives[0];
  const extPos = readAcc(extPrim.attributes.POSITION);
  const extIdx = readAcc(extPrim.indices);
  let parkHedgesRemoved = 0;
  let parkUtilityPolesRemoved = 0;
  for (let t = 0; t < extIdx.length; t += 3) {
    const a = extIdx[t] * 3;
    const b = extIdx[t + 1] * 3;
    const c = extIdx[t + 2] * 3;
    if (
      isEastParkHedgeTriangle(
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
      parkHedgesRemoved++;
    }
    if (
      isEastParkUtilityPoleTriangle(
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
      parkUtilityPolesRemoved++;
    }
  }
  assert.equal(parkHedgesRemoved, 60);
  assert.equal(parkUtilityPolesRemoved, 80);
  assert.ok(southExtensionClear(28.8, 26.2));
  assert.ok(southExtensionClear(28.8, 44.2));
});
