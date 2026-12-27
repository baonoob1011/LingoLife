import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(scriptDir, "../../fe");
const engineDir = path.join(frontendDir, "src/engine");
const city = JSON.parse(
  readFileSync(path.join(frontendDir, "public/assets/3d/city/index.json"), "utf8"),
);
const rooms = JSON.parse(
  readFileSync(path.join(frontendDir, "public/assets/3d/rooms/index.json"), "utf8"),
);
const worldCode = "maple-city";
const portalHalfWidth = 1.05;
const portalRearReach = 1.15;
// These internal IDs still name the former storefronts in the city export.
// Their current brands identify the actual building type shown to the player.
const convertedTypes = new Map([
  ["flower-shop", "PHOTO_STUDIO"],
  ["public-park", "MARKET"],
  ["dental-clinic", "MEDICAL_CLINIC"],
]);

const brandOverrides = new Map();
for (const file of readdirSync(engineDir).filter((name) => name.endsWith("Brand.ts"))) {
  const source = readFileSync(path.join(engineDir, file), "utf8");
  const id = source.match(/buildingId:\s*"([^"]+)"/)?.[1];
  const name = source.match(/displayName:\s*"([^"]+)"/)?.[1];
  if (id && name) {
    brandOverrides.set(id, {
      name,
      category: source.match(/category:\s*"([^"]+)"/)?.[1],
    });
  }
}

const zones = city.cells.map((cell) => ({
  code: `${worldCode}:${cell.id}`,
  name: cell.district,
  zoneType: cell.district,
  chunkX: Number(cell.id.split(":")[0]),
  chunkZ: Number(cell.id.split(":")[1]),
  centerX: cell.x,
  centerY: 0,
  centerZ: cell.z,
  width: cell.bounds[2] - cell.bounds[0],
  depth: cell.bounds[3] - cell.bounds[1],
}));

const buildings = city.footprints.map((footprint) => {
  const site = city.sites.find((entry) => entry.id === footprint.id);
  const brand = brandOverrides.get(footprint.id);
  const typeCode = (convertedTypes.get(footprint.id) ?? brand?.category ?? footprint.id)
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_");
  const displayName =
    footprint.id === "gas-station"
      ? "Station Gas Bá Dơ"
      : brand?.name ?? site?.name ?? rooms[footprint.id]?.name;
  if (!displayName || !zones.some((zone) => zone.code === `${worldCode}:${footprint.cell}`)) {
    throw new Error(`Incomplete source building: ${footprint.id}`);
  }
  return {
    code: footprint.id,
    displayName,
    buildingTypeCode: typeCode,
    zoneCode: `${worldCode}:${footprint.cell}`,
    posX: footprint.x,
    posY: 0,
    posZ: footprint.z,
    rotX: 0,
    rotY: footprint.side === 1 ? Math.PI : 0,
    rotZ: 0,
    scaleX: 1,
    scaleY: 1,
    scaleZ: 1,
    width: footprint.width,
    depth: Math.abs(footprint.rear - footprint.z),
    height: null,
    facingSide: footprint.side,
    footprintRearZ: footprint.rear,
    entrance: {
      code: "main",
      name: "Main entrance",
      posX: footprint.x,
      posY: 0,
      posZ: footprint.z,
      facingYaw: footprint.side === 1 ? Math.PI : 0,
      triggerRadius: Math.hypot(portalHalfWidth, portalRearReach),
    },
  };
});

if (new Set(buildings.map((building) => building.code)).size !== city.footprints.length) {
  throw new Error("Duplicate building code in frontend footprints");
}

const output = path.join(scriptDir, "../src/main/resources/db/buildings.json");
writeFileSync(output, `${JSON.stringify({ worldCode, zones, buildings }, null, 2)}\n`);
console.log(`Exported ${buildings.length} buildings and ${zones.length} zones to ${output}`);
