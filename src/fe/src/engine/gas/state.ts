import { create } from "zustand";
import {
  useDeliveryStore,
  useInventoryStore,
  type CarriedPropType,
} from "../carriedState";

export type GasRiderPhase =
  | "IDLE"
  | "WALK_TO_STORAGE"
  | "PICK_UP_CYLINDER"
  | "WEIGH_AT_SCALE"
  | "CARRY_TO_MOTORBIKE"
  | "LOAD_AND_SECURE"
  | "DEPART_DELIVERY";

export type GasOrderItemId =
  | "gas-mini"
  | "gas-12kg-exchange"
  | "gas-12kg-new"
  | "gas-45kg-exchange"
  | "gas-regulator"
  | "gas-hose";

export type GasFulfillment =
  "pickup" | "delivery-standard" | "delivery-express";

export type GasOrderInput = {
  itemId: GasOrderItemId;
  quantity: number;
  fulfillment: GasFulfillment;
  deliveryAddress: string;
  checkSealAndWeight: boolean;
  /** Required to be true when ordering an exchange cylinder (BR-CGS-01 / AC-CGS-01). */
  hasEmptyTank?: boolean;
  includeRegulator?: boolean;
  includeHose?: boolean;
};

export type GasOrderQuote = {
  gasSubtotalCents: number;
  depositCents: number;
  accessoriesCents: number;
  deliveryFeeCents: number;
  freeStandardDelivery: boolean;
  totalCents: number;
  requiresMotorbike: boolean;
  cylinderSize: "12kg" | "45kg" | null;
  tankMode: "exchange" | "new" | null;
};

export type GasReceipt = {
  orderId: string;
  itemLabel: string;
  quantity: number;
  fulfillmentLabel: string;
  deliveryAddress: string;
  checkedSealAndWeight: boolean;
  quote: GasOrderQuote;
  createdAt: string;
};

export type GasVocabStage =
  "Encountered" | "Recognized" | "Practiced" | "Mastered";

export type GasActionCaption = {
  id: number;
  speaker: string;
  en: string;
  vi: string;
};

export const GAS_ITEM_PRICES_CENTS: Record<GasOrderItemId, number> = {
  "gas-mini": 350,
  "gas-12kg-exchange": 1800,
  "gas-12kg-new": 4500,
  "gas-45kg-exchange": 6200,
  "gas-regulator": 1200,
  "gas-hose": 800,
};

export const GAS_ITEM_LABELS: Record<GasOrderItemId, string> = {
  "gas-mini": "Portable Gas Canister",
  "gas-12kg-exchange": "12kg Gas Cylinder (Exchange)",
  "gas-12kg-new": "12kg Gas Cylinder (New + Deposit)",
  "gas-45kg-exchange": "45kg Commercial Cylinder (Exchange)",
  "gas-regulator": "Safety Gas Regulator",
  "gas-hose": "Reinforced Gas Hose",
};

const DEPOSIT_PER_NEW_12KG_CENTS = 2700;
const STANDARD_DELIVERY_CENTS = 200;
const EXPRESS_DELIVERY_CENTS = 500;

export function isLargeCylinder(itemId: GasOrderItemId): boolean {
  return (
    itemId === "gas-12kg-exchange" ||
    itemId === "gas-12kg-new" ||
    itemId === "gas-45kg-exchange"
  );
}

export function isExchangeCylinder(itemId: GasOrderItemId): boolean {
  return itemId === "gas-12kg-exchange" || itemId === "gas-45kg-exchange";
}

/**
 * Pure pricing & business-rule evaluator enforcing BR-CGS-01, BR-CGS-02, BR-CGS-04.
 */
export function computeGasQuote(input: GasOrderInput): GasOrderQuote {
  const qty = Math.max(1, Math.min(5, Math.floor(input.quantity || 1)));
  const large = isLargeCylinder(input.itemId);
  const unitCents = GAS_ITEM_PRICES_CENTS[input.itemId];
  const depositCents =
    input.itemId === "gas-12kg-new" ? DEPOSIT_PER_NEW_12KG_CENTS * qty : 0;
  const gasSubtotalCents = unitCents * qty - depositCents;

  let accessoriesCents = 0;
  if (input.includeRegulator && input.itemId !== "gas-regulator") {
    accessoriesCents += GAS_ITEM_PRICES_CENTS["gas-regulator"];
  }
  if (input.includeHose && input.itemId !== "gas-hose") {
    accessoriesCents += GAS_ITEM_PRICES_CENTS["gas-hose"];
  }

  // Per BR-CGS-02, motorbike delivery applies to large cylinders (12kg/45kg); small items are counter pickup.
  const effectiveFulfillment: GasFulfillment = large
    ? input.fulfillment
    : "pickup";

  let deliveryFeeCents = 0;
  let freeStandardDelivery = false;
  if (effectiveFulfillment === "delivery-standard") {
    if (large && qty >= 2) {
      freeStandardDelivery = true;
      deliveryFeeCents = 0;
    } else {
      deliveryFeeCents = STANDARD_DELIVERY_CENTS;
    }
  } else if (effectiveFulfillment === "delivery-express") {
    deliveryFeeCents = EXPRESS_DELIVERY_CENTS;
  }

  const requiresMotorbike = large && effectiveFulfillment !== "pickup";
  const cylinderSize =
    input.itemId === "gas-45kg-exchange"
      ? "45kg"
      : input.itemId === "gas-12kg-exchange" || input.itemId === "gas-12kg-new"
        ? "12kg"
        : null;
  const tankMode =
    input.itemId === "gas-12kg-new" ? "new" : large ? "exchange" : null;

  return {
    gasSubtotalCents,
    depositCents,
    accessoriesCents,
    deliveryFeeCents,
    freeStandardDelivery,
    totalCents:
      gasSubtotalCents + depositCents + accessoriesCents + deliveryFeeCents,
    requiresMotorbike,
    cylinderSize,
    tankMode,
  };
}

/** Synthesizes crisp, zero-asset Web Audio SFX for gas cylinder handling & motorbike dispatch. */
let gasAudioCtx: AudioContext | undefined;
function getAudioCtx(): AudioContext | null {
  if (typeof window === "undefined" || !window.AudioContext) return null;
  if (!gasAudioCtx) gasAudioCtx = new AudioContext();
  if (gasAudioCtx.state === "suspended") void gasAudioCtx.resume();
  return gasAudioCtx;
}

export function playCylinderClank() {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  for (const [hz, dur, peak] of [
    [220, 0.22, 0.08],
    [470, 0.14, 0.05],
    [890, 0.08, 0.025],
  ]) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(hz, now);
    osc.frequency.exponentialRampToValueAtTime(hz * 0.86, now + dur);
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(peak, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }
}

export function playReceiptBeep() {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(1180, now);
  g.gain.setValueAtTime(0.001, now);
  g.gain.exponentialRampToValueAtTime(0.045, now + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0008, now + 0.13);
  osc.connect(g).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.14);
}

export function playMotorbikeRev() {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(58, now);
  osc.frequency.exponentialRampToValueAtTime(135, now + 0.35);
  osc.frequency.exponentialRampToValueAtTime(84, now + 0.72);
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(0.036, now + 0.12);
  g.gain.exponentialRampToValueAtTime(0.0008, now + 0.78);
  osc.connect(g).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.8);
}

/** Mutable non-reactive animation ref for smooth 60fps motorbike roll without React re-renders. */
export const gasAnimRef = {
  bikeDepartOffset: 0,
};

export type GasSimState = {
  riderPhase: GasRiderPhase;
  riderCylinderSize: "12kg" | "45kg";
  riderCarrying: boolean;
  bikeHasCylinder: boolean;
  bikeStrapped: boolean;
  bikeCylinderSize: "12kg" | "45kg";
  scaleDisplayKg: number | null;
  notice: string;
  caption: GasActionCaption | null;
  latestReceipt: GasReceipt | null;
  // Cumulative learning progress
  walletCents: number;
  vocabStages: Record<string, GasVocabStage>;
  savedWords: string[];
  usedSentences: string[];
  completedScenarios: string[];
  completedQuests: string[];
  // Per-session deltas for AC-SYS-02 accurate Exit Learning Summary
  sessionActive: boolean;
  sessionSpentCents: number;
  sessionXp: number;
  sessionVocabIds: string[];
  sessionPracticedIds: string[];
  sessionSentences: string[];
  sessionScenarios: string[];
  showExitSummary: boolean;
  lastExitSnapshot: {
    newWords: string[];
    practicedWords: string[];
    sentences: string[];
    xpEarned: number;
    spentCents: number;
    completedScenarios: string[];
  } | null;
  // Actions
  submitOrder: (
    input: GasOrderInput,
  ) => { ok: true; receipt: GasReceipt } | { ok: false; error: string };
  setRiderPhase: (phase: GasRiderPhase) => void;
  setRiderState: (
    partial: Partial<
      Pick<
        GasSimState,
        | "riderPhase"
        | "riderCarrying"
        | "bikeHasCylinder"
        | "bikeStrapped"
        | "scaleDisplayKg"
      >
    >,
  ) => void;
  emitCaption: (speaker: string, en: string, vi: string) => void;
  setNotice: (notice: string) => void;
  syncInteriorWithDelivery: () => void;
  markVocab: (objectId: string, stage: GasVocabStage) => void;
  toggleSavedWord: (word: string) => void;
  recordSpokenLine: (sentence: string, practicedIds?: string[]) => void;
  completeScenario: (scenarioId: string, xpBonus: number) => void;
  triggerExitSummaryIfNeeded: () => void;
  dismissExitSummary: () => void;
};

let captionSeq = 1;
let orderSeq = 101;
const STAGE_RANK: Record<GasVocabStage, number> = {
  Encountered: 1,
  Recognized: 2,
  Practiced: 3,
  Mastered: 4,
};

const SAFETY_IDS = [
  "safety-seal",
  "weight-scale",
  "gas-regulator",
  "gas-hose",
  "gas-leak-detector",
  "fire-extinguisher",
];

function evaluateQuests(state: {
  completedScenarios: string[];
  vocabStages: Record<string, GasVocabStage>;
  completedQuests: string[];
  latestReceipt: GasReceipt | null;
}): { nextQuests: string[]; xpGain: number } {
  const next = new Set(state.completedQuests);
  let xpGain = 0;

  if (
    !next.has("quest-first-delivery") &&
    useDeliveryStore.getState().active !== null
  ) {
    next.add("quest-first-delivery");
    xpGain += 50;
  }

  const safetyDone =
    SAFETY_IDS.every((id) => Boolean(state.vocabStages[id])) &&
    state.completedScenarios.includes("cgs-gas-leak-safety");
  if (!next.has("quest-safety-inspector") && safetyDone) {
    next.add("quest-safety-inspector");
    xpGain += 60;
  }

  if (
    !next.has("quest-smart-saver") &&
    state.latestReceipt?.quote.freeStandardDelivery
  ) {
    next.add("quest-smart-saver");
    xpGain += 45;
  }

  return { nextQuests: [...next], xpGain };
}

export const useGasSim = create<GasSimState>((set, get) => ({
  riderPhase: "IDLE",
  riderCylinderSize: "12kg",
  riderCarrying: false,
  bikeHasCylinder: false,
  bikeStrapped: false,
  bikeCylinderSize: "12kg",
  scaleDisplayKg: null,
  notice: "",
  caption: null,
  latestReceipt: null,
  walletCents: 25000,
  vocabStages: {},
  savedWords: [],
  usedSentences: [],
  completedScenarios: [],
  completedQuests: [],
  sessionActive: false,
  sessionSpentCents: 0,
  sessionXp: 0,
  sessionVocabIds: [],
  sessionPracticedIds: [],
  sessionSentences: [],
  sessionScenarios: [],
  showExitSummary: false,
  lastExitSnapshot: null,

  submitOrder(input) {
    const large = isLargeCylinder(input.itemId);
    const trimmedAddress = input.deliveryAddress.trim();

    // BR-CGS-01 / AC-CGS-01: Exchange requires confirming an empty tank to return.
    if (isExchangeCylinder(input.itemId) && input.hasEmptyTank === false) {
      return {
        ok: false,
        error:
          "Exchange requires an empty tank to return. Confirm your empty tank or select 12kg New (+$27 refundable deposit).",
      };
    }

    // BR-CGS-02: Mini canisters & standalone accessories are counter pickup (no motorbike dispatch).
    if (!large && input.fulfillment !== "pickup") {
      return {
        ok: false,
        error:
          "Small canisters and accessories are picked up directly at the counter. Switch to Counter Pickup or order a 12kg/45kg cylinder for motorbike delivery.",
      };
    }

    // BR-CGS-03: Delivery requires a non-empty destination address.
    if (input.fulfillment !== "pickup" && !trimmedAddress) {
      return {
        ok: false,
        error:
          "Please provide a delivery address (e.g., Maple House or Sunny Diner) before confirming delivery.",
      };
    }

    const quote = computeGasQuote(input);
    const orderId = `GAS-${orderSeq++}`;
    const fulfillmentLabel =
      input.fulfillment === "pickup"
        ? "Counter Pickup"
        : input.fulfillment === "delivery-express"
          ? "Express Delivery (30 min)"
          : quote.freeStandardDelivery
            ? "Standard Delivery (FREE · 2+ tanks)"
            : "Standard Delivery (1–2h)";

    const receipt: GasReceipt = {
      orderId,
      itemLabel: GAS_ITEM_LABELS[input.itemId],
      quantity: Math.max(1, Math.min(5, Math.floor(input.quantity || 1))),
      fulfillmentLabel,
      deliveryAddress:
        input.fulfillment === "pickup" ? "In-store pickup" : trimmedAddress,
      checkedSealAndWeight: input.checkSealAndWeight,
      quote,
      createdAt: new Date().toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      }),
    };

    playReceiptBeep();

    if (quote.requiresMotorbike && quote.cylinderSize && quote.tankMode) {
      gasAnimRef.bikeDepartOffset = 0;
      useDeliveryStore.getState().startDelivery({
        orderId,
        shopId: "gas-station",
        itemId: input.itemId,
        cylinderSize: quote.cylinderSize,
        tankMode: quote.tankMode,
        deliverySpeed:
          input.fulfillment === "delivery-express" ? "express" : "standard",
        targetLocation: trimmedAddress,
        quantity: receipt.quantity,
        totalCents: quote.totalCents,
        status: "LOADING",
        loadedAt: Date.now(),
      });

      set((s) => {
        const { nextQuests, xpGain } = evaluateQuests({
          completedScenarios: s.completedScenarios,
          vocabStages: s.vocabStages,
          completedQuests: s.completedQuests,
          latestReceipt: receipt,
        });
        return {
          riderPhase: "WALK_TO_STORAGE",
          riderCylinderSize: quote.cylinderSize!,
          riderCarrying: false,
          bikeHasCylinder: false,
          bikeStrapped: false,
          bikeCylinderSize: quote.cylinderSize!,
          scaleDisplayKg: null,
          latestReceipt: receipt,
          sessionActive: true,
          sessionSpentCents: s.sessionSpentCents + quote.totalCents,
          walletCents: Math.max(0, s.walletCents - quote.totalCents),
          sessionXp: s.sessionXp + 25 + xpGain,
          completedQuests: nextQuests,
          notice: `🏍️ Bá Dơ đang lấy bình ${quote.cylinderSize} để rinh lên xe máy…`,
          caption: {
            id: captionSeq++,
            speaker: "Alex Miller · Counter",
            en: `Hey Ba Do! One sealed ${quote.cylinderSize} cylinder for ${trimmedAddress} — delivery!`,
            vi: `Bá Dơ ơi! Một bình gas ${quote.cylinderSize} nguyên tem giao tới ${trimmedAddress} nhé!`,
          },
        };
      });
    } else if (!large) {
      const propType: CarriedPropType =
        input.itemId === "gas-regulator"
          ? "gas-regulator"
          : input.itemId === "gas-hose"
            ? "gas-hose"
            : "gas-mini";
      useInventoryStore.getState().setCarried({
        itemId: input.itemId,
        sourceShopId: "gas-station",
        propType,
        label: GAS_ITEM_LABELS[input.itemId],
        usesLeft: 1,
      });

      set((s) => ({
        latestReceipt: receipt,
        sessionActive: true,
        sessionSpentCents: s.sessionSpentCents + quote.totalCents,
        walletCents: Math.max(0, s.walletCents - quote.totalCents),
        sessionXp: s.sessionXp + 15,
        notice: `🧴 Carrying ${GAS_ITEM_LABELS[input.itemId]} · Walk outside and it stays in your hand!`,
        caption: {
          id: captionSeq++,
          speaker: "Alex Miller · Counter",
          en: `Here is your ${GAS_ITEM_LABELS[input.itemId]} and receipt. Have a safe day!`,
          vi: `Của bạn đây: ${GAS_ITEM_LABELS[input.itemId]} kèm hóa đơn. Chúc bạn một ngày an toàn nhé!`,
        },
      }));
    } else {
      // Large cylinder counter pickup: ready at storage dock (no mismatched mini canister in hand)
      set((s) => ({
        latestReceipt: receipt,
        sessionActive: true,
        sessionSpentCents: s.sessionSpentCents + quote.totalCents,
        walletCents: Math.max(0, s.walletCents - quote.totalCents),
        sessionXp: s.sessionXp + 20,
        notice: `✅ ${GAS_ITEM_LABELS[input.itemId]} checked & ready at storage dock for pickup!`,
        caption: {
          id: captionSeq++,
          speaker: "Alex Miller · Counter",
          en: `Your ${quote.cylinderSize} cylinder is sealed, weighed, and ready for pickup at the dock!`,
          vi: `Bình gas ${quote.cylinderSize} của bạn đã kiểm tra tem và cân xong tại khu nhận hàng!`,
        },
      }));
    }

    return { ok: true, receipt };
  },

  setRiderPhase(phase) {
    set({ riderPhase: phase });
  },

  setRiderState(partial) {
    set(partial);
  },

  emitCaption(speaker, en, vi) {
    set({
      caption: {
        id: captionSeq++,
        speaker,
        en,
        vi,
      },
    });
  },

  setNotice(notice) {
    set({ notice });
  },

  syncInteriorWithDelivery() {
    const active = useDeliveryStore.getState().active;
    if (!active) {
      gasAnimRef.bikeDepartOffset = 0;
      set({
        riderPhase: "IDLE",
        riderCarrying: false,
        bikeHasCylinder: false,
        bikeStrapped: false,
        scaleDisplayKg: null,
        notice: "",
        caption: null,
      });
    } else if (
      active.status === "LOADED_ON_BIKE" ||
      active.status === "ON_THE_WAY"
    ) {
      set({
        riderPhase: "IDLE",
        riderCarrying: false,
        bikeHasCylinder: true,
        bikeStrapped: true,
        bikeCylinderSize: active.cylinderSize,
      });
    }
  },

  markVocab(objectId, stage) {
    set((s) => {
      const prev = s.vocabStages[objectId];
      const nextSessionVocab = s.sessionVocabIds.includes(objectId)
        ? s.sessionVocabIds
        : [...s.sessionVocabIds, objectId];
      const nextSessionPracticed =
        (stage === "Practiced" || stage === "Mastered") &&
        !s.sessionPracticedIds.includes(objectId)
          ? [...s.sessionPracticedIds, objectId]
          : s.sessionPracticedIds;

      if (prev && STAGE_RANK[prev] >= STAGE_RANK[stage]) {
        return {
          sessionActive: true,
          sessionVocabIds: nextSessionVocab,
          sessionPracticedIds: nextSessionPracticed,
        };
      }
      const nextStages = { ...s.vocabStages, [objectId]: stage };
      const xpStep = !prev ? 5 : 8;
      const { nextQuests, xpGain } = evaluateQuests({
        completedScenarios: s.completedScenarios,
        vocabStages: nextStages,
        completedQuests: s.completedQuests,
        latestReceipt: s.latestReceipt,
      });
      return {
        vocabStages: nextStages,
        sessionActive: true,
        sessionVocabIds: nextSessionVocab,
        sessionPracticedIds: nextSessionPracticed,
        sessionXp: s.sessionXp + xpStep + xpGain,
        completedQuests: nextQuests,
      };
    });
  },

  toggleSavedWord(word) {
    set((s) => ({
      savedWords: s.savedWords.includes(word)
        ? s.savedWords.filter((w) => w !== word)
        : [...s.savedWords, word],
    }));
  },

  recordSpokenLine(sentence, practicedIds = []) {
    const clean = sentence.trim();
    if (!clean) return;
    set((s) => {
      const nextStages = { ...s.vocabStages };
      const nextSessionVocab = new Set(s.sessionVocabIds);
      const nextSessionPracticed = new Set(s.sessionPracticedIds);
      for (const id of practicedIds) {
        const cur = nextStages[id];
        if (!cur || STAGE_RANK[cur] < STAGE_RANK.Practiced) {
          nextStages[id] = "Practiced";
        }
        nextSessionVocab.add(id);
        nextSessionPracticed.add(id);
      }
      return {
        sessionActive: true,
        vocabStages: nextStages,
        sessionVocabIds: [...nextSessionVocab],
        sessionPracticedIds: [...nextSessionPracticed],
        usedSentences: s.usedSentences.includes(clean)
          ? s.usedSentences
          : [...s.usedSentences.slice(-7), clean],
        sessionSentences: s.sessionSentences.includes(clean)
          ? s.sessionSentences
          : [...s.sessionSentences.slice(-5), clean],
      };
    });
  },

  completeScenario(scenarioId, xpBonus) {
    set((s) => {
      const already = s.completedScenarios.includes(scenarioId);
      const nextScenarios = already
        ? s.completedScenarios
        : [...s.completedScenarios, scenarioId];
      const nextSessionScenarios = s.sessionScenarios.includes(scenarioId)
        ? s.sessionScenarios
        : [...s.sessionScenarios, scenarioId];
      const { nextQuests, xpGain } = evaluateQuests({
        completedScenarios: nextScenarios,
        vocabStages: s.vocabStages,
        completedQuests: s.completedQuests,
        latestReceipt: s.latestReceipt,
      });
      return {
        sessionActive: true,
        completedScenarios: nextScenarios,
        sessionScenarios: nextSessionScenarios,
        completedQuests: nextQuests,
        sessionXp: s.sessionXp + (already ? 0 : xpBonus) + xpGain,
      };
    });
  },

  triggerExitSummaryIfNeeded() {
    const s = get();
    // AC-SYS-02: Only show Exit Summary if activity actually occurred in THIS visit.
    if (!s.sessionActive) {
      return;
    }
    set({
      showExitSummary: true,
      lastExitSnapshot: {
        newWords: s.sessionVocabIds,
        practicedWords: s.sessionPracticedIds,
        sentences: s.sessionSentences,
        xpEarned: s.sessionXp,
        spentCents: s.sessionSpentCents,
        completedScenarios: s.sessionScenarios,
      },
      sessionActive: false,
      sessionSpentCents: 0,
      sessionXp: 0,
      sessionVocabIds: [],
      sessionPracticedIds: [],
      sessionSentences: [],
      sessionScenarios: [],
      caption: null,
    });
  },

  dismissExitSummary() {
    set({ showExitSummary: false });
  },
}));
