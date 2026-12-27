import type { Box3, Object3D } from "three";

export interface Aabb3D {
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
}

export type SpatialCategory =
  "building" | "shop-window" | "prop-batch" | "foliage" | "landmark";

export interface RenderQualityPreset {
  quality: number;
  label: string;
  renderDistance: number;
  hysteresis: number;
  shadowSafeRadius: number;
  dynamicDistance: number;
}

export const RENDER_QUALITY_PRESETS: readonly RenderQualityPreset[] = [
  {
    quality: 0,
    label: "Low",
    renderDistance: 50,
    hysteresis: 8,
    shadowSafeRadius: 10,
    dynamicDistance: 42,
  },
  {
    quality: 1,
    label: "Medium",
    renderDistance: 65,
    hysteresis: 10,
    shadowSafeRadius: 12,
    dynamicDistance: 55,
  },
  {
    quality: 2,
    label: "High",
    renderDistance: 95,
    hysteresis: 12,
    shadowSafeRadius: 14,
    dynamicDistance: 75,
  },
  {
    quality: 3,
    label: "Ultra",
    renderDistance: 135,
    hysteresis: 14,
    shadowSafeRadius: 16,
    dynamicDistance: 100,
  },
] as const;

export function getRenderQualityPreset(quality: number): RenderQualityPreset {
  const idx = Math.max(
    0,
    Math.min(RENDER_QUALITY_PRESETS.length - 1, Math.round(quality)),
  );
  return RENDER_QUALITY_PRESETS[idx];
}

export interface SpatialObjectEntry {
  id: string;
  object: Object3D;
  aabb: Aabb3D;
  box3: Box3;
  category: SpatialCategory;
  shadowCaster: boolean;
  cells: string[];
  visible: boolean;
  insideDistance: boolean;
}

export interface CullingStats {
  totalStatic: number;
  candidates: number;
  visible: number;
  distanceCulled: number;
  frustumCulled: number;
  renderDistance: number;
  hysteresis: number;
  cellSize: number;
  gridCells: number;
  captureOverride: boolean;
}
