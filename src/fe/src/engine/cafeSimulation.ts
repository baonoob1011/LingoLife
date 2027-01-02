import { create } from "zustand";

export type CustomerPhase =
  | "OUTSIDE_WAIT"
  | "WALK_TO_ORDER"
  | "ORDERING"
  | "WALK_TO_WAIT_PICKUP"
  | "WAITING_BREW"
  | "PICKING_UP"
  | "WALK_TO_SEAT"
  | "DRINKING"
  | "WALK_TO_EXIT";

export type PlayerOrderPhase =
  "NONE" | "BREWING" | "READY_AT_PICKUP" | "HOLDING" | "EMPTY_CUP";

export type CafeQueueTicket = {
  pagerNumber: number;
  drinkName: string;
  drinkColor: string;
  isIced: boolean;
  isPlayer: boolean;
};

export type LiveCaption = {
  id: number;
  speaker: string;
  en: string;
  vi: string;
  gender: "male" | "female";
  sourcePos: [number, number];
};

export const NPC_CUSTOMERS = ["Emma", "Chloe", "Hannah"] as const;

export type CafeSimState = {
  // Autonomous live customer state (retained for compatibility)
  customerPhase: CustomerPhase;
  customerOrderIdx: number;
  customerCupOnPickup: boolean;
  customerCupHeld: boolean;
  customerCupOnTable: boolean;
  // Barista live task
  baristaTask: "IDLE" | "AT_POS" | "BREWING" | "SERVING";
  // Consistent FIFO brewing queue & handheld pager state
  brewQueue: CafeQueueTicket[];
  pagerNumber: number | null;
  queuePosition: number;
  pagerRinging: boolean;
  // Player's real 3D counter drink order
  playerOrderPhase: PlayerOrderPhase;
  playerDrinkName: string;
  playerDrinkColor: string;
  playerDrinkIced: boolean;
  playerHasStraw: boolean;
  playerLidOpen: boolean;
  playerSipsLeft: number;
  sipPulse: number;
  notice: string;
  // Live speech caption from Barista workflow
  liveCaption: LiveCaption | null;
};

export const useCafeSim = create<CafeSimState>(() => ({
  customerPhase: "OUTSIDE_WAIT",
  customerOrderIdx: 0,
  customerCupOnPickup: false,
  customerCupHeld: false,
  customerCupOnTable: false,
  baristaTask: "IDLE",
  brewQueue: [],
  pagerNumber: null,
  queuePosition: 0,
  pagerRinging: false,
  playerOrderPhase: "NONE",
  playerDrinkName: "",
  playerDrinkColor: "#bc8f65",
  playerDrinkIced: false,
  playerHasStraw: false,
  playerLidOpen: false,
  playerSipsLeft: 0,
  sipPulse: 0,
  notice: "",
  liveCaption: null,
}));

// Mutable per-frame simulation coordinates (zero React re-renders per frame)
export const simActors = {
  baristaTargetX: 0,
  baristaTargetZ: -8.92,
  baristaTargetYaw: 0,
  baristaBusy: false,
  baristaAction: "idle" as "idle" | "brew" | "pos",
  customerX: 0.25,
  customerZ: -0.75,
  customerYaw: Math.PI,
  customerVisible: false,
  customerMoving: false,
  customerSitting: false,
  customerSipping: false,
  customerTalking: false,
  baristaTalking: false,
};

let captionSeq = 1;
let localPagerSeq = 0;
let brewTimer = 0;
let noticeTimer = 0;
let buzzerInterval = 0;
let buzzerAudioCtx: AudioContext | null = null;

function playPagerBeep() {
  if (typeof window === "undefined") return;
  const AudioCtor =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtor) return;
  try {
    if (!buzzerAudioCtx || buzzerAudioCtx.state === "closed") {
      buzzerAudioCtx = new AudioCtor();
    }
    if (buzzerAudioCtx.state === "suspended") {
      void buzzerAudioCtx.resume();
    }
    const now = buzzerAudioCtx.currentTime;
    // Crisp dual-pulse "tích-tích!" cafe pager tone
    for (const offset of [0, 0.14]) {
      const osc = buzzerAudioCtx.createOscillator();
      const gain = buzzerAudioCtx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(2280, now + offset);
      osc.frequency.exponentialRampToValueAtTime(2560, now + offset + 0.08);
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.linearRampToValueAtTime(0.09, now + offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.095);
      osc.connect(gain);
      gain.connect(buzzerAudioCtx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.1);
    }
  } catch {
    // Ignore autoplay-blocked audio in headless/restricted browsers.
  }
}

function startPagerBuzzer() {
  stopPagerBuzzer();
  playPagerBeep();
  if (typeof window !== "undefined") {
    buzzerInterval = window.setInterval(playPagerBeep, 1800);
  }
}

function stopPagerBuzzer() {
  if (typeof window !== "undefined" && buzzerInterval) {
    window.clearInterval(buzzerInterval);
  }
  buzzerInterval = 0;
}

export function emitLiveCaption(
  speaker: string,
  en: string,
  vi: string,
  gender: "male" | "female",
  sourcePos: [number, number],
) {
  useCafeSim.setState({
    liveCaption: { id: ++captionSeq, speaker, en, vi, gender, sourcePos },
  });
}

export function showCafeNotice(text: string, durationMs = 4500) {
  window.clearTimeout(noticeTimer);
  useCafeSim.setState({ notice: text });
  noticeTimer = window.setTimeout(() => {
    useCafeSim.setState({ notice: "" });
  }, durationMs);
}

function resolveDrinkVisuals(drinkName: string, category: string | null) {
  const isIced =
    /\b(iced|cold)\b/i.test(drinkName) || category === "COLD_DRINKS";
  const drinkColor = /\bmatcha\b/i.test(drinkName)
    ? "#5f9850"
    : /\bmocha\b/i.test(drinkName)
      ? "#5b3522"
      : /\btea\b/i.test(drinkName) || category === "TEA"
        ? "#c6a346"
        : "#bc8f65";
  return { isIced, drinkColor };
}

function processNextInQueue() {
  const state = useCafeSim.getState();
  if (state.brewQueue.length === 0) {
    useCafeSim.setState({ baristaTask: "IDLE", queuePosition: 0 });
    return;
  }

  const head = state.brewQueue[0];
  const playerIdx = state.brewQueue.findIndex((t) => t.isPlayer);
  useCafeSim.setState({
    baristaTask: "BREWING",
    queuePosition: playerIdx >= 0 ? playerIdx + 1 : 0,
  });

  window.clearTimeout(brewTimer);
  brewTimer = window.setTimeout(() => {
    const current = useCafeSim.getState();
    const remaining = current.brewQueue.slice(1);
    const nextPlayerIdx = remaining.findIndex((t) => t.isPlayer);

    if (head.isPlayer) {
      useCafeSim.setState({
        brewQueue: remaining,
        queuePosition: 0,
        playerOrderPhase: "READY_AT_PICKUP",
        pagerRinging: true,
        baristaTask: remaining.length > 0 ? "BREWING" : "SERVING",
      });
      startPagerBuzzer();
      showCafeNotice(
        `🔔 Pager #${head.pagerNumber} ringing! ${head.drinkName} is ready at PICK UP — press E.`,
        8000,
      );
      if (remaining.length > 0) {
        processNextInQueue();
      } else {
        window.setTimeout(() => {
          if (useCafeSim.getState().baristaTask === "SERVING") {
            useCafeSim.setState({ baristaTask: "IDLE" });
          }
        }, 2600);
      }
      return;
    }

    useCafeSim.setState({
      brewQueue: remaining,
      queuePosition: nextPlayerIdx >= 0 ? nextPlayerIdx + 1 : 0,
    });
    processNextInQueue();
  }, 3800);
}

/**
 * Enqueue a remote or ambient order ahead in the shared FIFO queue so
 * multiplayer / concurrent queue positions stay consistent.
 */
export function enqueueOtherOrder(
  drinkName: string,
  orderNumber?: number,
): number {
  const pagerNumber =
    orderNumber && orderNumber > 0 ? orderNumber : ++localPagerSeq;
  const { isIced, drinkColor } = resolveDrinkVisuals(drinkName, null);
  const ticket: CafeQueueTicket = {
    pagerNumber,
    drinkName,
    drinkColor,
    isIced,
    isPlayer: false,
  };
  const state = useCafeSim.getState();
  const nextQueue = [...state.brewQueue, ticket];
  const playerIdx = nextQueue.findIndex((t) => t.isPlayer);
  useCafeSim.setState({
    brewQueue: nextQueue,
    queuePosition: playerIdx >= 0 ? playerIdx + 1 : 0,
  });
  if (state.brewQueue.length === 0) {
    processNextInQueue();
  }
  return pagerNumber;
}

export function servePracticeDrink(
  _seatId: string | undefined,
  drinkName: string,
  category: string | null,
  _totalPrice: string,
  orderNumber?: number,
): boolean {
  const state = useCafeSim.getState();
  if (state.playerOrderPhase !== "NONE") return false;
  placePlayerOrder(drinkName, undefined, category, orderNumber);
  return true;
}

export function placePlayerOrder(
  drinkName: string,
  readyDialogue?: { en: string; vi: string },
  category: string | null = null,
  orderNumber?: number,
) {
  const pagerNumber =
    orderNumber && orderNumber > 0 ? orderNumber : ++localPagerSeq;
  const { isIced, drinkColor } = resolveDrinkVisuals(drinkName, category);
  const ticket: CafeQueueTicket = {
    pagerNumber,
    drinkName,
    drinkColor,
    isIced,
    isPlayer: true,
  };

  const state = useCafeSim.getState();
  const wasEmpty = state.brewQueue.length === 0;
  const nextQueue = [...state.brewQueue, ticket];
  const position = nextQueue.length;

  useCafeSim.setState({
    brewQueue: nextQueue,
    pagerNumber,
    queuePosition: position,
    pagerRinging: false,
    playerOrderPhase: "BREWING",
    playerDrinkName: drinkName,
    playerDrinkColor: drinkColor,
    playerDrinkIced: isIced,
    playerHasStraw: isIced,
    playerSipsLeft: 3,
    baristaTask: "BREWING",
  });

  if (readyDialogue && (readyDialogue.en || readyDialogue.vi)) {
    emitLiveCaption(
      "Leo (Barista)",
      readyDialogue.en,
      readyDialogue.vi,
      "male",
      [0, -7.8],
    );
  }

  showCafeNotice(
    `📟 Pager #${pagerNumber} handed to you (Queue #${position}) · Leo is preparing your ${drinkName}…`,
    5500,
  );

  if (wasEmpty) {
    processNextInQueue();
  }
}

export function pickupPlayerDrink() {
  const s = useCafeSim.getState();
  if (s.playerOrderPhase !== "READY_AT_PICKUP") return false;
  stopPagerBuzzer();
  useCafeSim.setState({
    playerOrderPhase: "HOLDING",
    pagerRinging: false,
    pagerNumber: null,
    queuePosition: 0,
    playerLidOpen: false,
    playerSipsLeft: 3,
  });
  showCafeNotice(
    `☕ Picked up ${s.playerDrinkName}! Click Open lid (O) to drink.`,
    6500,
  );
  return true;
}

export function togglePlayerCupLid() {
  const s = useCafeSim.getState();
  if (s.playerOrderPhase !== "HOLDING") return false;
  const nextOpen = !s.playerLidOpen;
  useCafeSim.setState({ playerLidOpen: nextOpen });
  showCafeNotice(
    nextOpen
      ? `🔓 Opened ${s.playerDrinkName}! Click Sip (F) to take a drink.`
      : "🔒 Lid closed.",
    3500,
  );
  return true;
}

export function addStrawToPlayerDrink() {
  const s = useCafeSim.getState();
  if (s.playerOrderPhase !== "HOLDING" || s.playerHasStraw) return false;
  useCafeSim.setState({ playerHasStraw: true });
  showCafeNotice(
    "🥤 Grabbed a straw & napkin from the Condiment Station!",
    4000,
  );
  return true;
}

export function sipPlayerDrink() {
  const s = useCafeSim.getState();
  if (s.playerOrderPhase !== "HOLDING" || s.playerSipsLeft <= 0) return false;
  if (!s.playerLidOpen) {
    showCafeNotice("🔓 Open the lid first (press O or click Open lid)!", 3200);
    return false;
  }
  const remaining = s.playerSipsLeft - 1;
  useCafeSim.setState({
    playerSipsLeft: remaining,
    playerOrderPhase: remaining === 0 ? "EMPTY_CUP" : "HOLDING",
    sipPulse: Date.now(),
  });
  if (remaining === 0) {
    showCafeNotice(
      "☕ Finished your drink! Toss the empty cup at the Trash / Recycling Bin (+10 XP).",
      6000,
    );
  } else {
    showCafeNotice(
      `☕ Refreshing sip of ${s.playerDrinkName}! (${remaining} sips left)`,
      3000,
    );
  }
  return true;
}

export function disposePlayerCup() {
  const s = useCafeSim.getState();
  if (s.playerOrderPhase !== "EMPTY_CUP" && s.playerOrderPhase !== "HOLDING") {
    return false;
  }
  useCafeSim.setState({
    playerOrderPhase: "NONE",
    playerDrinkName: "",
    playerHasStraw: false,
    playerLidOpen: false,
    playerSipsLeft: 0,
  });
  showCafeNotice(
    "♻️ Cup recycled! +10 XP · Ready for another coffee anytime.",
    4500,
  );
  return true;
}

export function takeTableDrinkOnStandUp(seatId?: string) {
  void seatId;
  // No-op: counter-service pager flow keeps drinks directly in player hand.
}

export function resetCafeSimulation() {
  window.clearTimeout(brewTimer);
  window.clearTimeout(noticeTimer);
  stopPagerBuzzer();
  simActors.baristaTargetX = 0;
  simActors.baristaTargetZ = -8.92;
  simActors.baristaTargetYaw = 0;
  simActors.baristaBusy = false;
  simActors.baristaAction = "idle";
  simActors.customerVisible = false;
  simActors.customerMoving = false;
  simActors.customerSitting = false;
  simActors.customerSipping = false;
  simActors.customerTalking = false;
  simActors.baristaTalking = false;
  useCafeSim.setState({
    customerPhase: "OUTSIDE_WAIT",
    customerCupOnPickup: false,
    customerCupHeld: false,
    customerCupOnTable: false,
    baristaTask: "IDLE",
    brewQueue: [],
    pagerNumber: null,
    queuePosition: 0,
    pagerRinging: false,
    playerOrderPhase: "NONE",
    playerDrinkName: "",
    playerHasStraw: false,
    playerLidOpen: false,
    playerSipsLeft: 0,
    notice: "",
    liveCaption: null,
  });
}
