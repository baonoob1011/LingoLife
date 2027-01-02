import { BookOpen } from "lucide-react";
import { useObjectVocabulary } from "./hooks/useObjectVocabulary";

export function VocabularyHoverPreview({
  sceneId,
  objectCode,
  objectName,
  onOpen,
  onPointerEnter,
  onPointerLeave,
}: {
  sceneId: number;
  objectCode: string;
  objectName: string;
  onOpen: () => void;
  onPointerEnter: () => void;
  onPointerLeave: () => void;
}) {
  const query = useObjectVocabulary(sceneId, objectCode);
  const data = query.data;
  const sense = data?.senses.find((item) => item.primary) ?? data?.senses[0];
  const translation = sense?.translations.find((item) =>
    item.languageCode.toLowerCase().startsWith("vi"),
  );

  return (
    <aside
      className="vocabulary-hover-preview"
      aria-live="polite"
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
    >
      <div className="vocabulary-preview-top">
        <span className="vocabulary-eyebrow">Object vocabulary</span>
        <kbd className="vocabulary-key-hint">E</kbd>
      </div>
      <strong className="vocabulary-preview-term">
        {sense?.term ?? data?.objectName ?? objectName}
      </strong>
      {translation && (
        <span className="vocabulary-preview-meaning">
          {translation.translatedText}
        </span>
      )}
      {query.isPending ? (
        <span className="vocabulary-preview-note">Loading vocabulary…</span>
      ) : query.isError ? (
        <>
          <span className="vocabulary-preview-note" role="status">
            Vocabulary is unavailable right now.
          </span>
          <button
            type="button"
            className="vocabulary-open-button"
            onClick={onOpen}
          >
            <BookOpen size={14} aria-hidden="true" />
            <span>Open vocabulary</span>
          </button>
        </>
      ) : (
        <button
          type="button"
          className="vocabulary-open-button"
          onClick={onOpen}
        >
          <BookOpen size={14} aria-hidden="true" />
          <span>Open vocabulary</span>
        </button>
      )}
    </aside>
  );
}
