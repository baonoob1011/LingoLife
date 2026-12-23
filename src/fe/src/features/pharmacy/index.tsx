import { Suspense, useEffect, useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import {
  formatUsd,
  pharmacyActors,
  pharmacyCatalog,
  pharmacyScenarios,
  pharmacyZones,
  usePharmacy,
  type LearningScenario,
  type PharmacyProduct,
} from "../../engine/pharmacy/layout";
import { pharmacyPresence } from "../../engine/pharmacy/presence";
import { PharmacyProductPreview } from "../../engine/pharmacy/PharmacyProducts";
import { PHARMACY_BRAND } from "../../engine/pharmacyBrand";
import { speak } from "../taxi";
import "./pharmacy.css";

function closePanel() {
  usePharmacy.setState({ panel: "" });
}

function addToBasket(product: PharmacyProduct) {
  if (product.prescriptionOnly) return;
  usePharmacy.setState((s) => ({
    basket: true,
    items: [...s.items, product.id],
    xpEarned: s.xpEarned + 5,
  }));
}

function answerPharmacyQuestion(q: string): { en: string; vi: string } {
  const lower = q.toLowerCase();
  const matchScenario = pharmacyScenarios.find((s) =>
    lower.includes(s.promptEn.toLowerCase().slice(0, 14)),
  );
  if (matchScenario) {
    return { en: matchScenario.replyEn, vi: matchScenario.replyVi };
  }
  if (/headache|sore throat|fever|cough|pain|sick|symptom/.test(lower)) {
    return {
      en: "I'm sorry you aren't feeling well. Because this is an English learning simulation, I cannot diagnose conditions or prescribe dosage. Please see a doctor in real life—here you can practice symptom vocabulary and inspect First Aid or Electrolyte items!",
      vi: "Rất tiếc vì bạn không khỏe. Vì đây là mô phỏng học tiếng Anh, tôi không thể chẩn đoán hay kê liều dùng. Hãy khám bác sĩ ngoài đời thực nhé—tại đây bạn có thể luyện từ vựng triệu chứng và xem kệ Sơ cứu hoặc Điện giải!",
    };
  }
  if (/prescription|rx|doctor/.test(lower)) {
    return {
      en: "Prescription items are stored behind the consultation counter and require a doctor's prescription. Over-the-counter items in the open aisles can be added to your shopping basket.",
      vi: "Thuốc kê đơn được lưu phía sau quầy tư vấn và cần đơn bác sĩ. Các sản phẩm không kê đơn ngoài kệ có thể thêm trực tiếp vào giỏ hàng.",
    };
  }
  if (/card|cash|pay|receipt/.test(lower)) {
    return {
      en: "Yes! You can pay by card or cash at the Checkout counter on the front-left, and we always provide an itemized FPT Long Chau receipt.",
      vi: "Có ạ! Bạn có thể thanh toán bằng thẻ hoặc tiền mặt tại quầy Thu ngân phía trước bên trái, và luôn có hóa đơn chi tiết FPT Long Châu.",
    };
  }
  const prod = pharmacyCatalog.find((p) =>
    lower.includes(p.title.toLowerCase().replace(/\s*\(.*\)$/, "")),
  );
  if (prod) {
    return {
      en: `${prod.title} is in our ${prod.category} department. Virtual price: ${formatUsd(prod.price)}. Example sentence: "${prod.sentence}"`,
      vi: `${prod.vi} nằm ở khu vực ${prod.category}. Giá mô phỏng: ${formatUsd(prod.price)}.`,
    };
  }
  return {
    en: "Welcome to FPT Long Chau Pharmacy! Try asking where to find toothpaste, how much a thermometer costs, or choose one of the 8 English practice scenarios below.",
    vi: "Chào mừng đến Nhà thuốc FPT Long Châu! Hãy thử hỏi vị trí kem đánh răng, giá nhiệt kế, hoặc chọn 1 trong 8 tình huống luyện tiếng Anh bên dưới.",
  };
}

export default function PharmacyPanel() {
  const {
    panel,
    basket,
    items,
    completedScenarios,
    xpEarned,
    lastReceipt,
    showVietnamese,
  } = usePharmacy();
  const px = pharmacyPresence((s) => s.x);
  const pz = pharmacyPresence((s) => s.z);

  const [selectedId, setSelectedId] = useState<number>(0);
  const [rotOffset, setRotOffset] = useState(0);
  const [question, setQuestion] = useState("");
  const [reply, setReply] = useState<{ en: string; vi: string } | null>(null);

  const inspectDept = panel.startsWith("Inspect ")
    ? panel.replace("Inspect ", "")
    : "";
  const deptZone = useMemo(
    () => pharmacyZones.find((z) => z.name === inspectDept) ?? null,
    [inspectDept],
  );

  useEffect(() => {
    if (deptZone && deptZone.items.length > 0) {
      setSelectedId(deptZone.items[0].id);
      setRotOffset(0);
    }
  }, [deptZone]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Escape" && usePharmacy.getState().panel) {
        e.stopPropagation();
        closePanel();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  // Distance-based ambient NPC subtitle (only activates within 4.5m of one NPC)
  const nearbyNpc = useMemo(() => {
    let best: (typeof pharmacyActors)[number] | null = null;
    let bestDist = 4.5;
    for (const a of pharmacyActors) {
      const d = Math.hypot(a.x - px, a.z - pz);
      if (d < bestDist) {
        bestDist = d;
        best = a;
      }
    }
    return best;
  }, [px, pz]);

  const selectedProduct =
    pharmacyCatalog[selectedId] ?? deptZone?.items[0] ?? pharmacyCatalog[0];
  const basketProducts = items.map((id) => pharmacyCatalog[id]).filter(Boolean);
  const basketTotal = basketProducts.reduce((sum, p) => sum + p.price, 0);

  const triggerScenario = (sc: LearningScenario) => {
    setReply({ en: sc.replyEn, vi: sc.replyVi });
    speak(sc.replyEn);
    usePharmacy.setState((s) =>
      s.completedScenarios.includes(sc.id)
        ? s
        : {
            completedScenarios: [...s.completedScenarios, sc.id],
            xpEarned: s.xpEarned + sc.xp,
          },
    );
  };

  const completeCheckout = (method: "Card" | "Cash") => {
    if (basketProducts.length === 0) return;
    const receipt = {
      id: "LC-" + Math.floor(100000 + Math.random() * 900000),
      method,
      total: basketTotal,
      items: basketProducts,
      timestamp: new Date().toLocaleTimeString(),
    };
    usePharmacy.setState((s) => ({
      items: [],
      lastReceipt: receipt,
      xpEarned: s.xpEarned + 20,
    }));
    speak(
      "Thank you for shopping at FPT Long Chau Pharmacy. Here is your receipt.",
    );
  };

  return (
    <>
      {/* Top-right Pharmacy HUD */}
      <div className="pharmacyHud">
        <button
          className="pharmacyPill"
          onClick={() =>
            usePharmacy.setState((s) => ({ showVietnamese: !s.showVietnamese }))
          }
        >
          VI: {showVietnamese ? "ON" : "OFF"}
        </button>
        <button
          className="pharmacyPill"
          onClick={() => usePharmacy.setState({ panel: "Checkout · Cashier" })}
        >
          {basket ? "🧺" : "🛍️"} Basket ({items.length}) · $
          {(basketTotal / 100).toFixed(2)}
        </button>
        <span className="pharmacyPill">XP +{xpEarned}</span>
      </div>

      {/* Distance-based passive English learning ambient NPC dialogue */}
      {!panel && nearbyNpc && (
        <div className="pharmacyAmbient" role="status">
          <small>
            {nearbyNpc.name} ({nearbyNpc.role})
          </small>
          <p>“{nearbyNpc.ambientEn}”</p>
          {showVietnamese && <p className="vi">{nearbyNpc.ambientVi}</p>}
        </div>
      )}

      {/* Product Inspection Modal */}
      {deptZone && (
        <section
          className="pharmacyModal"
          role="dialog"
          aria-label={deptZone.name}
        >
          <div className="pharmacyModalHeader">
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <img src={PHARMACY_BRAND.assets.logoPng} alt="FPT Long Chau" />
              <h2>{deptZone.name} — Product Inspection</h2>
            </div>
            <button className="pharmacyClose" onClick={closePanel}>
              Close [Esc]
            </button>
          </div>
          <div className="pharmacyBody">
            <div className="pharmacyInspectGrid">
              <div>
                <div className="pharmacyCanvasBox">
                  <Canvas camera={{ position: [0, 0.3, 2.2], fov: 36 }}>
                    <ambientLight intensity={1.1} />
                    <directionalLight position={[2, 4, 3]} intensity={1.2} />
                    <Suspense fallback={null}>
                      <PharmacyProductPreview
                        product={selectedProduct}
                        rotationY={rotOffset}
                      />
                    </Suspense>
                  </Canvas>
                </div>
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <button
                    className="pharmacySecondaryBtn"
                    onClick={() => setRotOffset((r) => r - 0.6)}
                  >
                    ⟲ Rotate Left
                  </button>
                  <button
                    className="pharmacySecondaryBtn"
                    onClick={() => setRotOffset((r) => r + 0.6)}
                  >
                    Rotate Right ⟳
                  </button>
                </div>
              </div>

              <div style={{ display: "grid", gap: 10 }}>
                <div>
                  <span
                    style={{
                      background: selectedProduct.accent,
                      color: "#fff",
                      padding: "3px 10px",
                      borderRadius: 999,
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    {selectedProduct.category} · {selectedProduct.sku}
                  </span>
                  <h3 style={{ margin: "8px 0 2px", fontSize: 22 }}>
                    {selectedProduct.title}
                  </h3>
                  {showVietnamese && (
                    <div style={{ color: "#475569", fontWeight: 600 }}>
                      {selectedProduct.vi}
                    </div>
                  )}
                </div>

                <div
                  style={{ fontSize: 20, fontWeight: 800, color: "#1250DC" }}
                >
                  {formatUsd(selectedProduct.price)}
                </div>

                <div
                  style={{
                    background: "#F8FAFC",
                    border: "1px solid #E2E8F0",
                    borderRadius: 10,
                    padding: "10px 12px",
                  }}
                >
                  <div style={{ fontSize: 13, color: "#475569" }}>
                    <strong>Pronunciation:</strong> {selectedProduct.ipa}
                  </div>
                  <div style={{ marginTop: 6, fontSize: 14 }}>
                    <strong>Example:</strong> “{selectedProduct.sentence}”
                  </div>
                  <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                    <button
                      className="pharmacySecondaryBtn"
                      onClick={() => speak(selectedProduct.title)}
                    >
                      🔊 Pronounce Name
                    </button>
                    <button
                      className="pharmacySecondaryBtn"
                      onClick={() => speak(selectedProduct.sentence)}
                    >
                      🔊 Hear Sentence
                    </button>
                  </div>
                </div>

                {selectedProduct.prescriptionOnly ? (
                  <div className="pharmacyReplyBox">
                    <strong>Educational Simulation Notice:</strong> Prescription
                    items cannot be self-added. Visit the Pharmacist
                    Consultation counter to practice English prescription
                    dialogue.
                  </div>
                ) : (
                  <button
                    className="pharmacyPrimaryBtn"
                    onClick={() => addToBasket(selectedProduct)}
                  >
                    + Add to Basket ({formatUsd(selectedProduct.price)})
                  </button>
                )}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
                Browse {deptZone.items.length} products in {deptZone.name}:
              </div>
              <div className="pharmacySkuList">
                {deptZone.items.map((item) => (
                  <button
                    key={item.id}
                    className={
                      "pharmacySkuBtn" +
                      (item.id === selectedProduct.id ? " active" : "")
                    }
                    onClick={() => setSelectedId(item.id)}
                  >
                    <strong>{item.title}</strong>
                    <div style={{ color: "#1250DC", fontWeight: 700 }}>
                      {formatUsd(item.price)}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Pharmacist Consultation, Cashier Checkout & 8 English Learning Scenarios */}
      {panel && !deptZone && (
        <section className="pharmacyModal" role="dialog" aria-label={panel}>
          <div className="pharmacyModalHeader">
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <img src={PHARMACY_BRAND.assets.logoPng} alt="FPT Long Chau" />
              <h2>{panel}</h2>
            </div>
            <button className="pharmacyClose" onClick={closePanel}>
              Close [Esc]
            </button>
          </div>
          <div className="pharmacyBody">
            {panel === "Checkout · Cashier" && (
              <div
                style={{
                  background: "#F8FAFC",
                  border: "1px solid #CBD5E1",
                  borderRadius: 12,
                  padding: 14,
                }}
              >
                <h3 style={{ margin: "0 0 8px" }}>
                  Shopping Basket ({basketProducts.length} items) —{" "}
                  <span style={{ color: "#1250DC" }}>
                    {formatUsd(basketTotal)}
                  </span>
                </h3>
                {basketProducts.length === 0 ? (
                  <p style={{ margin: 0, color: "#475569" }}>
                    Your basket is empty. Walk to any department aisle and press
                    [E] to inspect and add products!
                  </p>
                ) : (
                  <>
                    <ul style={{ margin: "0 0 12px", paddingLeft: 18 }}>
                      {basketProducts.map((p, idx) => (
                        <li key={idx}>
                          {p.title} — <strong>{formatUsd(p.price)}</strong>
                        </li>
                      ))}
                    </ul>
                    <div style={{ display: "flex", gap: 10 }}>
                      <button
                        className="pharmacyPrimaryBtn"
                        onClick={() => completeCheckout("Card")}
                      >
                        💳 Pay by Card ({formatUsd(basketTotal)})
                      </button>
                      <button
                        className="pharmacySecondaryBtn"
                        onClick={() => completeCheckout("Cash")}
                      >
                        💵 Pay by Cash
                      </button>
                    </div>
                  </>
                )}

                {lastReceipt && (
                  <div className="pharmacyReceipt" style={{ marginTop: 12 }}>
                    <div>
                      <strong>FPT LONG CHAU PHARMACY — RECEIPT</strong>
                    </div>
                    <div>
                      ID: {lastReceipt.id} | {lastReceipt.timestamp} | Paid:{" "}
                      {lastReceipt.method}
                    </div>
                    <div>------------------------------------------</div>
                    {lastReceipt.items.map((p, idx) => (
                      <div key={idx}>
                        {p.title.padEnd(28, " ")} {formatUsd(p.price)}
                      </div>
                    ))}
                    <div>------------------------------------------</div>
                    <div>
                      <strong>TOTAL: {formatUsd(lastReceipt.total)}</strong> ·
                      +20 XP Earned!
                    </div>
                  </div>
                )}
              </div>
            )}

            <div>
              <h3 style={{ margin: "0 0 8px", fontSize: 16 }}>
                Practice Everyday Pharmacy English (8 Scenarios)
              </h3>
              <div className="pharmacyScenarioGrid">
                {pharmacyScenarios.map((sc) => {
                  const done = completedScenarios.includes(sc.id);
                  return (
                    <button
                      key={sc.id}
                      className={"pharmacyScenarioCard" + (done ? " done" : "")}
                      onClick={() => triggerScenario(sc)}
                    >
                      <div
                        style={{
                          fontWeight: 800,
                          fontSize: 12,
                          color: "#1250DC",
                        }}
                      >
                        {sc.title} {done ? "✓" : `(+${sc.xp} XP)`}
                      </div>
                      <div style={{ fontSize: 13, marginTop: 4 }}>
                        “{sc.promptEn}”
                      </div>
                      {showVietnamese && (
                        <div
                          style={{
                            fontSize: 11,
                            color: "#64748B",
                            marginTop: 2,
                          }}
                        >
                          {sc.promptVi}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {reply && (
              <div className="pharmacyReplyBox">
                <strong>Pharmacist / Staff Response:</strong>
                <p style={{ margin: "6px 0 0" }}>{reply.en}</p>
                {showVietnamese && (
                  <p
                    style={{
                      margin: "4px 0 0",
                      color: "#475569",
                      fontSize: 13,
                    }}
                  >
                    {reply.vi}
                  </p>
                )}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!question.trim()) return;
                const res = answerPharmacyQuestion(question);
                setReply(res);
                speak(res.en);
                setQuestion("");
              }}
              style={{ display: "flex", gap: 8 }}
            >
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder='Ask in English (e.g. "Where can I find toothpaste?")'
                style={{
                  flex: 1,
                  padding: "9px 12px",
                  borderRadius: 8,
                  border: "1px solid #CBD5E1",
                }}
              />
              <button type="submit" className="pharmacyPrimaryBtn">
                Ask
              </button>
            </form>
          </div>
        </section>
      )}
    </>
  );
}
