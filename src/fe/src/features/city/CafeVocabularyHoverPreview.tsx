import { useEffect, useRef, useState } from "react";
import { usePortal } from "../../engine/Portals";
import { VocabularyHoverPreview } from "../vocabulary/VocabularyHoverPreview";
import { cafeVocabularyObjectCode } from "./cafeVocabulary";
import { cityVocabularyObjectCode } from "./cityVocabulary";

export function CafeVocabularyHoverPreview({ sceneId }: { sceneId: number }) {
  const hoveredObject = usePortal((state) => state.hoveredObject);
  const [visibleId, setVisibleId] = useState<string | null>(null);
  const pointerInside = useRef(false);
  const timer = useRef<number | null>(null);
  const stableId =
    hoveredObject && hoveredObject.id !== visibleId ? null : visibleId;
  const objectCode = stableId
    ? (cafeVocabularyObjectCode(stableId) ?? cityVocabularyObjectCode(stableId))
    : null;

  useEffect(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    if (hoveredObject) {
      const id = hoveredObject.id;
      timer.current = window.setTimeout(() => setVisibleId(id), 190);
      return () => {
        if (timer.current !== null) window.clearTimeout(timer.current);
      };
    }
    timer.current = window.setTimeout(() => {
      if (!pointerInside.current) setVisibleId(null);
    }, 320);
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, [hoveredObject]);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  if (!stableId || !objectCode) return null;
  const objectName =
    hoveredObject?.id === stableId ? hoveredObject.label : stableId;

  return (
    <VocabularyHoverPreview
      sceneId={sceneId}
      objectCode={objectCode}
      objectName={objectName}
      onOpen={() => {
        usePortal.setState({ inspectingId: stableId, hoveredObject: null });
        setVisibleId(null);
      }}
      onPointerEnter={() => {
        pointerInside.current = true;
        if (timer.current !== null) window.clearTimeout(timer.current);
      }}
      onPointerLeave={() => {
        pointerInside.current = false;
        if (!usePortal.getState().hoveredObject) setVisibleId(null);
      }}
    />
  );
}
