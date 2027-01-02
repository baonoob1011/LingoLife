import { useCallback } from "react";
import { usePortal } from "../../engine/Portals";
import { VocabularyCard } from "../vocabulary/VocabularyCard";
import { cafeVocabularyObjectCode } from "./cafeVocabulary";
import { cityVocabularyObjectCode } from "./cityVocabulary";

export function ObjectVocabCard({
  objectId,
  sceneId,
}: {
  objectId: string;
  sceneId: number;
}) {
  const objectCode =
    cafeVocabularyObjectCode(objectId) ?? cityVocabularyObjectCode(objectId);
  const closeCard = useCallback(() => {
    usePortal.setState({ inspectingId: null });
  }, []);
  if (!objectCode) return null;
  return (
    <VocabularyCard
      sceneId={sceneId}
      objectId={objectId}
      objectCode={objectCode}
      onClose={closeCard}
    />
  );
}
