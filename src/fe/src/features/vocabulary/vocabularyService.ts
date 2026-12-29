import { apiFetch } from "../../infrastructure/apiClient";
import type { ObjectVocabulary } from "./types";

export function loadObjectVocabulary(
  sceneId: number,
  objectCode: string,
  learningLanguage = "en-US",
  nativeLanguage = "vi",
  signal?: AbortSignal,
): Promise<ObjectVocabulary> {
  return apiFetch<ObjectVocabulary>(
    `/api/interior/scenes/${sceneId}/objects/${encodeURIComponent(objectCode)}/vocabulary?learningLanguage=${encodeURIComponent(learningLanguage)}&nativeLanguage=${encodeURIComponent(nativeLanguage)}`,
    { method: "GET", signal },
  );
}
