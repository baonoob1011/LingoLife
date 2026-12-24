import { useEffect, useMemo, useRef, useState } from "react";
import { usePortal } from "../../engine/Portals";
import { playerRoomPos } from "../../engine/cafeObjects";
import { useDeliveryStore, useInventoryStore } from "../../engine/carriedState";
import {
  computeGasQuote,
  GAS_ITEM_LABELS,
  isExchangeCylinder,
  isLargeCylinder,
  playMotorbikeRev,
  useGasSim,
  type GasFulfillment,
  type GasOrderItemId,
} from "../../engine/gas/state";
import { listen, speak, stopSpeaking } from "../taxi";
import {
  GAS_AMBIENT_DIALOGUES,
  GAS_PRONUNCIATION_TRAPS,
  GAS_QUESTS,
  GAS_SCENARIOS,
  GAS_VOCAB,
} from "./data";
import "./gas.css";

function fmtUsd(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

const PRODUCT_CARDS: {
  id: GasOrderItemId;
  icon: string;
  shortName: string;
  tag: string;
  price: string;
}[] = [
  {
    id: "gas-12kg-exchange",
    icon: "🔵",
    shortName: "Bình 12kg · Đổi vỏ",
    tag: "Gia đình · Giao xe máy",
    price: "$18",
  },
  {
    id: "gas-12kg-new",
    icon: "🆕",
    shortName: "Bình 12kg · Mới",
    tag: "Gồm $27 cọc vỏ hoàn lại",
    price: "$45",
  },
  {
    id: "gas-45kg-exchange",
    icon: "🏭",
    shortName: "Bình 45kg · Quán ăn",
    tag: "Đẩy xe tay · Giao xe máy",
    price: "$62",
  },
  {
    id: "gas-mini",
    icon: "🧴",
    shortName: "Bình Gas Mini",
    tag: "Bếp mini · Cầm mang về",
    price: "$3.50",
  },
  {
    id: "gas-regulator",
    icon: "⚙️",
    shortName: "Van điều áp",
    tag: "An toàn · Cầm mang về",
    price: "$12",
  },
  {
    id: "gas-hose",
    icon: "🟠",
    shortName: "Dây gas chịu lực",
    tag: "Chống rò rỉ · Cầm về",
    price: "$8",
  },
];

/** Auto greeting from Alex Miller when entering Station Gas Bá Dơ. */
export function GasGreetingBanner({ time }: { time: string }) {
  const talking = usePortal((s) => s.talking);
  const [visible, setVisible] = useState(false);
  const [showVi, setShowVi] = useState(true);

  const greeting = useMemo(() => {
    const salutation =
      time === "Evening" || time === "Night"
        ? "Good evening"
        : time === "Afternoon"
          ? "Good afternoon"
          : "Good morning";
    return {
      en: `${salutation}! Welcome to Station Gas Bá Dơ. Need a cylinder exchange or home delivery?`,
      vi: "Chào bạn! Chào mừng tới Station Gas Bá Dơ. Bạn cần đổi bình gas hay đặt giao tận nhà ạ?",
    };
  }, [time]);

  useEffect(() => {
    let hideTimer = 0;
    const speakTimer = window.setTimeout(() => {
      if (usePortal.getState().talking) return;
      setVisible(true);
      usePortal.setState({ greeting: true });
      speak(greeting.en, { gender: "male", rate: 0.96 });
      hideTimer = window.setTimeout(() => {
        setVisible(false);
        usePortal.setState({ greeting: false });
      }, 6500);
    }, 260);
    return () => {
      window.clearTimeout(speakTimer);
      window.clearTimeout(hideTimer);
      usePortal.setState({ greeting: false });
      stopSpeaking();
    };
  }, [greeting]);

  useEffect(() => {
    if (talking) setVisible(false);
  }, [talking]);

  if (!visible || talking) return null;

  return (
    <div className="gasCaptionBar" role="status" aria-live="polite">
      <div className="gasCaptionHead">
        <strong>Alex Miller · Station Gas Bá Dơ</strong>
        <div className="gasHeadBtns">
          <button
            type="button"
            onClick={() => speak(greeting.en, { gender: "male", rate: 0.96 })}
          >
            Replay
          </button>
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
              setVisible(false);
              usePortal.setState({ greeting: false });
              stopSpeaking();
            }}
          >
            ×
          </button>
        </div>
      </div>
      <p>{greeting.en}</p>
      {showVi && <p className="gasCaptionVi">{greeting.vi}</p>}
    </div>
  );
}

/** Live Bá Dơ loading subtitles + 5 cached spatial ambient listening dialogues (FR-CGS-06 & FR-CGS-08). */
export function GasAmbientListener({ enabled }: { enabled: boolean }) {
  const caption = useGasSim((s) => s.caption);
  const talking = usePortal((s) => s.talking);
  const greeting = usePortal((s) => s.greeting);
  const inspectingId = usePortal((s) => s.inspectingId);
  const [showVi, setShowVi] = useState(true);
  const [ambientIdx, setAmbientIdx] = useState(0);
  const [showAmbient, setShowAmbient] = useState(false);

  useEffect(() => {
    if (!caption) return;
    if (!usePortal.getState().talking) {
      speak(caption.en, { gender: "male", rate: 0.98 });
    }
    const t = window.setTimeout(() => {
      if (useGasSim.getState().caption?.id === caption.id) {
        useGasSim.setState({ caption: null });
      }
    }, 6500);
    return () => window.clearTimeout(t);
  }, [caption]);

  useEffect(() => {
    if (!enabled) {
      setShowAmbient(false);
      return;
    }
    const timer = window.setInterval(() => {
      if (
        usePortal.getState().talking ||
        usePortal.getState().greeting ||
        usePortal.getState().inspectingId ||
        useGasSim.getState().caption
      ) {
        return;
      }
      let nearestIdx = 0;
      let nearestDist = Infinity;
      GAS_AMBIENT_DIALOGUES.forEach((d, idx) => {
        const dist = Math.hypot(
          playerRoomPos.x - d.pos[0],
          playerRoomPos.z - d.pos[1],
        );
        if (dist < nearestDist) {
          nearestDist = dist;
          nearestIdx = idx;
        }
      });
      setAmbientIdx((prev) =>
        prev === nearestIdx
          ? (prev + 1) % GAS_AMBIENT_DIALOGUES.length
          : nearestIdx,
      );
      setShowAmbient(true);
    }, 16000);
    return () => window.clearInterval(timer);
  }, [enabled]);

  if (talking || greeting || inspectingId) return null;

  if (caption) {
    return (
      <div className="gasCaptionBar" role="status" aria-live="polite">
        <div className="gasCaptionHead">
          <strong>🎙️ {caption.speaker}</strong>
          <div className="gasHeadBtns">
            <button
              type="button"
              onClick={() => speak(caption.en, { gender: "male", rate: 0.96 })}
            >
              Replay
            </button>
            <button
              type="button"
              aria-pressed={showVi}
              onClick={() => setShowVi((v) => !v)}
            >
              VI
            </button>
            <button
              type="button"
              onClick={() => useGasSim.setState({ caption: null })}
            >
              ×
            </button>
          </div>
        </div>
        <p>{caption.en}</p>
        {showVi && <p className="gasCaptionVi">{caption.vi}</p>}
      </div>
    );
  }

  if (!enabled || !showAmbient) return null;
  const amb = GAS_AMBIENT_DIALOGUES[ambientIdx];
  const spatialDist = Math.hypot(
    playerRoomPos.x - amb.pos[0],
    playerRoomPos.z - amb.pos[1],
  );
  const spatialVol = Math.max(0.28, Math.min(1, 1.1 - spatialDist / 10));

  return (
    <div className="gasCaptionBar" role="status" aria-live="polite">
      <div className="gasCaptionHead">
        <strong>
          🎧 Overhear · {amb.zone} ({amb.level})
        </strong>
        <div className="gasHeadBtns">
          <button
            type="button"
            onClick={() =>
              speak(`${amb.enA} ${amb.enB}`, {
                gender: amb.genderA,
                rate: 0.95,
                volume: spatialVol,
              })
            }
          >
            🔊 Listen
          </button>
          <button
            type="button"
            aria-pressed={showVi}
            onClick={() => setShowVi((v) => !v)}
          >
            VI
          </button>
          <button type="button" onClick={() => setShowAmbient(false)}>
            ×
          </button>
        </div>
      </div>
      <p>
        <strong>{amb.speakerA}:</strong> {amb.enA}
      </p>
      {showVi && <p className="gasCaptionVi">{amb.viA}</p>}
      <p>
        <strong>{amb.speakerB}:</strong> {amb.enB}
      </p>
      {showVi && <p className="gasCaptionVi">{amb.viB}</p>}
      <small style={{ color: "#ffe285" }}>Key: {amb.keyExpr}</small>
    </div>
  );
}

/** Object Vocabulary Card for inspecting all 18 Gas Shop objects (FR-CGS-02). */
export function GasObjectVocabCard({ objectId }: { objectId: string }) {
  const entry = GAS_VOCAB[objectId];
  const stage = useGasSim((s) => s.vocabStages[objectId]);
  const saved = useGasSim((s) => s.savedWords.includes(entry?.word ?? ""));
  const markVocab = useGasSim((s) => s.markVocab);
  const toggleSavedWord = useGasSim((s) => s.toggleSavedWord);

  useEffect(() => {
    if (!entry) return;
    markVocab(entry.id, "Encountered");
    speak(entry.word, { gender: "male", rate: 0.92 });
  }, [entry, markVocab]);

  if (!entry) return null;

  return (
    <section
      className="gasVocabModal"
      role="dialog"
      aria-label={`Vocabulary: ${entry.word}`}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 8,
        }}
      >
        <div>
          <h3 className="gasVocabWord">
            {entry.word}
            <span className="gasStagePill">{stage ?? "Encountered"}</span>
          </h3>
          <p className="gasVocabMeta">
            {entry.ipa} · <em>{entry.pos}</em>
          </p>
        </div>
        <button
          type="button"
          className="gasClose"
          onClick={() => usePortal.setState({ inspectingId: null })}
        >
          Esc
        </button>
      </div>

      <p style={{ margin: "4px 0 10px", fontSize: 15, fontWeight: 700 }}>
        Nghĩa: {entry.meaningVi}
      </p>
      <div className="gasCard" style={{ marginBottom: 10 }}>
        <p style={{ margin: "0 0 4px", fontSize: 13 }}>“{entry.exampleEn}”</p>
        <p style={{ margin: 0, fontSize: 12, color: "#b7cae0" }}>
          {entry.exampleVi}
        </p>
      </div>
      <p style={{ margin: "0 0 6px", fontSize: 12.5, color: "#ffe285" }}>
        Cụm hay dùng: <strong>{entry.expression}</strong>
      </p>
      <p style={{ margin: "0 0 12px", fontSize: 12, color: "#b7cae0" }}>
        Liên quan: {entry.related.join(" · ")}
      </p>

      <div className="gasBtnRow">
        <button
          type="button"
          className="gasPrimaryBtn"
          style={{ flex: 1 }}
          onClick={() => {
            markVocab(entry.id, "Recognized");
            speak(`${entry.word}. ${entry.exampleEn}`, {
              gender: "male",
              rate: 0.92,
            });
          }}
        >
          🔊 Nghe phát âm & Đánh dấu đã hiểu
        </button>
        <button
          type="button"
          className="gasSecondaryBtn"
          onClick={() => {
            markVocab(entry.id, "Recognized");
            toggleSavedWord(entry.word);
          }}
        >
          {saved ? "★ Đã lưu" : "☆ Lưu sổ từ"}
        </button>
      </div>
    </section>
  );
}

/** Professional 3-Tab Counter Panel: 🛒 Đặt Gas · 💬 Luyện nói (9) · 📖 Hướng dẫn & Từ */
export function GasPanel() {
  const [tab, setTab] = useState<"order" | "practice" | "guide">("order");
  const [guideSub, setGuideSub] = useState<"steps" | "vocab">("steps");
  const [cefr, setCefr] = useState<"A1" | "A2" | "B1" | "B2">("A1");
  const [showVi, setShowVi] = useState(true);

  // Order builder state
  const [itemId, setItemId] = useState<GasOrderItemId>("gas-12kg-exchange");
  const [quantity, setQuantity] = useState(1);
  const [fulfillment, setFulfillment] =
    useState<GasFulfillment>("delivery-standard");
  const [address, setAddress] = useState("Maple House");
  const [hasEmptyTank, setHasEmptyTank] = useState(true);
  const [checkSealAndWeight, setCheckSealAndWeight] = useState(true);
  const [addRegulator, setAddRegulator] = useState(false);
  const [addHose, setAddHose] = useState(false);
  const [orderError, setOrderError] = useState("");
  const autoCloseRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (autoCloseRef.current !== null) {
        window.clearTimeout(autoCloseRef.current);
      }
    },
    [],
  );

  function scheduleCloseForWatch(delayMs: number) {
    if (autoCloseRef.current !== null) {
      window.clearTimeout(autoCloseRef.current);
    }
    autoCloseRef.current = window.setTimeout(() => {
      autoCloseRef.current = null;
      usePortal.setState({ talking: false });
    }, delayMs);
  }

  // Guided scenario chat state
  const [scenarioId, setScenarioId] = useState(GAS_SCENARIOS[0].id);
  const [userText, setUserText] = useState("");
  const [micStatus, setMicStatus] = useState("");
  const [npcReply, setNpcReply] = useState<{
    en: string;
    vi: string;
    upgrade?: string;
    passed?: boolean;
  } | null>(null);

  const submitOrder = useGasSim((s) => s.submitOrder);
  const latestReceipt = useGasSim((s) => s.latestReceipt);
  const walletCents = useGasSim((s) => s.walletCents);
  const vocabStages = useGasSim((s) => s.vocabStages);
  const savedWords = useGasSim((s) => s.savedWords);
  const completedScenarios = useGasSim((s) => s.completedScenarios);
  const completedQuests = useGasSim((s) => s.completedQuests);
  const recordSpokenLine = useGasSim((s) => s.recordSpokenLine);
  const completeScenario = useGasSim((s) => s.completeScenario);

  const scenario =
    GAS_SCENARIOS.find((s) => s.id === scenarioId) ?? GAS_SCENARIOS[0];
  const filteredScenarios = GAS_SCENARIOS.filter((s) => s.level === cefr);

  const quote = useMemo(
    () =>
      computeGasQuote({
        itemId,
        quantity,
        fulfillment,
        deliveryAddress: address,
        checkSealAndWeight,
        hasEmptyTank,
        includeRegulator: addRegulator,
        includeHose: addHose,
      }),
    [
      itemId,
      quantity,
      fulfillment,
      address,
      checkSealAndWeight,
      hasEmptyTank,
      addRegulator,
      addHose,
    ],
  );

  const naturalOrderSentence = useMemo(() => {
    const qtyWord = quantity === 1 ? "one" : String(quantity);
    const extras: string[] = [];
    if (addRegulator && itemId !== "gas-regulator")
      extras.push("a safety regulator");
    if (addHose && itemId !== "gas-hose") extras.push("a reinforced gas hose");
    const extraPart = extras.length ? ` plus ${extras.join(" and ")}` : "";
    if (fulfillment === "pickup") {
      return `Hi! Could I get ${qtyWord} ${GAS_ITEM_LABELS[itemId].toLowerCase()}${extraPart}, please?`;
    }
    const speedWord =
      fulfillment === "delivery-express"
        ? "express delivery"
        : "standard delivery";
    return `Hi! Could I order ${qtyWord} ${GAS_ITEM_LABELS[itemId].toLowerCase()}${extraPart} with ${speedWord} to ${address || "my address"}, please?`;
  }, [itemId, quantity, fulfillment, address, addRegulator, addHose]);

  function handleConfirmOrder(spokenOverride?: string) {
    setOrderError("");
    const result = submitOrder({
      itemId,
      quantity,
      fulfillment,
      deliveryAddress: address,
      checkSealAndWeight,
      hasEmptyTank,
      includeRegulator: addRegulator,
      includeHose: addHose,
    });
    if (!result.ok) {
      setOrderError(result.error);
      speak(result.error, { gender: "male", rate: 0.96 });
      return;
    }
    recordSpokenLine(spokenOverride ?? naturalOrderSentence, [
      itemId === "gas-mini"
        ? "portable-gas-canister"
        : itemId === "gas-45kg-exchange"
          ? "gas-cylinder-45kg"
          : "gas-cylinder-12kg",
      ...(quote.requiresMotorbike
        ? ["delivery-motorbike", "rear-cargo-rack"]
        : []),
    ]);
    if (quote.requiresMotorbike) {
      const cap = useGasSim.getState().caption;
      if (cap) speak(cap.en, { gender: "male", rate: 0.98 });
      scheduleCloseForWatch(1300);
    }
  }

  function handleScenarioSubmit(raw: string) {
    const clean = raw.trim();
    if (!clean) return;
    setUserText("");
    const matched = scenario.matchPattern.test(clean);
    recordSpokenLine(clean, matched ? scenario.practicedVocab : []);
    if (matched) {
      completeScenario(scenario.id, scenario.xp);
      setNpcReply({
        en: scenario.replyOkEn,
        vi: scenario.replyOkVi,
        upgrade: scenario.naturalUpgrade,
        passed: true,
      });
      const triggersBike = Boolean(
        scenario.autoOrder &&
        isLargeCylinder(scenario.autoOrder.itemId) &&
        scenario.autoOrder.fulfillment !== "pickup",
      );
      if (scenario.autoOrder) {
        submitOrder({
          ...scenario.autoOrder,
          hasEmptyTank: true,
          checkSealAndWeight: true,
        });
      }
      speak(scenario.replyOkEn, {
        gender: "male",
        rate: cefr === "A1" ? 0.86 : cefr === "A2" ? 0.94 : 1.0,
      });
      if (triggersBike) {
        scheduleCloseForWatch(1800);
      }
    } else {
      setNpcReply({
        en: scenario.replyHintEn,
        vi: scenario.replyHintVi,
        passed: false,
      });
      speak(scenario.replyHintEn, { gender: "male", rate: 0.92 });
    }
  }

  const breakdownParts: string[] = [
    `Gas ${fmtUsd(quote.gasSubtotalCents)}`,
    ...(quote.depositCents > 0 ? [`Cọc vỏ ${fmtUsd(quote.depositCents)}`] : []),
    ...(quote.accessoriesCents > 0
      ? [`Phụ kiện ${fmtUsd(quote.accessoriesCents)}`]
      : []),
    quote.freeStandardDelivery
      ? "Ship FREE"
      : quote.deliveryFeeCents > 0
        ? `Ship ${fmtUsd(quote.deliveryFeeCents)}`
        : "Tại quầy",
  ];

  return (
    <aside
      className="gasPanel"
      role="dialog"
      aria-label="Station Gas Bá Dơ Counter"
    >
      {/* Header */}
      <div className="gasHead">
        <div className="gasHeadTitle">
          <span className="gasBadgeIcon">🔥</span>
          <div>
            <strong>Station Gas Bá Dơ</strong>
            <small>
              <span>Alex</span>
              <span>·</span>
              <span className="gasWalletTag">Ví {fmtUsd(walletCents)}</span>
              <span>·</span>
              <span>
                {completedScenarios.length}/{GAS_SCENARIOS.length} bài
              </span>
            </small>
          </div>
        </div>
        <div className="gasHeadBtns">
          <button
            type="button"
            aria-pressed={showVi}
            onClick={() => setShowVi((v) => !v)}
          >
            VI
          </button>
          <button
            type="button"
            className="gasClose"
            onClick={() => {
              stopSpeaking();
              usePortal.setState({ talking: false });
            }}
          >
            Esc
          </button>
        </div>
      </div>

      {/* Primary 3-Tab Switcher */}
      <div className="gasTabs">
        <button
          type="button"
          className={tab === "order" ? "active" : ""}
          onClick={() => setTab("order")}
        >
          🛒 Đặt Gas
        </button>
        <button
          type="button"
          className={tab === "practice" ? "active" : ""}
          onClick={() => setTab("practice")}
        >
          💬 Luyện nói ({completedScenarios.length}/9)
        </button>
        <button
          type="button"
          className={tab === "guide" ? "active" : ""}
          onClick={() => setTab("guide")}
        >
          📖 Sổ từ ({Object.keys(vocabStages).length}/18)
        </button>
      </div>

      {/* TAB 1: CLEAN POS ORDER BUILDER */}
      {tab === "order" && (
        <>
          <div className="gasBody">
            <div>
              <p className="gasSectionLabel">1. Chọn sản phẩm</p>
              <div className="gasProductGrid">
                {PRODUCT_CARDS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`gasProductCard ${itemId === p.id ? "selected" : ""}`}
                    onClick={() => {
                      setItemId(p.id);
                      if (!isLargeCylinder(p.id)) {
                        setFulfillment("pickup");
                      } else if (fulfillment === "pickup") {
                        setFulfillment("delivery-standard");
                      }
                    }}
                  >
                    <div className="gasProductTop">
                      <span className="gasProductName">
                        {p.icon} {p.shortName}
                      </span>
                      <span className="gasProductPrice">{p.price}</span>
                    </div>
                    <span className="gasProductTag">{p.tag}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="gasSectionLabel">2. Số lượng & Hình thức giao</p>
              <div className="gasControlRow">
                <div className="gasStepper" aria-label="Số lượng">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  >
                    −
                  </button>
                  <span>{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(5, q + 1))}
                  >
                    +
                  </button>
                </div>

                <div className="gasSegmented">
                  {(
                    [
                      ["pickup", "Tại quầy"],
                      ["delivery-standard", "Thường $2"],
                      ["delivery-express", "Gấp $5"],
                    ] as const
                  ).map(([f, lbl]) => {
                    const disabled = !isLargeCylinder(itemId) && f !== "pickup";
                    return (
                      <button
                        key={f}
                        type="button"
                        disabled={disabled}
                        className={fulfillment === f ? "selected" : ""}
                        onClick={() => !disabled && setFulfillment(f)}
                      >
                        {lbl}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {fulfillment !== "pickup" && (
              <div className="gasAddressBar">
                <p className="gasSectionLabel">3. Địa chỉ Bá Dơ giao tới</p>
                <div className="gasChips">
                  {["Maple House", "Sunny Diner", "Maple Hearth Bakery"].map(
                    (addr) => (
                      <button
                        key={addr}
                        type="button"
                        className={`gasChip ${address === addr ? "selected" : ""}`}
                        onClick={() => setAddress(addr)}
                      >
                        📍 {addr}
                      </button>
                    ),
                  )}
                </div>
                <div className="gasInputRow">
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Nhập địa chỉ nhận gas..."
                  />
                </div>
              </div>
            )}

            <div>
              <p className="gasSectionLabel">Tùy chọn an toàn & Phụ kiện</p>
              <div className="gasToggleGrid">
                {isExchangeCylinder(itemId) && (
                  <button
                    type="button"
                    className={`gasToggleBtn ${hasEmptyTank ? "selected" : ""}`}
                    onClick={() => setHasEmptyTank((v) => !v)}
                  >
                    <span>{hasEmptyTank ? "☑" : "☐"}</span>
                    <span>Có vỏ rỗng đổi</span>
                  </button>
                )}
                <button
                  type="button"
                  className={`gasToggleBtn ${checkSealAndWeight ? "selected" : ""}`}
                  onClick={() => setCheckSealAndWeight((v) => !v)}
                >
                  <span>{checkSealAndWeight ? "☑" : "☐"}</span>
                  <span>Cân & kiểm tra tem</span>
                </button>
                <button
                  type="button"
                  className={`gasToggleBtn ${addRegulator ? "selected" : ""}`}
                  onClick={() => setAddRegulator((v) => !v)}
                >
                  <span>{addRegulator ? "☑" : "+"}</span>
                  <span>Van điều áp ($12)</span>
                </button>
                <button
                  type="button"
                  className={`gasToggleBtn ${addHose ? "selected" : ""}`}
                  onClick={() => setAddHose((v) => !v)}
                >
                  <span>{addHose ? "☑" : "+"}</span>
                  <span>Dây gas ($8)</span>
                </button>
              </div>
            </div>

            {latestReceipt && (
              <div className="gasReceipt">
                <div>
                  <strong>
                    ✓ #{latestReceipt.orderId} · {latestReceipt.quantity}x{" "}
                    {latestReceipt.itemLabel}
                  </strong>
                  <div>
                    {latestReceipt.fulfillmentLabel} →{" "}
                    {latestReceipt.deliveryAddress}
                  </div>
                </div>
                <strong>{fmtUsd(latestReceipt.quote.totalCents)}</strong>
              </div>
            )}
          </div>

          {/* Sticky Always-Visible Checkout Footer */}
          <div className="gasFooter">
            <div className="gasQuoteSummary">
              <span className="gasQuoteBreakdown">
                {breakdownParts.join(" · ")}
              </span>
              <span className="gasQuoteTotalBig">
                {fmtUsd(quote.totalCents)}
              </span>
            </div>

            <div className="gasSpeakStrip">
              <p>“{naturalOrderSentence}”</p>
              <button
                type="button"
                onClick={() =>
                  speak(naturalOrderSentence, { gender: "female", rate: 0.95 })
                }
              >
                🔊
              </button>
            </div>

            {orderError && <div className="gasError">{orderError}</div>}

            <button
              type="button"
              className="gasPrimaryBtn"
              onClick={() => handleConfirmOrder()}
            >
              {quote.requiresMotorbike
                ? "🛵 Chốt đơn & Xem Bá Dơ chất lên xe"
                : isLargeCylinder(itemId)
                  ? "📦 Chốt đơn nhận tại khu kho"
                  : "🧴 Mua & Cầm tay mang ra phố"}
            </button>
          </div>
        </>
      )}

      {/* TAB 2: DEDICATED ENGLISH SPEAKING & 9 SCENARIOS */}
      {tab === "practice" && (
        <>
          <div className="gasBody">
            <div>
              <p className="gasSectionLabel">Trình độ CEFR</p>
              <div
                className="gasSegmented"
                style={{ gridTemplateColumns: "repeat(4, 1fr)" }}
              >
                {(["A1", "A2", "B1", "B2"] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    className={cefr === lvl ? "selected" : ""}
                    onClick={() => {
                      setCefr(lvl);
                      const first = GAS_SCENARIOS.find((s) => s.level === lvl);
                      if (first) {
                        setScenarioId(first.id);
                        setNpcReply(null);
                      }
                    }}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div className="gasChips">
              {filteredScenarios.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  className={`gasChip ${scenarioId === sc.id ? "selected" : ""}`}
                  onClick={() => {
                    setScenarioId(sc.id);
                    setNpcReply(null);
                    speak(sc.npcOpeningEn, { gender: "male", rate: 0.94 });
                  }}
                >
                  {completedScenarios.includes(sc.id) ? "✅ " : ""}
                  {sc.title}
                </button>
              ))}
            </div>

            <div className="gasNpcBubble">
              <div className="gasNpcBubbleHead">
                <strong>Alex Miller · {scenario.level}</strong>
                <button
                  type="button"
                  onClick={() =>
                    speak(scenario.npcOpeningEn, { gender: "male", rate: 0.94 })
                  }
                >
                  🔊 Nghe
                </button>
              </div>
              <p style={{ margin: "0 0 4px", fontSize: 13.5 }}>
                {scenario.npcOpeningEn}
              </p>
              {showVi && (
                <p style={{ margin: 0, fontSize: 12, color: "#adc6e0" }}>
                  {scenario.npcOpeningVi}
                </p>
              )}
              <div
                style={{
                  marginTop: 7,
                  paddingTop: 6,
                  borderTop: "1px solid rgba(255,255,255,0.12)",
                  fontSize: 11.5,
                  color: "#ffe285",
                }}
              >
                🎯 Mục tiêu: {scenario.objectiveVi}
              </div>
            </div>

            <div>
              <p className="gasSectionLabel">
                Gợi ý câu nói tự nhiên (bấm chọn nhanh hoặc đọc theo)
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {scenario.ideaCards.map((idea, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="gasIdeaBtn"
                    onClick={() => handleScenarioSubmit(idea.en)}
                  >
                    💡 “{idea.en}”{showVi && <small>{idea.vi}</small>}
                  </button>
                ))}
              </div>
            </div>

            {npcReply && (
              <div className="gasFeedback">
                <strong>Alex Miller:</strong> {npcReply.en}
                {showVi && (
                  <div style={{ fontSize: 12, color: "#bdecd2", marginTop: 3 }}>
                    {npcReply.vi}
                  </div>
                )}
                {npcReply.upgrade && (
                  <div
                    style={{
                      marginTop: 7,
                      paddingTop: 6,
                      borderTop: "1px solid rgba(255,255,255,0.18)",
                      color: "#ffe285",
                      fontSize: 12,
                    }}
                  >
                    ✨ {npcReply.upgrade}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="gasFooter">
            {micStatus && (
              <small style={{ color: "#ffe285" }}>{micStatus}</small>
            )}
            <div className="gasInputRow">
              <button
                type="button"
                className="gasSecondaryBtn"
                onClick={() =>
                  listen(
                    (spoken) => handleScenarioSubmit(spoken),
                    (msg) => setMicStatus(msg),
                  )
                }
              >
                🎤 Nói
              </button>
              <input
                value={userText}
                onChange={(e) => setUserText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleScenarioSubmit(userText);
                }}
                placeholder="Gõ hoặc nói câu tiếng Anh của bạn..."
              />
              <button
                type="button"
                className="gasPrimaryBtn"
                style={{ width: "auto", padding: "8px 14px" }}
                onClick={() => handleScenarioSubmit(userText)}
              >
                Gửi
              </button>
            </div>
          </div>
        </>
      )}

      {/* TAB 3: GUIDE, PRONUNCIATION, VOCAB & QUESTS */}
      {tab === "guide" && (
        <div className="gasBody">
          <div
            className="gasSegmented"
            style={{ gridTemplateColumns: "repeat(2, 1fr)" }}
          >
            <button
              type="button"
              className={guideSub === "steps" ? "selected" : ""}
              onClick={() => setGuideSub("steps")}
            >
              Quy trình & Phát âm
            </button>
            <button
              type="button"
              className={guideSub === "vocab" ? "selected" : ""}
              onClick={() => setGuideSub("vocab")}
            >
              18 Từ vựng & 3 Quests
            </button>
          </div>

          {guideSub === "steps" ? (
            <>
              <div className="gasCard">
                <h4>Quy trình mua & giao bình gas bằng tiếng Anh</h4>
                <ol className="gasSteps">
                  <li>
                    <strong>Chọn cỡ bình</strong>: <em>12kg exchange</em> ($18)
                    hay <em>new cylinder + deposit</em> ($45, hoàn $27 cọc vỏ).
                  </li>
                  <li>
                    <strong>Chọn giao hàng</strong>: <em>Standard</em> ($2, miễn
                    phí từ 2 bình lớn) hoặc <em>Express 30p</em> ($5).
                  </li>
                  <li>
                    <strong>Kiểm tra an toàn</strong>: <em>safety seal</em> (tem
                    niêm phong) & cân điện tử <em>weight scale</em>.
                  </li>
                  <li>
                    <strong>Bá Dơ giao bằng xe máy</strong>: Xem Bá Dơ cân bình,
                    chằng lên xe máy rồi ra ngoài phố bấm cho xe chạy đi giao!
                  </li>
                </ol>
              </div>

              <div>
                <p className="gasSectionLabel">
                  6 Bẫy phát âm hay sai (chạm để nghe chuẩn)
                </p>
                <div className="gasTrapGrid">
                  {GAS_PRONUNCIATION_TRAPS.map((t) => (
                    <button
                      key={t.word}
                      type="button"
                      className="gasTrapTile"
                      onClick={() =>
                        speak(t.word, { gender: "male", rate: 0.88 })
                      }
                    >
                      <div style={{ fontWeight: 800, color: "#ffe285" }}>
                        🔊 {t.word}
                      </div>
                      <div style={{ fontSize: 11, color: "#9ec0e6" }}>
                        {t.ipa}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: "#c2d4e6",
                          marginTop: 2,
                        }}
                      >
                        {t.tip}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="gasCard">
                <h4>🏆 3 Mini-Quests của Station Gas Bá Dơ</h4>
                {GAS_QUESTS.map((q) => {
                  const done = completedQuests.includes(q.id);
                  return (
                    <div key={q.id} className="gasTrapRow">
                      <div>
                        <strong>
                          {done ? "✅ " : "⬜ "}
                          {q.title}
                        </strong>
                        <div style={{ fontSize: 11.5, color: "#c2d4e6" }}>
                          {q.descVi}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="gasCard">
                <h4>
                  📖 18 Từ vựng Đồ vật ({Object.keys(vocabStages).length}/18)
                </h4>
                {Object.values(GAS_VOCAB).map((v) => {
                  const st = vocabStages[v.id];
                  return (
                    <div key={v.id} className="gasTrapRow">
                      <div>
                        <strong>{v.word}</strong>{" "}
                        <span style={{ color: "#9ec0e6", fontSize: 11 }}>
                          {v.meaningVi}
                        </span>
                        {st && <span className="gasStagePill">{st}</span>}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          speak(v.word, { gender: "male", rate: 0.92 })
                        }
                      >
                        🔊
                      </button>
                    </div>
                  );
                })}
              </div>

              {savedWords.length > 0 && (
                <div className="gasCard">
                  <h4>★ Từ đã lưu ({savedWords.length})</h4>
                  <div className="gasChips">
                    {savedWords.map((w) => (
                      <button
                        key={w}
                        type="button"
                        className="gasChip"
                        onClick={() => speak(w, { gender: "male", rate: 0.92 })}
                      >
                        🔊 {w}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </aside>
  );
}

/** Compact live status HUD inside Station Gas Bá Dơ or outdoors on Main Street. */
export function GasHud({ location }: { location: "gas" | "city" | "other" }) {
  const notice = useGasSim((s) => s.notice);
  const riderPhase = useGasSim((s) => s.riderPhase);
  const talking = usePortal((s) => s.talking);
  const carried = useInventoryStore((s) => s.carried);
  const clearCarried = useInventoryStore((s) => s.clearCarried);
  const delivery = useDeliveryStore((s) => s.active);
  const setDeliveryStatus = useDeliveryStore((s) => s.setDeliveryStatus);
  const clearDelivery = useDeliveryStore((s) => s.clearDelivery);

  if (location === "other") return null;

  if (location === "gas") {
    if (talking) return null;
    if (!notice && riderPhase === "IDLE" && !carried && !delivery) return null;
    return (
      <div className="gasHud" role="status" aria-live="polite">
        <span>
          {notice ||
            (delivery
              ? `🏍️ Bình ${delivery.cylinderSize} ${delivery.status === "LOADED_ON_BIKE" ? "đã buộc trên xe máy" : "đang chất lên xe"} → ${delivery.targetLocation}`
              : carried
                ? `🧴 Đang cầm: ${carried.label}`
                : "")}
        </span>
        <button
          type="button"
          onClick={() => usePortal.setState({ talking: true, greeting: false })}
        >
          📋 Quầy đặt gas · E
        </button>
      </div>
    );
  }

  if (!carried && !delivery) return null;

  return (
    <div className="gasHud" role="status" aria-live="polite">
      {carried && (
        <>
          <span>🧴 Đang cầm ngoài phố: {carried.label}</span>
          <button
            type="button"
            className="subtle"
            onClick={() => clearCarried()}
          >
            Cất vào túi
          </button>
        </>
      )}
      {delivery && (
        <>
          <span>
            {delivery.status === "ON_THE_WAY"
              ? `🏍️ Bá Dơ đang giao bình ${delivery.cylinderSize} → ${delivery.targetLocation}…`
              : `🏍️ Bá Dơ đã buộc bình ${delivery.cylinderSize} lên xe → ${delivery.targetLocation}`}
          </span>
          {delivery.status !== "ON_THE_WAY" ? (
            <button
              type="button"
              onClick={() => {
                playMotorbikeRev();
                setDeliveryStatus("ON_THE_WAY");
                speak(
                  `Ba Do is heading out on the motorbike to deliver your ${delivery.cylinderSize} cylinder to ${delivery.targetLocation}!`,
                  { gender: "male", rate: 0.96 },
                );
              }}
            >
              🚀 Cho Bá Dơ chạy đi giao
            </button>
          ) : (
            <button
              type="button"
              className="subtle"
              onClick={() => {
                clearDelivery();
                useGasSim.getState().syncInteriorWithDelivery();
              }}
            >
              ✓ Đã nhận xong
            </button>
          )}
        </>
      )}
    </div>
  );
}

/** Exit Learning Summary Card (FR-SYS-04) shown after exiting Station Gas Bá Dơ. */
export function GasExitSummary() {
  const show = useGasSim((s) => s.showExitSummary);
  const snap = useGasSim((s) => s.lastExitSnapshot);
  const dismiss = useGasSim((s) => s.dismissExitSummary);
  const delivery = useDeliveryStore((s) => s.active);
  const carried = useInventoryStore((s) => s.carried);

  if (!show || !snap) return null;

  return (
    <section
      className="gasExitModal"
      role="dialog"
      aria-label="Station Gas Bá Dơ Exit Learning Summary"
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 10,
        }}
      >
        <h3 style={{ margin: 0, color: "#ffe285", fontSize: 17 }}>
          🎉 Tổng kết phiên học — Station Gas Bá Dơ
        </h3>
        <button type="button" className="gasClose" onClick={dismiss}>
          Esc
        </button>
      </div>

      <div className="gasQuoteBox" style={{ marginBottom: 10 }}>
        <div className="gasQuoteLine">
          <span>Từ vựng đã tiếp xúc</span>
          <strong>{snap.newWords.length} / 18 từ</strong>
        </div>
        <div className="gasQuoteLine">
          <span>Từ đã thực hành nói/gõ (Practiced)</span>
          <strong>{snap.practicedWords.length} từ</strong>
        </div>
        <div className="gasQuoteLine">
          <span>Kịch bản hoàn thành</span>
          <strong>{snap.completedScenarios.length} / 9</strong>
        </div>
        <div className="gasQuoteLine">
          <span>Đã chi tiêu</span>
          <strong>{fmtUsd(snap.spentCents)}</strong>
        </div>
        <div className="gasQuoteTotal">
          <span>XP nhận được phiên này</span>
          <span>+{snap.xpEarned} XP</span>
        </div>
      </div>

      {(delivery || carried) && (
        <div className="gasFeedback" style={{ marginBottom: 10 }}>
          {delivery && (
            <div>
              🏍️ Nhìn sang phải ngoài vỉa hè: <strong>Bá Dơ</strong> đang đứng
              cạnh xe máy chở bình <strong>{delivery.cylinderSize}</strong> sẵn
              sàng giao tới <strong>{delivery.targetLocation}</strong>!
            </div>
          )}
          {carried && (
            <div>
              🧴 Trên tay bạn vẫn đang cầm <strong>{carried.label}</strong>!
            </div>
          )}
        </div>
      )}

      {snap.sentences.length > 0 && (
        <div className="gasCard" style={{ marginBottom: 10 }}>
          <h4>Câu tiếng Anh bạn vừa sử dụng</h4>
          <ul className="gasSteps" style={{ paddingLeft: 16 }}>
            {snap.sentences.slice(-3).map((s, i) => (
              <li key={i}>“{s}”</li>
            ))}
          </ul>
        </div>
      )}

      <button type="button" className="gasPrimaryBtn" onClick={dismiss}>
        Tiếp tục khám phá thành phố
      </button>
    </section>
  );
}
