import { useQuery } from "@tanstack/react-query";
import { loadObjectVocabulary } from "../vocabularyService";

export const objectVocabularyQueryKey = (
  sceneId: number,
  objectCode: string,
  learningLanguage = "en-US",
  nativeLanguage = "vi",
) =>
  [
    "vocabulary",
    "scene-object",
    sceneId,
    objectCode,
    learningLanguage,
    nativeLanguage,
  ] as const;

export function useObjectVocabulary(
  sceneId: number,
  objectCode: string | null,
  enabled = true,
  learningLanguage = "en-US",
  nativeLanguage = "vi",
) {
  return useQuery({
    queryKey: objectVocabularyQueryKey(
      sceneId,
      objectCode ?? "",
      learningLanguage,
      nativeLanguage,
    ),
    queryFn: ({ signal }) =>
      loadObjectVocabulary(
        sceneId,
        objectCode ?? "",
        learningLanguage,
        nativeLanguage,
        signal,
      ),
    enabled: enabled && sceneId > 0 && objectCode !== null,
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
}
