import { useEffect, useMemo, useRef, useState } from "react";
import { Volume2, X } from "lucide-react";
import { useObjectVocabulary } from "./hooks/useObjectVocabulary";
import {
  CAFE_MASTERY_CHANGED_EVENT,
  loadVocabStages,
  markVocabStage,
  type VocabStage,
} from "./localProgress";

function speakWithBrowser(text: string, rate: number, onDone: () => void) {
  if (!("speechSynthesis" in window) || !text.trim()) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = rate;
  utterance.onend = onDone;
  utterance.onerror = onDone;
  const voice = window.speechSynthesis
    .getVoices()
    .find((item) => item.lang.toLowerCase() === "en-us");
  if (voice) utterance.voice = voice;
  window.speechSynthesis.speak(utterance);
  return true;
}

export function VocabularyCard({
  sceneId,
  objectId,
  objectCode,
  onClose,
}: {
  sceneId: number;
  objectId: string;
  objectCode: string;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const [nativeLanguage, setNativeLanguage] = useState("vi");
  const query = useObjectVocabulary(
    sceneId,
    objectCode,
    true,
    "en-US",
    nativeLanguage,
  );
  const [stage, setStage] = useState<VocabStage>("encountered");
  const [browserVoiceAvailable, setBrowserVoiceAvailable] = useState(true);
  const data = query.data;
  const senses = data?.senses ?? [];
  const primary = senses.find((sense) => sense.primary) ?? senses[0];
  const translation = primary?.translations[0];
  const pronunciation =
    primary?.pronunciations.find((item) => item.defaultPronunciation) ??
    primary?.pronunciations[0];
  const speechSupported =
    typeof window !== "undefined" && "speechSynthesis" in window;
  const examples = useMemo(
    () =>
      primary?.examples.filter((item) =>
        item.languageCode.toLowerCase().startsWith("en"),
      ) ?? [],
    [primary],
  );

  useEffect(() => {
    const next = markVocabStage(objectId, "encountered");
    setStage(next[objectId] ?? "encountered");
    const updateStage = () =>
      setStage(loadVocabStages()[objectId] ?? "encountered");
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener(CAFE_MASTERY_CHANGED_EVENT, updateStage);
    window.addEventListener("keydown", onKeyDown);
    closeRef.current?.focus();
    return () => {
      window.removeEventListener(CAFE_MASTERY_CHANGED_EVENT, updateStage);
      window.removeEventListener("keydown", onKeyDown);
      window.speechSynthesis?.cancel();
    };
  }, [objectId, sceneId, onClose]);

  function listen(text: string, rate = 0.92) {
    const started = speakWithBrowser(text, rate, () => undefined);
    setBrowserVoiceAvailable(started);
    if (started)
      setStage(markVocabStage(objectId, "practiced")[objectId] ?? "practiced");
  }

  return (
    <div className="practice vocabulary-overlay">
      <section
        className="desk vocabCard vocabulary-card"
        role="dialog"
        aria-modal="false"
        aria-labelledby="vocabulary-card-title"
        aria-busy={query.isPending}
        tabIndex={-1}
      >
        <header className="vocabulary-card-header">
          <div>
            <span className="vocabulary-eyebrow">Object vocabulary</span>
            <div className="vocabulary-badges">
              {primary?.partOfSpeech && (
                <span className="posBadge">
                  {primary.partOfSpeech.toLowerCase().replaceAll("_", " ")}
                </span>
              )}
              {primary?.cefrLevel && (
                <span className="stageBadge">{primary.cefrLevel}</span>
              )}
              <span
                className={
                  stage === "practiced" || stage === "mastered"
                    ? "stageBadge practiced"
                    : "stageBadge"
                }
              >
                {stage === "mastered"
                  ? "Mastered"
                  : stage === "practiced"
                    ? "Practiced"
                    : "Encountered"}
              </span>
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="vocabulary-close-button"
            aria-label="Close vocabulary card"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <label className="vocabulary-language-control">
          Meaning language
          <select
            value={nativeLanguage}
            onChange={(event) => setNativeLanguage(event.target.value)}
          >
            <option value="vi">Tiếng Việt</option>
            <option value="ja">日本語</option>
            <option value="en">English</option>
          </select>
        </label>

        {query.isPending ? (
          <div className="vocabulary-state" role="status">
            Loading vocabulary…
          </div>
        ) : query.isError ? (
          <div className="vocabulary-state" role="alert">
            Vocabulary could not be loaded.
            <button type="button" onClick={() => void query.refetch()}>
              Try again
            </button>
          </div>
        ) : !primary ? (
          <div className="vocabulary-state" role="status">
            No vocabulary has been linked to this object yet.
          </div>
        ) : (
          <>
            <h2 id="vocabulary-card-title" className="vocabWord">
              {primary.term}
            </h2>
            <p className="vocabMeaning">
              {translation?.translatedText ?? "Translation is not available."}
            </p>
            <p className="vocabulary-definition">{primary.definitionEn}</p>
            {primary.contextNote && (
              <span className="vocabulary-context">{primary.contextNote}</span>
            )}

            <section
              className="vocabulary-pronunciation"
              aria-label="Pronunciation"
            >
              <div>
                <span className="vocabulary-section-label">Pronunciation</span>
                <p className="vocabIpa">
                  {pronunciation?.ipa || "IPA transcription is not available."}
                </p>
              </div>
              {speechSupported ? (
                <button
                  type="button"
                  className="vocabulary-audio-button"
                  onClick={() => listen(primary.term)}
                >
                  <Volume2 size={16} aria-hidden="true" />
                  Hear word · browser voice
                </button>
              ) : (
                <small>Recorded pronunciation audio is not available.</small>
              )}
              {speechSupported && !browserVoiceAvailable && (
                <small>Browser speech is unavailable.</small>
              )}
            </section>
            <small className="vocabulary-audio-note">
              Audio uses the browser voice when you press the button.
            </small>

            {examples.map((example, index) => {
              const exampleTranslation = example.translations.find((item) =>
                item.languageCode.toLowerCase().startsWith("vi"),
              );
              return (
                <section
                  className="vocabBlock vocabulary-example"
                  key={`${example.languageCode}-${index}`}
                >
                  <div className="vocabBlockHead">
                    <span className="vocabulary-section-label">Example</span>
                    {speechSupported && (
                      <button
                        type="button"
                        className="vocabulary-audio-button compact"
                        onClick={() => listen(example.sentence, 0.94)}
                      >
                        <Volume2 size={15} aria-hidden="true" /> Listen ·
                        browser voice
                      </button>
                    )}
                  </div>
                  <p className="vocabExample">“{example.sentence}”</p>
                  {exampleTranslation && (
                    <small className="vocabVi">
                      {exampleTranslation.translatedSentence}
                    </small>
                  )}
                </section>
              );
            })}

            {senses.length > 1 && (
              <section className="vocabRelated">
                <span className="vocabulary-section-label">Related words</span>
                <div className="keywordRow">
                  {senses
                    .filter((sense) => sense.id !== primary.id)
                    .map((sense) => (
                      <span className="relatedChip" key={sense.id}>
                        {sense.term}
                      </span>
                    ))}
                </div>
              </section>
            )}
          </>
        )}
      </section>
    </div>
  );
}
