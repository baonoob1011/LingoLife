import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Bookmark, Sparkles, Volume2, X } from "lucide-react";
import { usePortal } from "../../engine/Portals";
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
import { speak, stopSpeaking } from "../taxi";
import { GAS_QUESTS, GAS_VOCAB } from "./data";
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

/** Object Vocabulary Card for inspecting all 18 Gas Shop objects (FR-CGS-02) using the unified VocabularyCard layout & emerald-gold theme. */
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
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") usePortal.setState({ inspectingId: null });
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      stopSpeaking();
    };
  }, [entry, markVocab]);

  if (!entry) return null;

  const isPracticed = stage === "Recognized" || stage === "Mastered";

  return (
    <div className="practice vocabulary-overlay">
      <section
        className="desk vocabCard vocabulary-card"
        role="dialog"
        aria-modal="false"
        aria-label={`Vocabulary: ${entry.word}`}
      >
        <header className="vocabulary-card-header">
          <div className="vocabulary-header-left">
            <span className="vocabulary-eyebrow">
              <BookOpen size={12} aria-hidden="true" />
              Object vocabulary
            </span>
            <div className="vocabulary-badges">
              {entry.pos && (
                <span className="posBadge">{entry.pos.toLowerCase()}</span>
              )}
              <span
                className={isPracticed ? "stageBadge practiced" : "stageBadge"}
              >
                {stage ?? "Encountered"}
              </span>
            </div>
          </div>
          <div className="vocabulary-header-actions">
            <button
              type="button"
              className="vocabulary-audio-button compact"
              onClick={() => {
                markVocab(entry.id, "Recognized");
                toggleSavedWord(entry.word);
              }}
            >
              <Bookmark size={13} aria-hidden="true" />
              <span>{saved ? "Saved" : "Save"}</span>
            </button>
            <button
              type="button"
              className="vocabulary-close-button"
              aria-label="Close vocabulary card"
              onClick={() => usePortal.setState({ inspectingId: null })}
            >
              <X size={17} aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="vocabulary-hero">
          <h2 className="vocabWord">{entry.word}</h2>
          <p className="vocabMeaning">{entry.meaningVi}</p>
          {entry.expression && (
            <span className="vocabulary-context">
              <Sparkles size={11} aria-hidden="true" />
              {entry.expression}
            </span>
          )}
        </div>

        <section
          className="vocabulary-pronunciation"
          aria-label="Pronunciation"
        >
          <div className="vocabulary-pronunciation-info">
            <span className="vocabulary-section-label">Pronunciation</span>
            <p className="vocabIpa">{entry.ipa}</p>
          </div>
          <button
            type="button"
            className="vocabulary-audio-button primary"
            onClick={() => {
              markVocab(entry.id, "Recognized");
              speak(entry.word, { gender: "male", rate: 0.92 });
            }}
          >
            <Volume2 size={15} aria-hidden="true" />
            <span>Hear word</span>
          </button>
        </section>

        <div className="vocabulary-examples">
          <section className="vocabBlock vocabulary-example">
            <div className="vocabBlockHead">
              <span className="vocabulary-section-label">In context</span>
              <button
                type="button"
                className="vocabulary-audio-button compact"
                onClick={() => {
                  markVocab(entry.id, "Recognized");
                  speak(entry.exampleEn, { gender: "male", rate: 0.94 });
                }}
              >
                <Volume2 size={14} aria-hidden="true" />
                <span>Listen</span>
              </button>
            </div>
            <p className="vocabExample">“{entry.exampleEn}”</p>
            <small className="vocabVi">{entry.exampleVi}</small>
          </section>
        </div>

        {entry.related.length > 0 && (
          <section className="vocabRelated">
            <span className="vocabulary-section-label">Related words</span>
            <div className="keywordRow">
              {entry.related.map((item) => (
                <span className="relatedChip" key={item}>
                  {item}
                </span>
              ))}
            </div>
          </section>
        )}
      </section>
    </div>
  );
}

/** 2-Tab Counter Panel: 🛒 Đặt Gas · 📖 Sổ từ */
export function GasPanel() {
  const [tab, setTab] = useState<"order" | "guide">("order");
  const [guideSub, setGuideSub] = useState<"steps" | "vocab">("steps");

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

  const submitOrder = useGasSim((s) => s.submitOrder);
  const latestReceipt = useGasSim((s) => s.latestReceipt);
  const walletCents = useGasSim((s) => s.walletCents);
  const vocabStages = useGasSim((s) => s.vocabStages);
  const savedWords = useGasSim((s) => s.savedWords);
  const completedQuests = useGasSim((s) => s.completedQuests);
  const recordSpokenLine = useGasSim((s) => s.recordSpokenLine);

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
            </small>
          </div>
        </div>
        <div className="gasHeadBtns">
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

      {/* Primary 2-Tab Switcher */}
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

      {/* TAB 2: GUIDE, VOCAB & QUESTS */}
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
              Quy trình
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
            <div className="gasCard">
              <h4>Quy trình mua & giao bình gas</h4>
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
