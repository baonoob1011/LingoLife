import { useEffect, useRef, useState } from "react";
import { usePortal } from "../../engine/Portals";
import { placePlayerOrder } from "../../engine/cafeSimulation";
import type { Building } from "../../engine/buildings";
import { speak, stopSpeaking, listen } from "../taxi";
import { Desk } from "./Desk";
import { TableService } from "./TableService";
import { CafeAiStudio } from "./CafeAiStudio";
import {
  CAFE_MASTERY_CHANGED_EVENT,
  promoteSpokenVocabToMastered,
} from "./cafePassiveData";
import {
  baristaPersona,
  cafeShopGuide,
  coffeeMenu,
  coffeeScenarios,
  evaluateNaturalness,
  loadCafeProgress,
  saveCafeProgress,
  type CafeProgress,
  type CoffeeScenario,
  type IdeaOption,
  type KeyPhrase,
  type Lesson,
} from "./lessons";

const lessons: Record<string, Lesson> = {
  market: [
    "Which item are you looking for?",
    /\b(apple|pear|orange)s?\b/i,
    "How many would you like?",
    /\b([1-9]\d?|one|two|three|four|five|six|dozen)\b/i,
    "Here you are. The register is by the entrance.",
  ],
  home: [
    "Hi, I just moved in next door. What's your name?",
    /\b(i am|i'm|name is|call me) .+/i,
    "Would you like to meet for coffee?",
    /\b(yes|sure|great|no|sorry|love to)\b/i,
    "Thanks for the chat. See you around!",
  ],
  library: [
    "What would you like to borrow?",
    /\b(book|novel|magazine|dictionary)s?\b/i,
    "Do you have a library card?",
    /\b(yes|no|have|don't|do)\b/i,
    "Please visit the circulation desk for checkout or registration.",
  ],
  school: [
    "Welcome! Which language are you studying?",
    /\benglish\b/i,
    "What would you like to practice?",
    /\b(speaking|writing|reading|listening|grammar|conversation)\b/i,
    "Let's work on that in class today.",
  ],
  diner: [
    "Welcome! A table for how many?",
    /\b([1-8]|one|two|three|four|five|six|seven|eight)\b/i,
    "Would you prefer a booth or a table?",
    /\b(booth|table)\b/i,
    "Right this way. I'll bring your menus.",
  ],
};

type PracticeMode = "guided" | "assisted" | "real";
type PanelTab = "prep" | "talk" | "ai" | "vocab";

type ChatMessage = {
  id: number;
  who: "npc" | "user";
  en: string;
  vi?: string;
  cultureTip?: string;
  phrases?: KeyPhrase[];
  natural?: boolean;
  xp?: number;
  upgrade?: string;
};

function initialMessages(scenario: CoffeeScenario): ChatMessage[] {
  const first = scenario.steps[0];
  return [
    {
      id: 1,
      who: "npc",
      en: first.promptEn,
      vi: first.promptVi,
      cultureTip: first.cultureTip,
      phrases: first.phrases,
    },
  ];
}

function CafePractice({ initialTab = "talk" }: { initialTab?: PanelTab }) {
  const [progress, setProgress] = useState<CafeProgress>(() =>
    loadCafeProgress(),
  );
  const [tab, setTab] = useState<PanelTab>(initialTab);
  const [mode, setMode] = useState<PracticeMode>("guided");
  const [scenarioIndex, setScenarioIndex] = useState(0);
  const scenario = coffeeScenarios[scenarioIndex];
  const [step, setStep] = useState(0);
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    initialMessages(coffeeScenarios[0]),
  );
  const [text, setText] = useState("");
  const [micStatus, setMicStatus] = useState("");
  const [coach, setCoach] = useState<{ en: string; vi: string } | null>(null);
  const [showVi, setShowVi] = useState(false);
  const [revealedIds, setRevealedIds] = useState<number[]>([]);
  const [translatedIds, setTranslatedIds] = useState<number[]>([]);
  const [activePhrase, setActivePhrase] = useState<KeyPhrase | null>(null);
  const [pickedIdea, setPickedIdea] = useState<IdeaOption | null>(null);
  const [voiceOn, setVoiceOn] = useState(true);
  const [slow, setSlow] = useState(false);
  const [hintTier, setHintTier] = useState<0 | 1 | 2>(0);

  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const rate = slow ? 0.82 : 0.96;
  const done = step >= scenario.steps.length;
  const currentStep = done ? undefined : scenario.steps[step];
  const latestNpc = [...messages].reverse().find((m) => m.who === "npc");
  const latestNpcId = latestNpc?.id;
  const latestNpcEn = latestNpc?.en;
  const earnedXp = messages.reduce((sum, m) => sum + (m.xp ?? 0), 0);
  const upgrades = messages.filter((m) => m.who === "user" && m.upgrade);
  const scenarioPhrases = scenario.steps.flatMap((s) => s.phrases);
  const blurNpc = mode === "real";

  function updateProgress(updater: (prev: CafeProgress) => CafeProgress) {
    setProgress((prev) => {
      const next = updater(prev);
      saveCafeProgress(next);
      return next;
    });
  }

  function toggleSavedPhrase(phrase: KeyPhrase) {
    updateProgress((prev) => {
      const exists = prev.savedPhrases.some((p) => p.en === phrase.en);
      return {
        ...prev,
        savedPhrases: exists
          ? prev.savedPhrases.filter((p) => p.en !== phrase.en)
          : [...prev.savedPhrases, phrase],
      };
    });
  }

  function resetScenario(nextIndex: number, nextMode?: PracticeMode) {
    const next = coffeeScenarios[nextIndex];
    setScenarioIndex(nextIndex);
    if (nextMode) setMode(nextMode);
    setStep(0);
    setMessages(initialMessages(next));
    setText("");
    setMicStatus("");
    setCoach(null);
    setHintTier(0);
    setRevealedIds([]);
    setTranslatedIds([]);
    setActivePhrase(null);
    setPickedIdea(null);
  }

  useEffect(() => {
    if (tab === "talk" && voiceOn && latestNpcEn) {
      speak(latestNpcEn, { gender: baristaPersona.gender, rate });
    }
    return () => stopSpeaking();
  }, [tab, voiceOn, latestNpcId, latestNpcEn, rate]);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [messages.length, coach, done, pickedIdea]);

  function submitReply(raw: string) {
    const reply = raw.trim();
    if (!reply || !currentStep) return;
    setMicStatus("");

    if (!currentStep.expect.test(reply)) {
      setText(reply);
      setCoach({ en: currentStep.nudgeEn, vi: currentStep.nudgeVi });
      return;
    }

    const { natural, xp } = evaluateNaturalness(reply);
    promoteSpokenVocabToMastered(reply);
    const nextStep = step + 1;
    const isFinished = nextStep >= scenario.steps.length;
    const npcReply = isFinished
      ? {
          en: scenario.closingEn,
          vi: scenario.closingVi,
          cultureTip: undefined,
          phrases: [] as KeyPhrase[],
        }
      : {
          en: scenario.steps[nextStep].promptEn,
          vi: scenario.steps[nextStep].promptVi,
          cultureTip: scenario.steps[nextStep].cultureTip,
          phrases: scenario.steps[nextStep].phrases,
        };

    setMessages((prev) => [
      ...prev,
      {
        id: prev.length + 1,
        who: "user",
        en: reply,
        natural,
        xp,
        upgrade: natural ? undefined : currentStep.naturalExample,
      },
      {
        id: prev.length + 2,
        who: "npc",
        en: npcReply.en,
        vi: npcReply.vi,
        cultureTip: npcReply.cultureTip,
        phrases: npcReply.phrases,
      },
    ]);
    setStep(nextStep);
    setText("");
    setCoach(null);
    setHintTier(0);
    setActivePhrase(null);
    setPickedIdea(null);

    if (isFinished) {
      updateProgress((prev) =>
        prev.completed.includes(scenario.id)
          ? prev
          : { ...prev, completed: [...prev.completed, scenario.id] },
      );
      window.dispatchEvent(new Event(CAFE_MASTERY_CHANGED_EVENT));
      if (
        [
          "order-drink",
          "full-visit",
          "sold-out",
          "correct-mistake",
          "change-order",
          "stay-on-budget",
          "slow-down",
          "clarification",
        ].includes(scenario.id)
      ) {
        const joined = [...messages.map((m) => m.en), reply].join(" ");
        const isIced = /\b(iced|cold)\b/i.test(joined);
        const drink = /\bmocha\b/i.test(joined)
          ? isIced
            ? "Iced Mocha"
            : "Hot Mocha"
          : /\btea\b/i.test(joined)
            ? isIced
              ? "Iced Tea"
              : "Botanical Tea"
            : isIced
              ? "Iced Latte"
              : "House Latte";
        placePlayerOrder(drink);
      }
    }
  }

  return (
    <section className="desk cafeDesk">
      <div className="cafeHeader">
        <div>
          <strong>
            {baristaPersona.name} · {baristaPersona.role}
          </strong>
          <small>
            Juniper Coffee · {progress.completed.length}/
            {coffeeScenarios.length} done
          </small>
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
            aria-pressed={slow}
            onClick={() => setSlow((s) => !s)}
          >
            {slow ? "0.8x" : "1.0x"}
          </button>
          <button
            type="button"
            aria-pressed={voiceOn}
            onClick={() => {
              const next = !voiceOn;
              setVoiceOn(next);
              if (!next) stopSpeaking();
            }}
          >
            {voiceOn ? "Voice" : "Muted"}
          </button>
        </div>
      </div>

      {/* 3-step shop learning navigation */}
      <div className="cafeTabs" role="tablist" aria-label="Learning flow">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "prep"}
          onClick={() => setTab("prep")}
        >
          ① Hiểu quán
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "talk"}
          onClick={() => setTab("talk")}
        >
          ② Kịch bản
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "ai"}
          onClick={() => setTab("ai")}
        >
          ✨ Tự do & Gia sư
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "vocab"}
          onClick={() => setTab("vocab")}
        >
          ③ Sổ từ ({progress.savedPhrases.length})
        </button>
      </div>

      {tab === "ai" && (
        <CafeAiStudio
          showVi={showVi}
          voiceOn={voiceOn}
          rate={rate}
          onSavePhrase={toggleSavedPhrase}
        />
      )}

      {tab === "prep" && (
        <div className="prepPane">
          <div className="prepSection">
            <div className="cafeMissionTop">
              <span>Quy trình 4 bước khi vào quán Cafe</span>
            </div>
            <ol className="guideFlow">
              {cafeShopGuide.map((g) => (
                <li key={g.step}>
                  <div className="guideTitle">
                    <strong>
                      {g.step}. {g.titleVi}
                    </strong>
                    <button
                      type="button"
                      className="replayBtn"
                      onClick={() =>
                        speak(g.youCanSay, {
                          gender: baristaPersona.gender,
                          rate,
                        })
                      }
                    >
                      🔊
                    </button>
                  </div>
                  <small className="guideBarista">
                    Barista: “{g.baristaSays}”
                  </small>
                  <small className="guideYou">Bạn nói: “{g.youCanSay}”</small>
                </li>
              ))}
            </ol>
          </div>

          <div className="prepSection">
            <div className="cafeMissionTop">
              <span>Cụm từ cần biết cho bài “{scenario.title}”</span>
            </div>
            <div className="prepPhrases">
              {scenarioPhrases.map((p) => {
                const saved = progress.savedPhrases.some((s) => s.en === p.en);
                return (
                  <div key={p.en} className="prepPhraseRow">
                    <div>
                      <strong>{p.en}</strong>
                      <small>{p.vi}</small>
                    </div>
                    <div className="vocabBtns">
                      <button
                        type="button"
                        onClick={() =>
                          speak(p.en, { gender: baristaPersona.gender, rate })
                        }
                      >
                        🔊
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSavedPhrase(p)}
                      >
                        {saved ? "★" : "☆"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            className="startTalkBtn"
            onClick={() => setTab("talk")}
          >
            Bắt đầu nói chuyện với Leo →
          </button>
        </div>
      )}

      {tab === "vocab" && (
        <div className="vocabDrawer">
          <div className="cafeMissionTop">
            <span>Sổ từ vựng Juniper Coffee</span>
            <button type="button" onClick={() => setTab("talk")}>
              Quay lại
            </button>
          </div>
          {progress.savedPhrases.length === 0 ? (
            <p className="vocabEmpty">
              Bấm vào các cụm từ 💡 trong hội thoại hoặc tab ① Hiểu quán để lưu
              vào đây ôn tập.
            </p>
          ) : (
            <ul className="vocabList">
              {progress.savedPhrases.map((p) => (
                <li key={p.en}>
                  <div>
                    <strong>{p.en}</strong>
                    <small>{p.vi}</small>
                  </div>
                  <div className="vocabBtns">
                    <button
                      type="button"
                      onClick={() =>
                        speak(p.en, { gender: baristaPersona.gender, rate })
                      }
                    >
                      🔊
                    </button>
                    <button type="button" onClick={() => toggleSavedPhrase(p)}>
                      ×
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === "talk" && (
        <>
          <div className="scenarioBar">
            <select
              className="cafeSelect"
              aria-label="Coffee lesson"
              value={scenario.id}
              onChange={(e) => {
                const idx = coffeeScenarios.findIndex(
                  (s) => s.id === e.target.value,
                );
                if (idx >= 0) resetScenario(idx);
              }}
            >
              {coffeeScenarios.map((item) => {
                const isDone = progress.completed.includes(item.id);
                return (
                  <option key={item.id} value={item.id}>
                    {(isDone ? "✓ " : "") + item.title}
                  </option>
                );
              })}
            </select>
          </div>

          {/* 3-level difficulty selector: Guided -> Assisted -> Real Life */}
          <div className="modeBar" aria-label="Difficulty mode">
            {(
              [
                ["guided", "🟢 Dẫn dắt"],
                ["assisted", "🟡 Tự ghép"],
                ["real", "🔴 Thực chiến"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={mode === key}
                onClick={() => {
                  setMode(key);
                  setPickedIdea(null);
                  if (key === "real") setShowVi(false);
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="cafeMission">
            <div className="cafeMissionTop">
              <span>{scenario.level}</span>
              <span>{done ? `Completed ✓ · +${earnedXp} XP` : "Goals"}</span>
            </div>
            <ul className="goalList">
              {scenario.steps.map((s, idx) => (
                <li key={s.goalEn} className={idx < step ? "goalDone" : ""}>
                  <span>{idx < step ? "☑" : "☐"}</span>
                  <span>
                    {s.goalEn}
                    {(showVi || mode === "guided") && (
                      <small> · {s.goalVi}</small>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="cafeMenu" aria-label="Menu">
            {coffeeMenu.map((item) => (
              <span key={item.name} className="menuChip">
                {item.name} · {item.price}
              </span>
            ))}
          </div>

          <div className="cafeLog" ref={logRef}>
            {messages.map((msg) => {
              const blurred =
                msg.who === "npc" && blurNpc && !revealedIds.includes(msg.id);
              const showLineVi = showVi || translatedIds.includes(msg.id);
              return (
                <div
                  key={msg.id}
                  className={
                    msg.who === "npc" ? "bubble bubbleNpc" : "bubble bubbleUser"
                  }
                >
                  <div className="bubbleRow">
                    <span
                      className={blurred ? "blurredText" : ""}
                      onClick={() => {
                        if (blurred) setRevealedIds((r) => [...r, msg.id]);
                      }}
                    >
                      {msg.en}
                    </span>
                    {msg.who === "npc" && (
                      <div className="bubbleBtns">
                        <button
                          type="button"
                          className="replayBtn"
                          aria-label="Replay line"
                          onClick={() =>
                            speak(msg.en, {
                              gender: baristaPersona.gender,
                              rate,
                            })
                          }
                        >
                          🔊
                        </button>
                        {!showVi && msg.vi && (
                          <button
                            type="button"
                            className="replayBtn"
                            aria-label="Toggle Vietnamese"
                            onClick={() =>
                              setTranslatedIds((ids) =>
                                ids.includes(msg.id)
                                  ? ids.filter((x) => x !== msg.id)
                                  : [...ids, msg.id],
                              )
                            }
                          >
                            VI
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  {showLineVi && msg.vi && (
                    <small className="bubbleVi">{msg.vi}</small>
                  )}
                  {msg.who === "npc" && mode === "guided" && msg.cultureTip && (
                    <small className="cultureTip">🌍 {msg.cultureTip}</small>
                  )}
                  {msg.who === "npc" &&
                    msg.phrases &&
                    msg.phrases.length > 0 && (
                      <div className="phraseRow">
                        {msg.phrases.map((p) => (
                          <button
                            key={p.en}
                            type="button"
                            className="phraseChip"
                            onClick={() => {
                              setActivePhrase(p);
                              speak(p.en, {
                                gender: baristaPersona.gender,
                                rate,
                              });
                            }}
                          >
                            💡 {p.en}
                          </button>
                        ))}
                      </div>
                    )}
                  {msg.who === "user" && msg.xp && (
                    <div className="userMeta">
                      {msg.natural
                        ? `✨ Natural · +${msg.xp} XP`
                        : `+${msg.xp} XP`}
                    </div>
                  )}
                  {msg.who === "user" && msg.upgrade && (
                    <div className="upgradeNote">
                      <span>✨ Try: “{msg.upgrade}”</span>
                      <button
                        type="button"
                        className="replayBtn"
                        onClick={() =>
                          speak(msg.upgrade!, {
                            gender: baristaPersona.gender,
                            rate,
                          })
                        }
                      >
                        🔊
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {activePhrase && (
            <div className="phraseCard">
              <div>
                <strong>{activePhrase.en}</strong>
                <small>{activePhrase.vi}</small>
              </div>
              <button
                type="button"
                onClick={() => toggleSavedPhrase(activePhrase)}
              >
                {progress.savedPhrases.some((p) => p.en === activePhrase.en)
                  ? "★ Saved"
                  : "☆ Save"}
              </button>
            </div>
          )}

          {/* Idea Cards: solves 'blank mind / bí ý' in Guided & Assisted modes */}
          {!done && currentStep && mode !== "real" && (
            <div className="ideaDeck">
              <small className="ideaLabel">
                {mode === "guided"
                  ? "💭 Bí ý? Chọn điều bạn muốn nói:"
                  : "💭 Gợi ý hướng trả lời (tự nói bằng lời của bạn):"}
              </small>
              <div className="ideaChips">
                {currentStep.ideas.map((idea) => (
                  <button
                    key={idea.labelEn}
                    type="button"
                    className={
                      pickedIdea?.labelEn === idea.labelEn
                        ? "ideaBtn active"
                        : "ideaBtn"
                    }
                    onClick={() => {
                      if (mode === "guided") {
                        setPickedIdea(idea);
                        speak(idea.sentence, {
                          gender: baristaPersona.gender,
                          rate,
                        });
                      } else {
                        setCoach({
                          en: `Idea: ${idea.labelEn} — try "${currentStep.frame}"`,
                          vi: `Ý tưởng: ${idea.labelVi}`,
                        });
                      }
                    }}
                  >
                    {idea.labelVi}
                  </button>
                ))}
              </div>

              {mode === "guided" && pickedIdea && (
                <div className="speakCard">
                  <div className="speakCardHead">
                    <small>Đọc to câu này theo ý bạn chọn:</small>
                    <button
                      type="button"
                      className="replayBtn"
                      onClick={() =>
                        speak(pickedIdea.sentence, {
                          gender: baristaPersona.gender,
                          rate,
                        })
                      }
                    >
                      🔊 Nghe mẫu
                    </button>
                  </div>
                  <p className="speakSentence">“{pickedIdea.sentence}”</p>
                  <div className="speakActions">
                    <button
                      type="button"
                      className="micHero"
                      onClick={() => listen(submitReply, setMicStatus)}
                    >
                      🎙 Đọc câu này
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setText(pickedIdea.sentence);
                        inputRef.current?.focus();
                      }}
                    >
                      Điền vào ô
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {coach && (
            <div className="cafeCoach" role="status" aria-live="polite">
              <strong>Tip:</strong> {coach.en}
              {showVi && <small>{coach.vi}</small>}
            </div>
          )}

          {hintTier > 0 && currentStep && (
            <div className="cafeHintsBox">
              <div className="frameRow">
                <small>Build your sentence:</small>
                <strong>{currentStep.frame}</strong>
                <div className="keywordRow">
                  {currentStep.keywords.map((kw) => (
                    <span key={kw} className="keywordChip">
                      {kw}
                    </span>
                  ))}
                </div>
              </div>
              {hintTier === 1 ? (
                <button
                  type="button"
                  className="moreHintBtn"
                  onClick={() => setHintTier(2)}
                >
                  Need full example?
                </button>
              ) : (
                <div className="cafeHints">
                  {currentStep.hints.map((hint) => (
                    <div key={hint} className="hintItem">
                      <button
                        type="button"
                        onClick={() => {
                          setText(hint);
                          inputRef.current?.focus();
                        }}
                      >
                        {hint}
                      </button>
                      <button
                        type="button"
                        className="replayBtn"
                        aria-label="Listen to example"
                        onClick={() =>
                          speak(hint, { gender: baristaPersona.gender, rate })
                        }
                      >
                        🔊
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {!done ? (
            <form
              className="cafeForm"
              onSubmit={(e) => {
                e.preventDefault();
                submitReply(text);
              }}
            >
              <button
                type="button"
                className={
                  micStatus === "Listening…" ? "micHero listening" : "micHero"
                }
                onClick={() => listen(submitReply, setMicStatus)}
              >
                🎙 {micStatus === "Listening…" ? "Listening" : "Speak"}
              </button>
              <input
                ref={inputRef}
                aria-label="Reply"
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={240}
                placeholder="Or type in English…"
              />
              <button type="submit">Send</button>
              <button
                type="button"
                aria-pressed={hintTier > 0}
                onClick={() => setHintTier((t) => (t === 0 ? 1 : 0))}
              >
                Hint
              </button>
            </form>
          ) : (
            <div className="recapCard">
              <div className="recapHead">
                <strong>🧾 Juniper Coffee Receipt · +{earnedXp} XP</strong>
                <small>
                  {progress.completed.length}/{coffeeScenarios.length} bài xong
                </small>
              </div>
              {upgrades.length > 0 && (
                <p className="recapTip">
                  ✨ Lần sau thử nói: “{upgrades[0].upgrade}”
                </p>
              )}
              {mode !== "real" && (
                <button
                  type="button"
                  className="levelUpBtn"
                  onClick={() =>
                    resetScenario(
                      scenarioIndex,
                      mode === "guided" ? "assisted" : "real",
                    )
                  }
                >
                  {mode === "guided"
                    ? "Thử lại mức 🟡 Tự ghép (bớt gợi ý) →"
                    : "Thử lại mức 🔴 Thực chiến (không gợi ý) →"}
                </button>
              )}
              <div className="cafeDone">
                <button
                  type="button"
                  onClick={() => resetScenario(scenarioIndex)}
                >
                  Practice again
                </button>
                <button
                  type="button"
                  onClick={() =>
                    resetScenario((scenarioIndex + 1) % coffeeScenarios.length)
                  }
                >
                  Next scenario
                </button>
              </div>
            </div>
          )}

          {micStatus && micStatus !== "Listening…" && (
            <p className="cafeStatus" aria-live="polite">
              {micStatus}
            </p>
          )}
        </>
      )}
    </section>
  );
}

function BasicPractice({ building }: { building: Building }) {
  const [step, advance] = useState(0);
  const [text, input] = useState("");
  const [status, report] = useState("");
  const [voice, toggle] = useState(true);
  const lesson = lessons[building.id];
  const line = lesson?.[step * 2] as string | undefined;

  useEffect(() => {
    if (voice && line) speak(line);
    return () => stopSpeaking();
  }, [voice, line]);

  function answer(s: string) {
    if (!lesson || step >= 2) return;
    if ((lesson[step * 2 + 1] as RegExp).test(s)) {
      advance(step + 1);
      report("");
      input("");
    } else {
      input(s);
      report("Could you say that another way?");
    }
  }

  return (
    <section className="desk">
      <small>
        {building.name} · {building.room!.role}
      </small>
      <h3>{line}</h3>
      {step < 2 ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            answer(text);
          }}
        >
          <input
            aria-label="Reply"
            value={text}
            onChange={(e) => input(e.target.value)}
            maxLength={240}
            placeholder="Reply in English"
          />
          <button>Send</button>
          <button type="button" onClick={() => listen(answer, report)}>
            Mic
          </button>
        </form>
      ) : (
        <button onClick={() => advance(0)}>Practice again</button>
      )}
      <p aria-live="polite">{status}</p>
      <button onClick={() => toggle(!voice)}>
        Voice {voice ? "on" : "off"}
      </button>
    </section>
  );
}

export function Practice({
  building,
  target = "barista",
}: {
  building: Building;
  target?: "barista" | "server" | "ai";
}) {
  return (
    <div className="practice" role="dialog" aria-label={building.name}>
      <button
        className="leave"
        onClick={() => {
          stopSpeaking();
          usePortal.setState({ talking: false });
        }}
      >
        Close · Esc
      </button>
      {building.site ? (
        <Desk site={building.site} />
      ) : building.id === "cafe" ? (
        target === "server" ? (
          <TableService />
        ) : (
          <CafePractice initialTab={target === "ai" ? "ai" : "talk"} />
        )
      ) : (
        <BasicPractice building={building} />
      )}
    </div>
  );
}
