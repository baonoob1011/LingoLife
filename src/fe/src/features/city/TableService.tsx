import { useEffect, useState } from "react";
import { usePortal } from "../../engine/Portals";
import { placeTableOrder, useCafeSim } from "../../engine/cafeSimulation";
import { listen, speak, stopSpeaking } from "../taxi";
import { evaluateNaturalness } from "./lessons";
import {
  buildNaturalOrderSentence,
  parseFreeformTableOrder,
  serverPersona,
  TABLE_DRINKS,
  TABLE_FOODS,
  TABLE_QUICK_SCENARIOS,
  type TableBuilderState,
} from "./tableMenu";

type ServerMessage = {
  id: number;
  who: "maya" | "user";
  en: string;
  vi?: string;
  xp?: number;
};

type ServiceTab = "drinks" | "food" | "scenarios";

const DRINK_EXTRAS = [
  { id: "less ice", label: "Less ice", vi: "Ít đá" },
  { id: "half sweet", label: "Half sweet", vi: "Ít ngọt" },
  { id: "an extra shot", label: "Extra shot", vi: "+1 shot" },
];

const TABLE_QUICK_REQUESTS = [
  {
    id: "water",
    icon: "💧",
    label: "Iced Water",
    vi: "Xin nước lọc đá",
    sentence: "Could I get a glass of iced water, please?",
  },
  {
    id: "napkins",
    icon: "🧻",
    label: "Napkins",
    vi: "Xin khăn giấy",
    sentence: "Could we get some extra napkins, please?",
  },
  {
    id: "wifi",
    icon: "📶",
    label: "Wi-Fi",
    vi: "Hỏi mật khẩu Wi-Fi",
    sentence: "Excuse me, what's the Wi-Fi password here?",
  },
  {
    id: "check",
    icon: "🧾",
    label: "Get Check",
    vi: "Xin tính tiền",
    sentence: "Could I get the check when you have a moment, please?",
  },
];

export function TableService() {
  const seated = usePortal((s) => s.seated);
  const serverPhase = useCafeSim((s) => s.serverPhase);

  const [tab, setTab] = useState<ServiceTab>("drinks");
  const [builder, setBuilder] = useState<TableBuilderState>({
    drinkId: "matcha",
    foodId: "croissant",
    size: "medium",
    temp: "iced",
    milk: "oat milk",
    extras: [],
  });
  const [messages, setMessages] = useState<ServerMessage[]>([
    {
      id: 1,
      who: "maya",
      en: `Hi! Welcome to your ${seated?.label ?? "table"}. What drinks or pastries can I bring out for you?`,
      vi: `Chào bạn! Chọn nước hoặc bánh bên dưới, mình sẽ bưng khay ra tận bàn nhé!`,
    },
  ]);
  const [showHistory, setShowHistory] = useState(false);
  const [text, setText] = useState("");
  const [micStatus, setMicStatus] = useState("");
  const [showVi, setShowVi] = useState(true);
  const [voiceOn, setVoiceOn] = useState(true);
  const [slow, setSlow] = useState(false);
  const [justOrdered, setJustOrdered] = useState(false);
  const [lastXp, setLastXp] = useState(0);

  const rate = slow ? 0.82 : 0.98;
  const built = buildNaturalOrderSentence(builder);
  const selectedDrink = TABLE_DRINKS.find((d) => d.id === builder.drinkId);
  const selectedFood = TABLE_FOODS.find((f) => f.id === builder.foodId);
  const latestMaya = [...messages].reverse().find((m) => m.who === "maya");
  const hasSelection = Boolean(selectedDrink || selectedFood);

  useEffect(() => {
    if (voiceOn && latestMaya?.en) {
      speak(latestMaya.en, { gender: serverPersona.gender, rate });
    }
    return () => stopSpeaking();
  }, [voiceOn, latestMaya?.id, latestMaya?.en, rate]);

  function toggleExtra(id: string) {
    setBuilder((prev) => ({
      ...prev,
      extras: prev.extras.includes(id)
        ? prev.extras.filter((e) => e !== id)
        : [...prev.extras, id],
    }));
  }

  function submitToMaya(raw: string) {
    const reply = raw.trim();
    if (!reply) return;
    setMicStatus("");

    const { xp } = evaluateNaturalness(reply);
    const parsed = parseFreeformTableOrder(reply, builder);

    setMessages((prev) => [
      ...prev,
      { id: prev.length + 1, who: "user", en: reply, xp },
      {
        id: prev.length + 2,
        who: "maya",
        en: parsed.replyEn,
        vi: parsed.replyVi,
      },
    ]);
    setLastXp(xp);
    setText("");

    if (parsed.kind === "order" && seated) {
      placeTableOrder(seated.id, parsed.item);
      setJustOrdered(true);
    }
  }

  return (
    <section className="desk cafeDesk tsPanel">
      {/* Clean Header */}
      <div className="tsHeader">
        <div className="tsIdentity">
          <span className="tsAvatar" aria-hidden="true">
            M
          </span>
          <div>
            <strong>
              {serverPersona.name} · {serverPersona.role}
            </strong>
            <small>{seated?.label ?? "Starbucks Coffee"} · Table Service</small>
          </div>
        </div>
        <div className="tsControls">
          <button
            type="button"
            className={showVi ? "tsIconBtn active" : "tsIconBtn"}
            aria-pressed={showVi}
            onClick={() => setShowVi((v) => !v)}
          >
            VI
          </button>
          <button
            type="button"
            className={slow ? "tsIconBtn active" : "tsIconBtn"}
            aria-pressed={slow}
            onClick={() => setSlow((s) => !s)}
          >
            {slow ? "0.8x" : "1.0x"}
          </button>
          <button
            type="button"
            className={voiceOn ? "tsIconBtn active" : "tsIconBtn"}
            aria-pressed={voiceOn}
            onClick={() => {
              const next = !voiceOn;
              setVoiceOn(next);
              if (!next) stopSpeaking();
            }}
            aria-label={voiceOn ? "Mute voice" : "Unmute voice"}
          >
            {voiceOn ? "🔊" : "🔇"}
          </button>
        </div>
      </div>

      {/* Compact Maya Latest Speech Strip (replaces bulky second scrollbox!) */}
      {latestMaya && (
        <div className="tsMayaStrip">
          <div className="tsMayaTop">
            <span className="tsMayaLabel">Maya nói</span>
            <div className="tsMayaActions">
              {lastXp > 0 && <span className="xpBadge">+{lastXp} XP</span>}
              {messages.length > 2 && (
                <button
                  type="button"
                  className="tsLinkBtn"
                  onClick={() => setShowHistory((h) => !h)}
                >
                  {showHistory ? "Ẩn lịch sử" : `Lịch sử (${messages.length})`}
                </button>
              )}
              <button
                type="button"
                className="tsReplayBtn"
                aria-label="Replay Maya"
                onClick={() =>
                  speak(latestMaya.en, { gender: serverPersona.gender, rate })
                }
              >
                🔊
              </button>
            </div>
          </div>
          <p className="tsMayaEn">{latestMaya.en}</p>
          {showVi && latestMaya.vi && (
            <small className="tsMayaVi">{latestMaya.vi}</small>
          )}
          {showHistory && (
            <div className="tsHistoryList">
              {messages.slice(0, -1).map((m) => (
                <div key={m.id} className={`tsHistItem ${m.who}`}>
                  <strong>{m.who === "maya" ? "Maya" : "Bạn"}:</strong> {m.en}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Clean 3-Tab Segmented Navigation */}
      <div className="tsTabs" role="tablist" aria-label="Menu sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "drinks"}
          onClick={() => setTab("drinks")}
        >
          ☕ Đồ uống{selectedDrink ? " ✓" : ""}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "food"}
          onClick={() => setTab("food")}
        >
          🥐 Bánh & Thêm{selectedFood ? " ✓" : ""}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "scenarios"}
          onClick={() => setTab("scenarios")}
        >
          💬 Mẫu câu
        </button>
      </div>

      {/* Single Clean Scrollable Body */}
      <div className="tsBody">
        {tab === "drinks" && (
          <>
            <div className="tsCardGrid">
              {TABLE_DRINKS.map((d) => {
                const active = builder.drinkId === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    className={active ? "tsItemCard active" : "tsItemCard"}
                    onClick={() => {
                      setJustOrdered(false);
                      setBuilder((prev) => ({
                        ...prev,
                        drinkId: active ? null : d.id,
                        temp: d.defaultIced ? "iced" : "hot",
                      }));
                    }}
                  >
                    <div className="tsItemHead">
                      <span
                        className="tsSwatch"
                        style={{ backgroundColor: d.color }}
                      />
                      <span className="tsItemName">{d.name}</span>
                      <em className="tsItemPrice">${d.price.toFixed(2)}</em>
                    </div>
                    {showVi && <small className="tsItemVi">{d.vi}</small>}
                  </button>
                );
              })}
            </div>

            {/* Tidy 2-row customization bar */}
            <div className="tsModBox">
              <div className="tsModGroup">
                <div className="tsSegment">
                  {(["small", "medium", "large"] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      className={builder.size === sz ? "active" : ""}
                      onClick={() => setBuilder((p) => ({ ...p, size: sz }))}
                    >
                      {sz === "small" ? "S" : sz === "medium" ? "M" : "L"}
                    </button>
                  ))}
                </div>
                <div className="tsSegment">
                  {(["iced", "hot"] as const).map((tm) => (
                    <button
                      key={tm}
                      type="button"
                      className={builder.temp === tm ? "active" : ""}
                      onClick={() => setBuilder((p) => ({ ...p, temp: tm }))}
                    >
                      {tm === "iced" ? "🧊 Đá" : "🔥 Nóng"}
                    </button>
                  ))}
                </div>
                <div className="tsSegment">
                  {(["regular", "oat milk", "almond milk"] as const).map(
                    (mk) => (
                      <button
                        key={mk}
                        type="button"
                        className={builder.milk === mk ? "active" : ""}
                        onClick={() => setBuilder((p) => ({ ...p, milk: mk }))}
                      >
                        {mk === "regular"
                          ? "Thường"
                          : mk === "oat milk"
                            ? "Oat"
                            : "Almond"}
                      </button>
                    ),
                  )}
                </div>
              </div>
              <div className="tsExtraRow">
                {DRINK_EXTRAS.map((ex) => {
                  const active = builder.extras.includes(ex.id);
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      className={active ? "tsExtraPill active" : "tsExtraPill"}
                      onClick={() => toggleExtra(ex.id)}
                    >
                      {active ? "✓ " : "+ "}
                      {ex.label}
                      {showVi ? ` · ${ex.vi}` : ""}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {tab === "food" && (
          <>
            <div className="tsCardGrid">
              {TABLE_FOODS.map((f) => {
                const active = builder.foodId === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    className={active ? "tsItemCard active" : "tsItemCard"}
                    onClick={() => {
                      setJustOrdered(false);
                      setBuilder((prev) => ({
                        ...prev,
                        foodId: active ? null : f.id,
                      }));
                    }}
                  >
                    <div className="tsItemHead">
                      <span className="tsEmoji">{f.emoji}</span>
                      <span className="tsItemName">{f.name}</span>
                      <em className="tsItemPrice">${f.price.toFixed(2)}</em>
                    </div>
                    {showVi && <small className="tsItemVi">{f.vi}</small>}
                  </button>
                );
              })}
            </div>

            <div className="tsQuickSection">
              <small>
                ⚡ Yêu cầu nhanh tại bàn (bấm là nói ngay với Maya):
              </small>
              <div className="tsQuickGrid">
                {TABLE_QUICK_REQUESTS.map((req) => (
                  <button
                    key={req.id}
                    type="button"
                    className="tsQuickBtn"
                    onClick={() => submitToMaya(req.sentence)}
                  >
                    <span>
                      {req.icon} {req.label}
                    </span>
                    {showVi && <small>{req.vi}</small>}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === "scenarios" && (
          <div className="tsScenarioList">
            {TABLE_QUICK_SCENARIOS.map((sc) => (
              <div key={sc.id} className="tsScenarioCard">
                <div className="tsScenarioTop">
                  <span className="tsLevelTag">{sc.level}</span>
                  <strong>{sc.titleVi}</strong>
                  <button
                    type="button"
                    className="tsReplayBtn"
                    onClick={() =>
                      speak(sc.sampleEn, { gender: serverPersona.gender, rate })
                    }
                  >
                    🔊
                  </button>
                </div>
                <p className="tsScenarioQuote">“{sc.sampleEn}”</p>
                {showVi && (
                  <small className="tsScenarioVi">{sc.sampleVi}</small>
                )}
                <div className="tsScenarioFoot">
                  <small>💡 {sc.tipVi}</small>
                  <button
                    type="button"
                    className="tsUseBtn"
                    onClick={() => submitToMaya(sc.sampleEn)}
                  >
                    Nói ngay →
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pinned Always-Visible Order Ticket & English Speak Bar */}
      {justOrdered ? (
        <div className="tsOrderedCard">
          <div>
            <strong>✨ Đã gửi đơn cho Maya!</strong>
            <small>
              {serverPhase === "DELIVERING_TO_TABLE"
                ? "Maya đang bưng khay gỗ ra bàn bạn…"
                : "Leo đang pha đồ & chuẩn bị bánh ở quầy…"}
            </small>
          </div>
          <div className="tsOrderedBtns">
            <button
              type="button"
              className="tsPrimaryBtn"
              onClick={() => {
                stopSpeaking();
                usePortal.setState({ talking: false });
              }}
            >
              👀 Xem Maya bưng đồ ra bàn
            </button>
            <button
              type="button"
              className="tsSecondaryBtn"
              onClick={() => setJustOrdered(false)}
            >
              + Gọi thêm
            </button>
          </div>
        </div>
      ) : (
        <div className="tsTicket">
          <div className="tsTicketTop">
            <div className="tsTicketTags">
              {selectedDrink && (
                <button
                  type="button"
                  className="tsTag"
                  onClick={() => setBuilder((p) => ({ ...p, drinkId: null }))}
                  title="Bỏ chọn đồ uống"
                >
                  ☕ {selectedDrink.name} ×
                </button>
              )}
              {selectedFood && (
                <button
                  type="button"
                  className="tsTag"
                  onClick={() => setBuilder((p) => ({ ...p, foodId: null }))}
                  title="Bỏ chọn bánh"
                >
                  {selectedFood.emoji} {selectedFood.name} ×
                </button>
              )}
              {!hasSelection && (
                <span className="tsTag muted">Chưa chọn món nào</span>
              )}
            </div>
            <button
              type="button"
              className="tsListenBtn"
              onClick={() =>
                speak(built.en, { gender: serverPersona.gender, rate })
              }
            >
              🔊 Nghe mẫu
            </button>
          </div>

          <p className="tsSentence">“{built.en}”</p>
          {showVi && <small className="tsSentenceVi">{built.vi}</small>}

          <div className="tsCtaRow">
            <button
              type="button"
              className={
                micStatus === "Listening…" ? "tsMicBtn listening" : "tsMicBtn"
              }
              onClick={() => listen(submitToMaya, setMicStatus)}
            >
              🎙 {micStatus === "Listening…" ? "Đang nghe…" : "Đọc tiếng Anh"}
            </button>
            <button
              type="button"
              className="tsPrimaryBtn"
              onClick={() => submitToMaya(built.en)}
            >
              {hasSelection
                ? `🍽️ Gọi món này · ${built.total}`
                : "💬 Hỏi Maya gợi ý"}
            </button>
          </div>
        </div>
      )}

      {/* Slim Free-Type Fallback Bar */}
      <form
        className="tsInputBar"
        onSubmit={(e) => {
          e.preventDefault();
          submitToMaya(text);
        }}
      >
        <input
          aria-label="Reply to Maya"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={240}
          placeholder="Hoặc tự gõ tiếng Anh (vd: iced latte, wifi, check)…"
        />
        <button type="submit">Gửi</button>
      </form>

      {micStatus && micStatus !== "Listening…" && (
        <p className="cafeStatus" aria-live="polite">
          {micStatus}
        </p>
      )}
    </section>
  );
}
