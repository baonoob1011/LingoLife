import { apiFetch } from "../../infrastructure/apiClient";
import { WORLD_CODE } from "./buildingService";

export interface WorldVehicleDto {
  id: number;

  vehicleCode: string;

  kind: string;

  playerTaxi: boolean;

  spawnX: number;

  spawnZ: number;

  spawnYaw: number;

  sortOrder: number;

  scheduledPassengerCount: number;

  active: boolean;
}

export async function loadWorldVehicles(
  worldCode = WORLD_CODE,
): Promise<WorldVehicleDto[]> {
  const data = await apiFetch<WorldVehicleDto[]>(
    `/worlds/${encodeURIComponent(worldCode)}/vehicles`,
  );
  return Array.isArray(data) ? data : [];
}
