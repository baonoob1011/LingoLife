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

export type ServerPhase =
  | "IDLE_PATROL"
  | "APPROACHING_PLAYER"
  | "WAITING_AT_TABLE"
  | "WALK_TO_BAR"
  | "PICKING_UP_ORDER"
  | "DELIVERING_TO_TABLE"
  | "SERVED_STEP_BACK";

export type PlayerOrderPhase =
  "NONE" | "BREWING" | "READY_AT_PICKUP" | "HOLDING" | "EMPTY_CUP";

export type TableOrderFood =
  "none" | "croissant" | "cake" | "muffin" | "sandwich" | "cookie";

export type TableOrderItem = {
  drinkName: string;
  drinkColor: string;
  isIced: boolean;
  foodKind: TableOrderFood;
  foodName: string;
  totalPrice: string;
};

export type LiveCaption = {
  id: number;
  speaker: string;
  en: string;
  vi: string;
  gender: "male" | "female";
  sourcePos: [number, number];
};

export const NPC_ORDERS = [
  {
    customer: "Emma",
    drink: "Iced Oat Latte",
    drinkColor: "#bc8f65",
    isIced: true,
    orderEn: "Hi! Could I get an iced oat latte for here, please?",
    orderVi:
      "Chào bạn! Cho mình một ly latte sữa yến mạch đá uống tại quán nhé.",
    confirmEn: "Sure thing! One iced oat latte—I'll make it right now.",
    confirmVi: "Được ngay! Một ly latte sữa yến mạch đá — mình pha liền đây.",
    calloutEn: "Iced oat latte for Emma! Ready at the pickup counter.",
    calloutVi:
      "Latte sữa yến mạch đá của Emma xong rồi! Mời ra quầy nhận đồ nhé.",
    thanksEn: "Awesome, thank you so much!",
    thanksVi: "Tuyệt quá, cảm ơn bạn nhiều nhé!",
  },
  {
    customer: "Chloe",
    drink: "Hot Mocha",
    drinkColor: "#5b3522",
    isIced: false,
    orderEn: "Hello! Can I have a medium hot mocha, please?",
    orderVi: "Xin chào! Cho mình một ly mocha nóng size vừa nhé.",
    confirmEn: "You got it! One medium hot mocha coming right up.",
    confirmVi: "Có ngay! Một ly mocha nóng size vừa pha liền đây.",
    calloutEn: "Hot mocha for Chloe! Right here at the pickup counter.",
    calloutVi: "Mocha nóng của Chloe xong rồi! Ngay tại quầy nhận đồ nhé.",
    thanksEn: "Smells amazing, thanks!",
    thanksVi: "Thơm quá, cảm ơn bạn nhé!",
  },
  {
    customer: "Hannah",
    drink: "Jasmine Tea",
    drinkColor: "#c6a346",
    isIced: false,
    orderEn: "Hi there! I'd like a cup of jasmine tea for here, please.",
    orderVi: "Chào bạn! Mình muốn gọi một tách trà hoa nhài dùng tại quán.",
    confirmEn: "Of course! Give me just a moment to brew that for you.",
    confirmVi: "Tất nhiên rồi! Chờ mình một lát để pha cho bạn nhé.",
    calloutEn: "Jasmine tea for Hannah! Ready at pickup.",
    calloutVi: "Trà hoa nhài của Hannah xong rồi! Ra quầy nhận đồ nhé.",
    thanksEn: "Lovely, thank you!",
    thanksVi: "Tuyệt lắm, cảm ơn bạn!",
  },
];

export type CafeSimState = {
  // Autonomous live customer ("Emma" / "Chloe" / "Hannah")
  customerPhase: CustomerPhase;
  customerOrderIdx: number;
  customerCupOnPickup: boolean;
  customerCupHeld: boolean;
  customerCupOnTable: boolean;
  // Barista live task
  baristaTask: "IDLE" | "AT_POS" | "BREWING" | "SERVING";
  // Floor Server ("Maya") & Player Table Service
  serverPhase: ServerPhase;
  serverCarryingTray: boolean;
  tableSeatId: string | null;
  tableOrder: TableOrderItem | null;
  tableServed: boolean;
  tableDrinkSips: number;
  tableFoodBites: number;
  tableSipPulse: number;
  tableEatPulse: number;
  // Player's real 3D counter drink order
  playerOrderPhase: PlayerOrderPhase;
  playerDrinkName: string;
  playerDrinkColor: string;
  playerDrinkIced: boolean;
  playerHasStraw: boolean;
  playerSipsLeft: number;
  sipPulse: number;
  notice: string;
  // Live speech caption from Barista/Customer/Server workflow
  liveCaption: LiveCaption | null;
};

export const useCafeSim = create<CafeSimState>(() => ({
  customerPhase: "OUTSIDE_WAIT",
  customerOrderIdx: 0,
  customerCupOnPickup: false,
  customerCupHeld: false,
  customerCupOnTable: false,
  baristaTask: "IDLE",
  serverPhase: "IDLE_PATROL",
  serverCarryingTray: false,
  tableSeatId: null,
  tableOrder: null,
  tableServed: false,
  tableDrinkSips: 0,
  tableFoodBites: 0,
  tableSipPulse: 0,
  tableEatPulse: 0,
  playerOrderPhase: "NONE",
  playerDrinkName: "",
  playerDrinkColor: "#bc8f65",
  playerDrinkIced: false,
  playerHasStraw: false,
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
let brewTimer = 0;
let noticeTimer = 0;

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

export function placePlayerOrder(drinkName: string) {
  window.clearTimeout(brewTimer);
  const isIced = /\b(iced|cold)\b/i.test(drinkName);
  const drinkColor = /\bmatcha\b/i.test(drinkName)
    ? "#5f9850"
    : /\bmocha\b/i.test(drinkName)
      ? "#5b3522"
      : /\btea\b/i.test(drinkName)
        ? "#c6a346"
        : "#bc8f65";
  useCafeSim.setState({
    playerOrderPhase: "BREWING",
    playerDrinkName: drinkName,
    playerDrinkColor: drinkColor,
    playerDrinkIced: isIced,
    playerHasStraw: isIced,
    playerSipsLeft: 3,
    baristaTask: "BREWING",
  });
  showCafeNotice(`☕ Leo is brewing your ${drinkName}…`, 5000);

  brewTimer = window.setTimeout(() => {
    useCafeSim.setState({
      playerOrderPhase: "READY_AT_PICKUP",
      baristaTask: "SERVING",
    });
    emitLiveCaption(
      "Leo (Barista)",
      `Your ${drinkName} is ready at the pickup counter!`,
      `Ly ${drinkName} của bạn xong rồi! Lại quầy PICK UP bấm E để lấy nhé.`,
      "male",
      [0, -7.8],
    );
    showCafeNotice(
      `✨ ${drinkName} ready! Walk to PICK UP counter and press E.`,
      7000,
    );
    window.setTimeout(() => {
      if (useCafeSim.getState().baristaTask === "SERVING") {
        useCafeSim.setState({ baristaTask: "IDLE" });
      }
    }, 2600);
  }, 3800);
}

export function placeTableOrder(seatId: string, item: TableOrderItem) {
  const summary =
    item.foodName && item.drinkName
      ? `${item.drinkName} & ${item.foodName}`
      : item.drinkName || item.foodName;
  useCafeSim.setState({
    tableSeatId: seatId,
    tableOrder: item,
    tableServed: false,
    tableDrinkSips: 0,
    tableFoodBites: 0,
    serverPhase: "WALK_TO_BAR",
    serverCarryingTray: false,
    baristaTask: "BREWING",
  });
  showCafeNotice(
    `🍽️ Maya took your order (${summary}) · Heading to the bar now!`,
    5500,
  );
}

export function sipTableDrink() {
  const s = useCafeSim.getState();
  if (!s.tableServed || s.tableDrinkSips <= 0 || !s.tableOrder) return false;
  const remaining = s.tableDrinkSips - 1;
  useCafeSim.setState({
    tableDrinkSips: remaining,
    tableSipPulse: Date.now(),
  });
  if (remaining === 0) {
    showCafeNotice(
      `☕ Finished your ${s.tableOrder.drinkName}! +10 XP · Press E to order more from Maya.`,
      5000,
    );
  } else {
    showCafeNotice(
      `☕ Sipping ${s.tableOrder.drinkName} (${remaining} sips left)`,
      2800,
    );
  }
  return true;
}

export function eatTableFood() {
  const s = useCafeSim.getState();
  if (!s.tableServed || s.tableFoodBites <= 0 || !s.tableOrder) return false;
  const remaining = s.tableFoodBites - 1;
  useCafeSim.setState({
    tableFoodBites: remaining,
    tableEatPulse: Date.now(),
  });
  if (remaining === 0) {
    showCafeNotice(
      `🥐 Finished your ${s.tableOrder.foodName}! Delicious (+10 XP)`,
      4500,
    );
  } else {
    showCafeNotice(
      `🥐 Enjoying ${s.tableOrder.foodName} (${remaining} bites left)`,
      2800,
    );
  }
  return true;
}

export function takeTableDrinkOnStandUp() {
  const s = useCafeSim.getState();
  if (s.tableServed && s.tableDrinkSips > 0 && s.tableOrder) {
    useCafeSim.setState({
      playerOrderPhase: "HOLDING",
      playerDrinkName: s.tableOrder.drinkName,
      playerDrinkColor: s.tableOrder.drinkColor,
      playerDrinkIced: s.tableOrder.isIced,
      playerHasStraw: s.tableOrder.isIced,
      playerSipsLeft: s.tableDrinkSips,
      tableDrinkSips: 0,
    });
    showCafeNotice(
      `☕ Took your ${s.tableOrder.drinkName} to go! Press F to sip while walking.`,
      4500,
    );
  }
}

export function pickupPlayerDrink() {
  const s = useCafeSim.getState();
  if (s.playerOrderPhase !== "READY_AT_PICKUP") return false;
  useCafeSim.setState({
    playerOrderPhase: "HOLDING",
    playerSipsLeft: 3,
  });
  showCafeNotice(
    `☕ Holding ${s.playerDrinkName} · Press F to sip · Grab a straw at Condiments or sit at a table!`,
    6500,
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
    playerSipsLeft: 0,
  });
  showCafeNotice(
    "♻️ Cup recycled! +10 XP · Ready for another coffee anytime.",
    4500,
  );
  return true;
}

export function resetCafeSimulation() {
  window.clearTimeout(brewTimer);
  window.clearTimeout(noticeTimer);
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
    serverPhase: "IDLE_PATROL",
    serverCarryingTray: false,
    tableSeatId: null,
    tableOrder: null,
    tableServed: false,
    tableDrinkSips: 0,
    tableFoodBites: 0,
    tableSipPulse: 0,
    tableEatPulse: 0,
    playerOrderPhase: "NONE",
    playerDrinkName: "",
    playerHasStraw: false,
    playerSipsLeft: 0,
    notice: "",
    liveCaption: null,
  });
}
