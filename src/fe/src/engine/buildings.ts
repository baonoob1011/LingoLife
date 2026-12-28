import {
  hasInteriorColliders,
  interiorBlocked,
} from "./interior/layoutRuntime";
import { walls } from "./store/layout";
import { pharmacyWalls } from "./pharmacy/layout";
import {
  GAS_CLERK_POS,
  GAS_EXIT,
  GAS_SPAWN,
  GAS_TALK_POS,
  GAS_WALLS,
} from "./gas/layout";
import previews from "../../public/assets/3d/previews/index.json";
import rooms from "../../public/assets/3d/rooms/index.json";
import { cells, kit, footprints, sites } from "./city";
import { CAFE_EXTRA_WALLS } from "./cafeObjects";
import { TGDD_BRAND } from "./tgddBrand";
import { VINMEC_BRAND } from "./vinmecBrand";
import { FPT_SHOP_BRAND } from "./fptShopBrand";
import { PNJ_BRAND } from "./pnjBrand";
import {
  DEFAULT_SPATIAL_CELL_SIZE,
  WorldSpatialIndex,
  type SpatialGridItem,
} from "./spatial/WorldSpatialIndex";

export type Room = typeof rooms.cafe;
export const registry = footprints.map((f) => {
  const site = sites.find((s) => s.id === f.id);
  const room: Room | undefined = Object.hasOwn(rooms, f.id)
    ? rooms[f.id as keyof typeof rooms]
    : undefined;
  if (room && f.id === "market")
    Object.assign(room, { walls, staff: [-4.4, -1.75], talk: [-4.4, -4] });
  if (room && f.id === "pharmacy")
    Object.assign(room, {
      walls: pharmacyWalls,
      staff: [-2.2, -21.45],
      talk: [-2.2, -19.2],
    });
  if (room && f.id === "gas-station")
    Object.assign(room, {
      name: "Station Gas Bá Dơ",
      role: "Attendant",
      walls: GAS_WALLS,
      spawn: GAS_SPAWN,
      exit: GAS_EXIT,
      staff: GAS_CLERK_POS,
      talk: GAS_TALK_POS,
    });
  if (room && f.id === TGDD_BRAND.buildingId) {
    Object.assign(room, {
      name: TGDD_BRAND.displayName,
      role: TGDD_BRAND.role,
    });
  }
  if (room && f.id === FPT_SHOP_BRAND.buildingId) {
    Object.assign(room, {
      name: FPT_SHOP_BRAND.displayName,
      role: FPT_SHOP_BRAND.role,
    });
  }
  if (room && f.id === PNJ_BRAND.buildingId) {
    Object.assign(room, {
      name: PNJ_BRAND.displayName,
      role: PNJ_BRAND.role,
    });
  }
  if (room && f.id === VINMEC_BRAND.buildingId) {
    Object.assign(room, {
      name: VINMEC_BRAND.displayName,
      role: VINMEC_BRAND.role,
    });
  }
  const effectiveSite =
    site && f.id === TGDD_BRAND.buildingId
      ? {
          ...site,
          name: TGDD_BRAND.displayName,
          role: TGDD_BRAND.role,
          item: "smartphone brochure",
          price: 0,
          hours: TGDD_BRAND.openingHours,
          topic: "Electronics",
          vocabulary: [...TGDD_BRAND.vocabulary],
          mission: TGDD_BRAND.mission,
          dialogue: [...TGDD_BRAND.dialogue],
          description: TGDD_BRAND.description,
        }
      : site && f.id === FPT_SHOP_BRAND.buildingId
        ? {
            ...site,
            name: FPT_SHOP_BRAND.displayName,
            role: FPT_SHOP_BRAND.role,
            item: "electronics brochure",
            price: 0,
            hours: FPT_SHOP_BRAND.openingHours,
            topic: "Electronics",
            vocabulary: [...FPT_SHOP_BRAND.vocabulary],
            mission: FPT_SHOP_BRAND.mission,
            dialogue: [...FPT_SHOP_BRAND.dialogue],
            description: FPT_SHOP_BRAND.description,
          }
        : site && f.id === PNJ_BRAND.buildingId
          ? {
              ...site,
              name: PNJ_BRAND.displayName,
              role: PNJ_BRAND.role,
              item: PNJ_BRAND.item,
              price: 0,
              hours: PNJ_BRAND.openingHours,
              topic: PNJ_BRAND.topic,
              vocabulary: [...PNJ_BRAND.vocabulary],
              mission: PNJ_BRAND.mission,
              dialogue: [...PNJ_BRAND.dialogue],
              description: PNJ_BRAND.description,
            }
          : site && f.id === VINMEC_BRAND.buildingId
            ? {
                ...site,
                name: VINMEC_BRAND.displayName,
                role: VINMEC_BRAND.role,
                item: VINMEC_BRAND.item,
                price: 0,
                hours: VINMEC_BRAND.openingHours,
                topic: VINMEC_BRAND.topic,
                vocabulary: [...VINMEC_BRAND.vocabulary],
                mission: VINMEC_BRAND.mission,
                dialogue: [...VINMEC_BRAND.dialogue],
                description: VINMEC_BRAND.description,
              }
            : site;
  const display = previews[f.id as keyof typeof previews];
  const lot = cells.flatMap((c) => c.lots).find((l) => l.site === f.id);
  if (!display || !room) throw Error("Incomplete storefront: " + f.id);
  return {
    ...f,
    site: effectiveSite,
    room,
    name:
      f.id === "gas-station"
        ? "Station Gas Bá Dơ"
        : f.id === TGDD_BRAND.buildingId
          ? TGDD_BRAND.displayName
          : f.id === FPT_SHOP_BRAND.buildingId
            ? FPT_SHOP_BRAND.displayName
            : f.id === VINMEC_BRAND.buildingId
              ? VINMEC_BRAND.displayName
              : (effectiveSite?.name ?? room.name),
    buildingId: f.id,
    worldId: null as number | null,
    interiorSceneId: null as number | null,
    buildingType:
      f.id === TGDD_BRAND.buildingId
        ? TGDD_BRAND.category
        : f.id === FPT_SHOP_BRAND.buildingId
          ? FPT_SHOP_BRAND.category
          : f.id === PNJ_BRAND.buildingId
            ? PNJ_BRAND.category
            : f.id,
    exteriorAsset:
      display.exterior ??
      (lot ? kit[lot.asset].url : "/assets/3d/buildings/" + f.id + ".glb"),
    storefrontPreviewAsset: display.asset,
    fullInteriorAsset: room.asset,
    entrancePortal: [f.x, f.z],
    exitPortal: room.exit,
    previewVisibilityDistance: 21,
    previewLightingProfile:
      f.id === "market" ||
      f.id === "school" ||
      f.id === "union-bank" ||
      f.id === "public-park"
        ? { day: "#ffffff", night: "#f4faff" }
        : f.id === "pizza-house"
          ? { day: "#ffffff", night: "#ffe6c4" }
          : f.id === "post-office"
            ? { day: "#ffffff", night: "#fff4dd" }
            : { day: "#ffffff", night: "#efdfcc" },
    interiorLightingProfile: { color: "#ffe1b0", intensity: 29 },
    npcDefinitions: [
      {
        role: room.role,
        spawn: room.staff,
        previewDepth: display.staffDepth,
        variant: site?.variant ?? 0,
      },
    ],
    interactionPoints: [room.talk],
    openingHours: effectiveSite?.hours ?? "24h",
  };
});
export type Building = (typeof registry)[number];
export const portals = registry.filter((b) => b.room);

export const DEFAULT_ENTRANCE_TRIGGER_RADIUS = 1.6;

interface IndexedBuilding extends SpatialGridItem {
  building: Building;
}

const buildingFootprintIndex = new WorldSpatialIndex<IndexedBuilding>(
  DEFAULT_SPATIAL_CELL_SIZE,
);
const buildingEntranceIndex = new WorldSpatialIndex<IndexedBuilding>(
  DEFAULT_SPATIAL_CELL_SIZE,
);
const _footprintCandidates = new Set<IndexedBuilding>();
const _entranceCandidates = new Set<IndexedBuilding>();

export function rebuildBuildingSpatialIndices(): void {
  buildingFootprintIndex.clear();
  buildingEntranceIndex.clear();
  for (let i = 0; i < portals.length; i++) {
    const b = portals[i];
    const halfW = b.width * 0.5;
    // Match exact outside() bounds: (z - b.z) * b.side > -0.38 && (z - b.rear) * b.side < 0
    const frontZ = b.z - b.side * 0.38;
    const minZ = Math.min(frontZ, b.rear);
    const maxZ = Math.max(frontZ, b.rear);
    buildingFootprintIndex.insert({
      id: `fp:${b.id}`,
      building: b,
      aabb: {
        minX: b.x - halfW,
        minY: 0,
        minZ,
        maxX: b.x + halfW,
        maxY: 16,
        maxZ,
      },
      cells: [],
    });

    const ex = b.entrancePortal[0];
    const ez = b.entrancePortal[1];
    const r = DEFAULT_ENTRANCE_TRIGGER_RADIUS;
    buildingEntranceIndex.insert({
      id: `en:${b.id}`,
      building: b,
      aabb: {
        minX: ex - r,
        minY: 0,
        minZ: ez - r,
        maxX: ex + r,
        maxY: 4,
        maxZ: ez + r,
      },
      cells: [],
    });
  }
}

rebuildBuildingSpatialIndices();

/**
 * Spatial hash lookup for the active doorway trigger zone.
 * Preserves exact rectangular doorway semantics while avoiding O(N) scans.
 */
export function entrance(x: number, z: number) {
  buildingEntranceIndex.queryPoint(x, z, _entranceCandidates);
  for (const item of _entranceCandidates) {
    const b = item.building;
    if (
      Math.abs(b.entrancePortal[0] - x) < 1.05 &&
      (z - b.entrancePortal[1]) * b.side >= -1.15 &&
      (z - b.entrancePortal[1]) * b.side <= 0.1
    ) {
      return b;
    }
  }
  return undefined;
}

/**
 * Radial entrance proximity check using distanceSquared <= triggerRadius²
 * against building_entrances coordinates. Returns the nearest matching building.
 */
export function findEntranceWithinRadius(
  x: number,
  z: number,
  triggerRadius = DEFAULT_ENTRANCE_TRIGGER_RADIUS,
): Building | undefined {
  const radiusSq = triggerRadius * triggerRadius;
  buildingEntranceIndex.queryRadius(x, z, triggerRadius, _entranceCandidates);
  let best: Building | undefined;
  let bestDistSq = radiusSq;
  for (const item of _entranceCandidates) {
    const b = item.building;
    const dx = x - b.entrancePortal[0];
    const dz = z - b.entrancePortal[1];
    const dSq = dx * dx + dz * dz;
    if (dSq <= bestDistSq) {
      bestDistSq = dSq;
      best = b;
    }
  }
  return best;
}

/**
 * Spatial hash broad-phase + exact narrow-phase check for building footprints.
 * Independent of camera visibility / frustum culling.
 */
export function outside(x: number, z: number) {
  buildingFootprintIndex.queryPoint(x, z, _footprintCandidates);
  for (const item of _footprintCandidates) {
    const b = item.building;
    if (
      Math.abs(b.x - x) < b.width / 2 &&
      (z - b.z) * b.side > -0.38 &&
      (z - b.rear) * b.side < 0
    ) {
      return false;
    }
  }
  return true;
}

export function roomClear(room: Room, x: number, z: number) {
  const r = 0.29;
  const market = room.asset.endsWith("/market.glb");
  const pharmacy = room.asset.endsWith("/pharmacy.glb");
  const cafe = room.asset.endsWith("/cafe.glb");
  const managed = hasInteriorColliders(room.asset);
  const walls =
    managed && cafe
      ? room.walls.slice(0, 2)
      : managed && market
        ? room.walls.slice(14)
        : room.walls;
  const extra = cafe ? CAFE_EXTRA_WALLS : [];
  return (
    Math.abs(x) < (market ? 10 : pharmacy ? 9 : 6) - r &&
    z < -0.26 - r &&
    z > (market ? -24 : pharmacy ? -25 : -12) + r &&
    Math.hypot(x - room.staff[0], z - room.staff[1]) > 0.65 &&
    !(managed && interiorBlocked(room.asset, x, z, r)) &&
    !walls.some(
      ([a, b, c, d]) => x > a - r && x < c + r && z > b - r && z < d + r,
    ) &&
    !extra.some(
      ([a, b, c, d]) => x > a - r && x < c + r && z > b - r && z < d + r,
    )
  );
}
