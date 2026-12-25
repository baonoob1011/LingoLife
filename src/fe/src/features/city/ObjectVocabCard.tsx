import { useEffect, useState } from "react";
import { usePortal } from "../../engine/Portals";
import { speak, stopSpeaking } from "../taxi";
import {
  CAFE_OBJECT_VOCAB,
  loadVocabStages,
  markVocabStage,
  type VocabStage,
} from "./cafePassiveData";

export function ObjectVocabCard({ objectId }: { objectId: string }) {
  const entry = CAFE_OBJECT_VOCAB[objectId];
  const [showVi, setShowVi] = useState(false);
  const [stage, setStage] = useState<VocabStage>(
    () => loadVocabStages()[objectId] ?? "encountered",
  );

  useEffect(() => {
    if (!entry) return;
    const next = markVocabStage(entry.id, "encountered");
    setStage(next[entry.id] ?? "encountered");
    speak(entry.word, { gender: "male", rate: 0.92 });
    return () => stopSpeaking();
  }, [entry]);

  if (!entry) return null;

  function markPracticed() {
    const next = markVocabStage(entry.id, "practiced");
    setStage(next[entry.id] ?? "practiced");
  }

  return (
    <div className="practice" role="dialog" aria-label={entry.word}>
      <button
        className="leave"
        onClick={() => {
          stopSpeaking();
          usePortal.setState({ inspectingId: null });
        }}
      >
        Close · Esc
      </button>
      <section className="desk vocabCard">
        <div className="vocabCardHead">
          <div>
            <span className="posBadge">{entry.partOfSpeech}</span>
            <span
              className={
                stage === "practiced" || stage === "mastered"
                  ? "stageBadge practiced"
                  : "stageBadge"
              }
            >
              {stage === "mastered"
                ? "Mastered ★"
                : stage === "practiced"
                  ? "Practiced ✓"
                  : "Encountered"}
            </span>
          </div>
          <div className="cafeTools">
            <button
              type="button"
              aria-pressed={showVi}
              onClick={() => setShowVi((v) => !v)}
            >
              VI
            </button>
            <button
              type="button"
              onClick={() => {
                speak(entry.word, { gender: "male", rate: 0.9 });
                markPracticed();
              }}
            >
              🔊 US Audio
            </button>
          </div>
        </div>

        <h3 className="vocabWord">{entry.word}</h3>
        <p className="vocabIpa">{entry.ipa}</p>
        {showVi && <p className="vocabMeaning">{entry.meaningVi}</p>}

        <div className="vocabBlock">
          <div className="vocabBlockHead">
            <small>Example in context</small>
            <button
              type="button"
              className="replayBtn"
              onClick={() => {
                speak(entry.exampleEn, { gender: "male", rate: 0.94 });
                markPracticed();
              }}
            >
              🔊 Listen
            </button>
          </div>
          <p className="vocabExample">“{entry.exampleEn}”</p>
          {showVi && <small className="vocabVi">{entry.exampleVi}</small>}
        </div>

        <div className="vocabBlock">
          <small>Common expression</small>
          <div className="vocabExprRow">
            <strong>“{entry.expression}”</strong>
            <button
              type="button"
              className="replayBtn"
              onClick={() => {
                speak(entry.expression, { gender: "male", rate: 0.92 });
                markPracticed();
              }}
            >
              🔊
            </button>
          </div>
        </div>

        <div className="vocabRelated">
          <small>Related vocabulary:</small>
          <div className="keywordRow">
            {entry.related.map((word) => (
              <button
                key={word}
                type="button"
                className="relatedChip"
                onClick={() => speak(word, { gender: "male", rate: 0.92 })}
              >
                {word}
              </button>
            ))}
          </div>
        </div>

      </section>
    </div>
  );
}
