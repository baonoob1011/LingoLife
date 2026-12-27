import { apiFetch } from "../../infrastructure/apiClient";

export interface BuildingEntranceDto {
  code: string;
  name: string;
  primary: boolean;
  posX: number;
  posY: number;
  posZ: number;
  facingYaw: number;
  triggerRadius: number;
  targetSceneCode: string | null;
  targetSpawnPointCode: string | null;
}

export interface BuildingDto {
  code: string;
  displayName: string;
  buildingTypeCode: string;
  worldId: number;
  worldCode: string;
  zoneCode: string;
  posX: number;
  posY: number;
  posZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  width: number;
  depth: number;
  height: number | null;
  facingSide: number;
  footprintRearZ: number;
  exteriorAssetId: number | null;
  entrances: BuildingEntranceDto[];
}

export const WORLD_CODE = import.meta.env.VITE_WORLD_CODE ?? "maple-city";

export function loadWorldBuildings(): Promise<BuildingDto[]> {
  return apiFetch<BuildingDto[]>(
    `/api/worlds/${encodeURIComponent(WORLD_CODE)}/buildings`,
  );
}
