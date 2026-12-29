import type { InteriorLayout } from "../contracts/interior";
import type { NpcDto } from "../contracts/npc";

function isAuthorizationFailure(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("status" in error)) {
    return false;
  }
  return error.status === 401 || error.status === 403;
}

export async function loadPortalResources(
  npcRequest: Promise<NpcDto[]>,
  interiorRequest: Promise<InteriorLayout>,
): Promise<{
  npcs: NpcDto[];
  interior: InteriorLayout | null;
  warning: string;
}> {
  const [npcResult, interiorResult] = await Promise.allSettled([
    npcRequest,
    interiorRequest,
  ]);
  if (
    npcResult.status === "rejected" &&
    isAuthorizationFailure(npcResult.reason)
  ) {
    throw npcResult.reason;
  }
  if (
    interiorResult.status === "rejected" &&
    isAuthorizationFailure(interiorResult.reason)
  ) {
    throw interiorResult.reason;
  }
  return {
    npcs: npcResult.status === "fulfilled" ? npcResult.value : [],
    interior:
      interiorResult.status === "fulfilled" ? interiorResult.value : null,
    warning:
      npcResult.status === "rejected"
        ? "NPC data is temporarily unavailable in this building."
        : "",
  };
}

export function portalEntryError(error: unknown): string {
  return isAuthorizationFailure(error)
    ? "Your session cannot access this building. Please sign in again."
    : "Unable to enter. Press E to retry.";
}
