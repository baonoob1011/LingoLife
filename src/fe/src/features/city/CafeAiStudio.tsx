import { useEffect, useRef, useState } from "react";
import { placePlayerOrder } from "../../engine/cafeSimulation";
import {
  askDialogueCoach,
  endDialogueSession,
  NpcApiError,
  sendDialogueMessage,
  startDialogueSession,
  type CoachAnswerResponse,
  type EnglishLevel,
  type GrammarCorrectionDto,
} from "../../infrastructure/npcApi";
import { listen, speak, stopSpeaking } from "../taxi";
import { cafeOfflineFallback } from "./cafeOfflineFallback";
import {
  CAFE_AI_ACTIVITY_EVENT,
  promoteSpokenVocabToMastered,
} from "./cafePassiveData";
import { baristaPersona, type KeyPhrase } from "./lessons";
import "./cafeMastery.css";

type AiSubMode = "FREE_TALK" | "COACH";

type AiTurnItem = {
  id: number;
  kind: "npc" | "user" | "coach";
  textEn: string;
  textVi?: string;
  grammar?: GrammarCorrectionDto | null;
  coachData?: CoachAnswerResponse;
  masteredWords?: string[];
};

const LEVELS: EnglishLevel[] = ["A1", "A2", "B1", "B2"];
const COACH_QUICK_QUESTIONS = [
  "Sao không nói 'I want buy' khi gọi món?",
  "'For here' với 'to go' khác nhau sao?",
  "Muốn gọi ít đá ít đường nói thế nào?",
];

function formatApiErrorVi(err: unknown): string {
  if (err instanceof NpcApiError) {
    if (err.code === "AI_RATE_LIMIT_EXCEEDED") {
      return "⏳ Bạn hỏi hơi nhanh — chờ vài giây rồi thử lại nhé (429).";
    }
    if (err.code === "CONVERSATION_ALREADY_CLOSED") {
      return "🔄 Phiên trò chuyện đã kết thúc — hãy chọn lại trình độ để mở phiên mới.";
    }
    return `⚠️ [${err.code}] ${err.message}`;
  }
  return "⚠️ Không kết nối được hội thoại, vui lòng thử lại.";
}

export function CafeAiStudio({
  npcCode = "CAFE_LEO_BARISTA",
  npcName = "Leo",
  showVi,
  voiceOn,
  rate,
  onSavePhrase,
}: {
  npcCode?: string;
  npcName?: string;
  showVi: boolean;
  voiceOn: boolean;
  rate: number;
  onSavePhrase: (phrase: KeyPhrase) => void;
}) {
  const [subMode, setSubMode] = useState<AiSubMode>("FREE_TALK");
  const [level, setLevel] = useState<EnglishLevel>("A2");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [turns, setTurns] = useState<AiTurnItem[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [micStatus, setMicStatus] = useState("");
  const [apiNotice, setApiNotice] = useState("");
  const [providerTag, setProviderTag] = useState("");

  const logRef = useRef<HTMLDivElement>(null);
  const convIdRef = useRef<string | null>(null);
  const nextTurnId = useRef(1);
  const mountedRef = useRef(true);
  const voiceRef = useRef(voiceOn);
  const rateRef = useRef(rate);
  voiceRef.current = voiceOn;
  rateRef.current = rate;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setBusy(true);
    setApiNotice("");
    startDialogueSession(
      { npcCode, englishLevel: level, mode: "FREE_TALK" },
      cafeOfflineFallback,
    )
      .then((res) => {
        if (cancelled) return;
        setConversationId(res.conversationId);
        convIdRef.current = res.conversationId;
        setTurns([
          {
            id: nextTurnId.current++,
            kind: "npc",
            textEn: res.openingReplyEn,
            textVi: res.openingReplyVi,
          },
        ]);
        setSuggestions(res.suggestedResponses);
        if (voiceRef.current) {
          speak(res.openingReplyEn, {
            gender: baristaPersona.gender,
            rate: rateRef.current,
          });
        }
      })
      .catch((err) => {
        if (!cancelled) setApiNotice(formatApiErrorVi(err));
      })
      .finally(() => {
        if (!cancelled) setBusy(false);
      });

    return () => {
      cancelled = true;
      stopSpeaking();
      if (convIdRef.current) {
        void endDialogueSession(convIdRef.current);
      }
    };
  }, [level, npcCode]);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [turns.length, busy]);

  async function sendCoachQuestion(convId: string, clean: string) {
    const answer = await askDialogueCoach(
      convId,
      { question: clean, englishLevel: level },
      cafeOfflineFallback,
    );
    if (!mountedRef.current) return;
    setProviderTag(answer.provider);
    window.dispatchEvent(
      new CustomEvent(CAFE_AI_ACTIVITY_EVENT, { detail: { turns: 1 } }),
    );
    setTurns((prev) => [
      ...prev,
      {
        id: nextTurnId.current++,
        kind: "coach",
        textEn: answer.naturalExampleEn,
        textVi: answer.answerVi,
        coachData: answer,
      },
    ]);
  }

  async function sendFreeTalkTurn(convId: string, clean: string) {
    const res = await sendDialogueMessage(
      convId,
      { message: clean, mode: "FREE_TALK", englishLevel: level },
      cafeOfflineFallback,
    );
    if (!mountedRef.current) return;
    setProviderTag(res.provider);
    setSuggestions(res.suggestedResponses ?? []);
    window.dispatchEvent(
      new CustomEvent(CAFE_AI_ACTIVITY_EVENT, { detail: { turns: 1 } }),
    );

    const promoted = promoteSpokenVocabToMastered(
      clean,
      res.matchedVocabulary ?? [],
    );

    if (res.action?.actionCode === "CREATE_ORDER") {
      const itemName = String(res.action.parameters?.itemName ?? "Iced Latte");
      const temp = String(res.action.parameters?.temperature ?? "iced");
      const drinkLabel =
        temp === "iced" && !itemName.toLowerCase().includes("iced")
          ? `Iced ${itemName}`
          : itemName;
      placePlayerOrder(drinkLabel);
    }

    setTurns((prev) => [
      ...prev,
      {
        id: nextTurnId.current++,
        kind: "npc",
        textEn: res.replyEn,
        textVi: res.replyVi,
        grammar: res.grammarFeedback?.hasError ? res.grammarFeedback : null,
        masteredWords: promoted,
      },
    ]);

    if (voiceRef.current) {
      speak(res.replyEn, {
        gender: baristaPersona.gender,
        rate: rateRef.current,
      });
    }
  }

  async function handleSend(rawText: string) {
    const clean = rawText.trim();
    if (!clean || busy || !conversationId) return;
    setInput("");
    setMicStatus("");
    setApiNotice("");
    setBusy(true);
    setTurns((prev) => [
      ...prev,
      { id: nextTurnId.current++, kind: "user", textEn: clean },
    ]);

    try {
      if (subMode === "COACH") {
        await sendCoachQuestion(conversationId, clean);
      } else {
        await sendFreeTalkTurn(conversationId, clean);
      }
    } catch (err) {
      if (mountedRef.current) setApiNotice(formatApiErrorVi(err));
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  }

  return (
    <div className="cafeAiStudio">
      <div className="cafeAiTopBar">
        <div className="cafeAiModeSwitch" role="tablist" aria-label="AI mode">
          <button
            type="button"
            role="tab"
            aria-selected={subMode === "FREE_TALK"}
            className={subMode === "FREE_TALK" ? "active" : ""}
            onClick={() => setSubMode("FREE_TALK")}
          >
            💬 Nói tự do ({npcName})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subMode === "COACH"}
            className={subMode === "COACH" ? "active" : ""}
            onClick={() => setSubMode("COACH")}
          >
            🎓 Hỏi Gia sư
          </button>
        </div>

        <div className="cafeAiLevelPills" aria-label="CEFR level">
          {LEVELS.map((lv) => (
            <button
              key={lv}
              type="button"
              aria-pressed={level === lv}
              className={level === lv ? "active" : ""}
              onClick={() => setLevel(lv)}
            >
              {lv}
            </button>
          ))}
        </div>
      </div>

      <small className="cafeAiHint">
        {subMode === "FREE_TALK"
          ? `Trò chuyện tự do ngoài kịch bản — đặt món, hỏi Wi-Fi, hay tán gẫu đời thường với ${npcName}.`
          : `Hỏi tiếng Việt/Anh thoải mái về ngữ pháp, phát âm, cách nói tự nhiên — không phá vai ${npcName}.`}
        {providerTag === "gemini"
          ? " · 🤖 Gemini AI"
          : providerTag === "local-fallback"
            ? " · ⚡ Demo nội bộ (thêm GEMINI_API_KEY để bật Gemini AI)"
            : providerTag
              ? ` · 📴 ${providerTag}`
              : ""}
      </small>

      <div className="cafeAiLog" ref={logRef}>
        {turns.map((t) => (
          <div key={t.id} className={`cafeAiBubble ${t.kind}`}>
            {t.kind === "coach" && t.coachData ? (
              <>
                <strong className="cafeCoachTitle">🎓 Gia sư tiếng Anh</strong>
                <div>{t.coachData.answerVi}</div>
                {t.coachData.naturalExampleEn && (
                  <div className="cafeCoachExample">
                    <strong>Mẫu tự nhiên:</strong> “
                    {t.coachData.naturalExampleEn}”{" "}
                    <button
                      type="button"
                      className="replayBtn"
                      aria-label="Play natural example audio"
                      onClick={() =>
                        speak(t.coachData!.naturalExampleEn, {
                          gender: baristaPersona.gender,
                          rate,
                        })
                      }
                    >
                      🔊
                    </button>
                  </div>
                )}
                {t.coachData.pronunciationTip && (
                  <small className="cafeCoachTip">
                    🗣️ {t.coachData.pronunciationTip}
                  </small>
                )}
                {t.coachData.suggestedVocabWord && (
                  <button
                    type="button"
                    className="cafeAiSaveBtn"
                    onClick={() =>
                      onSavePhrase({
                        en: t.coachData!.suggestedVocabWord,
                        vi: t.coachData!.suggestedVocabMeaningVi || "Từ mới",
                      })
                    }
                  >
                    + Lưu “{t.coachData.suggestedVocabWord}” vào sổ từ
                  </button>
                )}
              </>
            ) : (
              <>
                <div>
                  {t.textEn}{" "}
                  {t.kind === "npc" && (
                    <button
                      type="button"
                      className="replayBtn"
                      aria-label="Replay NPC speech"
                      onClick={() =>
                        speak(t.textEn, {
                          gender: baristaPersona.gender,
                          rate,
                        })
                      }
                    >
                      🔊
                    </button>
                  )}
                </div>
                {t.kind === "npc" && showVi && t.textVi && (
                  <small className="cafeAiViSub">{t.textVi}</small>
                )}
                {t.grammar?.hasError && (
                  <div className="cafeAiFeedback">
                    💡 <strong>Nói tự nhiên hơn:</strong> “
                    {t.grammar.correctedText}”
                    {t.grammar.explanation && (
                      <div>{t.grammar.explanation}</div>
                    )}
                  </div>
                )}
                {t.masteredWords && t.masteredWords.length > 0 && (
                  <div className="cafeAiFeedback">
                    ★ Đã nâng lên <strong>Mastered</strong>:{" "}
                    {t.masteredWords.join(", ")}
                  </div>
                )}
              </>
            )}
          </div>
        ))}
        {busy && (
          <div className="cafeAiBubble npc">
            <em>
              {subMode === "COACH"
                ? "🎓 Gia sư đang soạn giải thích…"
                : `☕ ${npcName} đang nghe và trả lời…`}
            </em>
          </div>
        )}
      </div>

      {subMode === "FREE_TALK" && suggestions.length > 0 && (
        <div className="cafeAiChips">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              disabled={busy}
              onClick={() => void handleSend(s)}
            >
              💬 {s}
            </button>
          ))}
        </div>
      )}

      {subMode === "COACH" && (
        <div className="cafeAiChips">
          {COACH_QUICK_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={busy}
              onClick={() => void handleSend(q)}
            >
              ❓ {q}
            </button>
          ))}
        </div>
      )}

      <form
        className="cafeAiForm"
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend(input);
        }}
      >
        <button
          type="button"
          className="cafeSecondaryBtn"
          aria-label="Speak with microphone"
          disabled={busy}
          onClick={() =>
            listen((spoken) => void handleSend(spoken), setMicStatus)
          }
        >
          🎤
        </button>
        <input
          aria-label={
            subMode === "COACH"
              ? "Question for English coach"
              : `Message to ${npcName}`
          }
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={400}
          placeholder={
            subMode === "COACH"
              ? "Hỏi gia sư bằng tiếng Việt hoặc Anh..."
              : `Nói hoặc gõ tiếng Anh tự do với ${npcName}...`
          }
        />
        <button type="submit" disabled={busy || !input.trim()}>
          Gửi
        </button>
      </form>
      {micStatus && <small className="cafeAiStatusWarn">{micStatus}</small>}
      {apiNotice && <small className="cafeAiStatusErr">{apiNotice}</small>}
    </div>
  );
}
