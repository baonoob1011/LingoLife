import type {
  CefrLevel,
  NpcDialogueRequest,
  NpcDialogueResponse,
} from "../../contracts/npcDialogue";
import { apiFetch } from "../../infrastructure/apiClient";

function canonicalLocale(locale: string): string {
  try {
    return Intl.getCanonicalLocales(locale || "en-US")[0] ?? "en-US";
  } catch {
    return "en-US";
  }
}

function isNpcDialogueResponse(value: unknown): value is NpcDialogueResponse {
  if (!value || typeof value !== "object") return false;

  const response = value as Partial<NpcDialogueResponse>;
  return (
    typeof response.npcCode === "string" &&
    typeof response.npcName === "string" &&
    typeof response.roleCode === "string" &&
    typeof response.reply === "string" &&
    typeof response.mode === "string" &&
    typeof response.provider === "string" &&
    Array.isArray(response.groundedTopics) &&
    response.groundedTopics.every((topic) => typeof topic === "string")
  );
}

export async function askNpc(
  npcCode: string,
  message: string,
  locale: string,
  signal?: AbortSignal,
  previousQuestion?: string,
  cefrLevel?: CefrLevel,
): Promise<NpcDialogueResponse> {
  const request: NpcDialogueRequest = {
    message: message.trim(),
    previousQuestion,
    mode: "FREE_TALK",
    cefrLevel,
    locale: canonicalLocale(locale),
  };
  const response = await apiFetch<unknown>(
    `/api/npcs/${encodeURIComponent(npcCode)}/dialogue`,
    {
      method: "POST",
      body: JSON.stringify(request),
      signal,
    },
  );

  if (!isNpcDialogueResponse(response)) {
    throw new Error("The café staff reply was not in the expected format.");
  }

  return response;
}
