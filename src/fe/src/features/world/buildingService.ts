import { apiFetch } from "../../infrastructure/apiClient";
import type { NpcDto, NpcVectorDto } from "../../contracts/npc";

export type { NpcDto, NpcVectorDto } from "../../contracts/npc";

export interface BuildingEntranceDto {
  code: string;

  name: string;

  primary: boolean;

  posX: number;

  posY: number;

  posZ: number;

  facingYaw: number;

  triggerRadius: number;

  targetSceneId: number | null;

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

function isVector(value: unknown): value is NpcVectorDto {
  if (typeof value !== "object" || value === null) return false;
  const vector = value as Record<string, unknown>;
  return [vector.x, vector.y, vector.z].every(
    (coordinate) =>
      typeof coordinate === "number" && Number.isFinite(coordinate),
  );
}

function isNpc(value: unknown): value is NpcDto {
  if (typeof value !== "object" || value === null) return false;
  const npc = value as Record<string, unknown>;
  return (
    typeof npc.id === "number" &&
    Number.isInteger(npc.id) &&
    typeof npc.npcCode === "string" &&
    npc.npcCode.length > 0 &&
    typeof npc.name === "string" &&
    typeof npc.npcType === "string" &&
    typeof npc.roleCode === "string" &&
    typeof npc.sceneId === "number" &&
    (npc.buildingId === null || typeof npc.buildingId === "number") &&
    typeof npc.modelKey === "string" &&
    typeof npc.interactionRadius === "number" &&
    Number.isFinite(npc.interactionRadius) &&
    isVector(npc.position) &&
    isVector(npc.rotation)
  );
}

function validateNpcCatalog(
  result: unknown,
  sceneCode: string,
  expectedSceneId?: number,
): NpcDto[] {
  if (!Array.isArray(result) || !result.every(isNpc)) {
    throw new Error(`Invalid NPC catalog response for scene ${sceneCode}`);
  }
  const ids = new Set<number>();
  const codes = new Set<string>();
  for (const npc of result) {
    if (
      (expectedSceneId !== undefined && npc.sceneId !== expectedSceneId) ||
      ids.has(npc.id) ||
      codes.has(npc.npcCode)
    ) {
      throw new Error(
        `Inconsistent NPC catalog response for scene ${sceneCode}`,
      );
    }
    ids.add(npc.id);
    codes.add(npc.npcCode);
  }
  return result;
}

export async function loadSceneNpcs(
  worldId: number,
  sceneId: number,
): Promise<NpcDto[]> {
  const result = await apiFetch<unknown>(
    `/api/worlds/${worldId}/scenes/${sceneId}/npcs`,
  );
  return validateNpcCatalog(result, String(sceneId), sceneId);
}

export async function loadSceneNpcsByCode(
  worldId: number,
  sceneCode: string,
): Promise<NpcDto[]> {
  const result = await apiFetch<unknown>(
    `/api/worlds/${worldId}/scenes/code/${encodeURIComponent(sceneCode)}/npcs`,
  );
  return validateNpcCatalog(result, sceneCode);
}
