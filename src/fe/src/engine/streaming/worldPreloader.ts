import { useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { cells, kit } from "../city";
import { registry } from "../buildings";
import { spawn } from "../world";
import { VF3_BRAND } from "../vf3Brand";
import { TAXI_BRAND } from "../taxiBrand";
import { BUS_BRAND } from "../busBrand";
import { GRAB_BIKE_BRAND } from "../grabBikeBrand";
import { assetPriorityQueue } from "./AssetPriorityQueue";

const PRELOAD_OWNER = "preload:login";
const NEARBY_SPAWN_CELL_COUNT = 6;
const RELEASE_AFTER_ENTER_MS = 10_000;

const TIER1_USE_LOADER_GLBS: readonly string[] = [
  "/assets/3d/resident.glb",
  "/assets/3d/city/Streets.glb",
];

const TIER2_USE_LOADER_GLBS: readonly string[] = [
  VF3_BRAND.vehicleAsset,
  TAXI_BRAND.vehicleAsset,
  BUS_BRAND.vehicleAsset,
  GRAB_BIKE_BRAND.assets.vehicleGlb,
];

const CORE_STREAMED_GLBS: readonly string[] = [
  "/assets/3d/environment/County.glb",
];

let tier1Started = false;
let tier2Started = false;
const preloadedStreamUrls = new Set<string>();

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
}

function shouldSkipBackgroundPreload(): boolean {
  if (typeof navigator === "undefined") return true;
  const conn = (
    navigator as Navigator & { connection?: NetworkInformationLike }
  ).connection;
  if (!conn) return false;
  if (conn.saveData) return true;
  return conn.effectiveType === "2g" || conn.effectiveType === "slow-2g";
}

function collectSpawnAreaStreamUrls(): string[] {
  const exteriorsByAsset = new Map(
    cells.flatMap((c) =>
      c.lots.map(
        (l) =>
          [
            l.asset,
            registry.find((b) => b.id === l.site)?.exteriorAsset ??
              kit[l.asset]?.url,
          ] as const,
      ),
    ),
  );

  const [spawnX, , spawnZ] = spawn;
  const nearestCells = [...cells]
    .sort((a, b) => {
      const da = (a.x - spawnX) ** 2 + (a.z - spawnZ) ** 2;
      const db = (b.x - spawnX) ** 2 + (b.z - spawnZ) ** 2;
      return da - db;
    })
    .slice(0, NEARBY_SPAWN_CELL_COUNT);

  const urls = new Set<string>(CORE_STREAMED_GLBS);
  for (const cell of nearestCells) {
    for (const lot of cell.lots) {
      const url = exteriorsByAsset.get(lot.asset) ?? kit[lot.asset]?.url;
      if (url) urls.add(url);
    }
    for (const [propKey] of cell.props) {
      const propUrl = kit[String(propKey)]?.url;
      if (propUrl) urls.add(propUrl);
    }
  }
  return [...urls];
}

function preloadGltfList(urls: readonly string[]): void {
  for (const url of urls) {
    try {
      useLoader.preload(GLTFLoader, url);
    } catch {
      // Non-fatal: asset loads normally on demand
    }
  }
}

/**
 * Tier 1 (lightweight, triggered on first real user interaction on Auth screen):
 * Warms lazy JS chunks and the two smallest essential GLBs (resident + streets).
 */
export function preloadCoreShell(): void {
  if (tier1Started || shouldSkipBackgroundPreload()) return;
  tier1Started = true;

  void import("../../WorldApp").catch(() => {});
  void import("../buildingCatalog").catch(() => {});
  void import("../../features/character").catch(() => {});

  preloadGltfList(TIER1_USE_LOADER_GLBS);
}

/**
 * Tier 2 (triggered once a Player authenticates — e.g. during Character Studio
 * or while entering the world): preloads vehicles, County.glb, and the nearest
 * city blocks around the player's spawn point into AssetPriorityQueue.
 */
export function preloadSpawnWorldAssets(): void {
  if (tier2Started || shouldSkipBackgroundPreload()) return;
  tier2Started = true;

  preloadCoreShell();
  preloadGltfList(TIER2_USE_LOADER_GLBS);

  const streamUrls = collectSpawnAreaStreamUrls();
  streamUrls.forEach((url, index) => {
    preloadedStreamUrls.add(url);
    const priority = Math.max(10, 60 - index);
    assetPriorityQueue.requestForChunk(PRELOAD_OWNER, url, "glb", priority);
  });
  assetPriorityQueue.pump();
}

/**
 * Releases login-preload ownership shortly after entering the 3D world so
 * WorldStreamingManager can evict distant cells normally.
 */
export function scheduleReleaseLoginPreload(): void {
  if (preloadedStreamUrls.size === 0 || typeof window === "undefined") return;
  window.setTimeout(() => {
    for (const url of preloadedStreamUrls) {
      assetPriorityQueue.releaseForChunk(PRELOAD_OWNER, url, "glb");
    }
    preloadedStreamUrls.clear();
  }, RELEASE_AFTER_ENTER_MS);
}
