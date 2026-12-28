import { create } from "zustand";
import catalogData from "./catalogData.json";

export interface TgddProduct {
  id: string;

  sku: string;

  name: string;

  brand: string;

  model: string;

  department: "Smartphones" | "Laptops & Tablets" | "Accessories";

  zone: string;

  simulatedPrice: number;

  colors: string[];

  storage: string;

  ram: string;

  battery: string;

  camera: string;

  warranty: string;

  inStock: boolean;

  vi: string;

  sampleSentence: string;
}

export const tgddCatalog: TgddProduct[] = catalogData as TgddProduct[];

export interface TgddMission {
  id: string;

  title: string;

  description: string;

  xpReward: number;
}

export const TGDD_MISSIONS: TgddMission[] = [
  {
    id: "buy-smartphone",
    title: "Buy a New Smartphone",
    description: "Inspect a smartphone, add it to cart, and complete checkout.",
    xpReward: 60,
  },
  {
    id: "compare-phones",
    title: "Compare Two Phone Models",
    description:
      "Select two smartphones to compare their camera, battery, and price.",
    xpReward: 40,
  },
  {
    id: "find-laptop-budget",
    title: "Find a Laptop Within Budget",
    description:
      "Ask the Laptop Specialist for a laptop recommendation with a budget.",
    xpReward: 45,
  },
  {
    id: "purchase-charger",
    title: "Purchase a Charger",
    description: "Buy the 65W GaN Fast Charger & USB-C Cable at Checkout.",
    xpReward: 35,
  },
  {
    id: "ask-warranty",
    title: "Ask About Warranty Coverage",
    description:
      "Consult Customer Service or a Specialist about official warranty.",
    xpReward: 35,
  },
  {
    id: "return-defective",
    title: "Return a Defective Phone",
    description:
      "Practice requesting a product return or replacement at Customer Service.",
    xpReward: 45,
  },
  {
    id: "tech-support",
    title: "Request Technical Support",
    description: "Ask Technical Support for help diagnosing a device issue.",
    xpReward: 40,
  },
  {
    id: "installment-consult",
    title: "Installment Payment Consultation",
    description: "Ask about 0% installment payment plans or trade-in options.",
    xpReward: 40,
  },
];

export type TgddRoleCode =
  | "STORE_MANAGER"
  | "SALES_CONSULTANT"
  | "SMARTPHONE_SPECIALIST"
  | "LAPTOP_SPECIALIST"
  | "ACCESSORIES_SPECIALIST"
  | "TECHNICAL_SUPPORT"
  | "CUSTOMER_SERVICE"
  | "CASHIER"
  | "SECURITY_GUARD";

export interface TgddEmployee {
  id: string;

  roleCode: TgddRoleCode;

  roleTitle: string;

  name: string;

  workstation: string;

  x: number;

  z: number;

  yaw: number;

  shirtColor: string;

  schedule: string;

  waypoints: [number, number][];

  greeting: string;
}

/**
 * 9 Uniformed The Gioi Di Dong employees aligned with backend NpcRole / NpcEmployee / NpcWaypoint schema.
 * Showroom interior footprint: X in [-10, +10] (20m wide), Z in [-30, 0] (30m deep).
 */
export const tgddEmployees: TgddEmployee[] = [
  {
    id: "tgdd-security",
    roleCode: "SECURITY_GUARD",
    roleTitle: "Security Guard",
    name: "Minh Duc",
    workstation: "Main Entrance",
    x: -2.4,
    z: -2.0,
    yaw: 0.45,
    shirtColor: "#1E293B",
    schedule: "08:00-22:00",
    waypoints: [
      [-2.4, -2.0],
      [-2.4, -4.0],
    ],
    greeting:
      "Welcome to The Gioi Di Dong! Smartphones are on your left, Laptops on your right, and Customer Service is at the back.",
  },
  {
    id: "tgdd-manager",
    roleCode: "STORE_MANAGER",
    roleTitle: "Store Manager",
    name: "Hoang Nam",
    workstation: "Central Showroom Aisle",
    x: 0.0,
    z: -9.5,
    yaw: 0,
    shirtColor: "#111214",
    schedule: "08:30-21:30",
    waypoints: [
      [0.0, -9.5],
      [0.0, -14.5],
    ],
    greeting:
      "Hello! I'm Hoang Nam, Store Manager. How can our team assist you today? Feel free to explore any department.",
  },
  {
    id: "tgdd-sales",
    roleCode: "SALES_CONSULTANT",
    roleTitle: "Sales Consultant",
    name: "Lan Anh",
    workstation: "Apple & Flagship Zone",
    x: -4.8,
    z: -6.2,
    yaw: 1.57,
    shirtColor: "#FFD400",
    schedule: "08:00-17:00",
    waypoints: [
      [-4.8, -6.2],
      [-4.8, -8.5],
    ],
    greeting:
      "Hi! Looking for a new smartphone or special offer? Tell me your budget and I'll recommend the best model.",
  },
  {
    id: "tgdd-smartphone",
    roleCode: "SMARTPHONE_SPECIALIST",
    roleTitle: "Smartphone Specialist",
    name: "Quoc Bao",
    workstation: "Samsung, OPPO & Xiaomi Tables",
    x: -4.8,
    z: -13.6,
    yaw: 1.57,
    shirtColor: "#FFD400",
    schedule: "09:00-21:00",
    waypoints: [
      [-4.8, -13.6],
      [-4.8, -16.2],
    ],
    greeting:
      "Welcome to the Smartphone Department! Would you like to compare iPhone, Samsung Galaxy, OPPO, Xiaomi, Vivo, or Realme?",
  },
  {
    id: "tgdd-laptop",
    roleCode: "LAPTOP_SPECIALIST",
    roleTitle: "Laptop Specialist",
    name: "Thu Ha",
    workstation: "Laptop & Tablet Department",
    x: 4.8,
    z: -10.0,
    yaw: -1.57,
    shirtColor: "#FFD400",
    schedule: "09:00-21:00",
    waypoints: [
      [4.8, -10.0],
      [4.8, -14.0],
    ],
    greeting:
      "Hi there! Are you shopping for a MacBook, a Windows ultrabook, a gaming laptop, or a tablet like iPad or Galaxy Tab?",
  },
  {
    id: "tgdd-accessories",
    roleCode: "ACCESSORIES_SPECIALIST",
    roleTitle: "Accessories Specialist",
    name: "Gia Huy",
    workstation: "Accessories Wall & Audio Zone",
    x: 8.1,
    z: -18.8,
    yaw: -1.57,
    shirtColor: "#FFD400",
    schedule: "08:30-21:30",
    waypoints: [
      [8.1, -18.8],
      [8.1, -15.5],
    ],
    greeting:
      "Welcome to Accessories! We have wireless earbuds, headphones, smartwatches, 65W GaN chargers, power banks, cases, and storage.",
  },
  {
    id: "tgdd-customer-service",
    roleCode: "CUSTOMER_SERVICE",
    roleTitle: "Customer Service",
    name: "Ngoc Linh",
    workstation: "Customer Service & Warranty Desk",
    x: -5.4,
    z: -26.8,
    yaw: 0,
    shirtColor: "#111214",
    schedule: "08:00-22:00",
    waypoints: [[-5.4, -26.8]],
    greeting:
      "Hello! Welcome to Customer Service. I can help with Warranty Service, Product Returns, Trade-in Program, or 0% Installment Plans.",
  },
  {
    id: "tgdd-tech-support",
    roleCode: "TECHNICAL_SUPPORT",
    roleTitle: "Technical Support",
    name: "Tuan Kiet",
    workstation: "Repair & Technical Support Counter",
    x: -1.6,
    z: -26.8,
    yaw: 0,
    shirtColor: "#111214",
    schedule: "08:30-21:30",
    waypoints: [[-1.6, -26.8]],
    greeting:
      "Hi! I'm Tuan Kiet from Technical Support. Are you having an issue with your phone, laptop, battery, or software?",
  },
  {
    id: "tgdd-cashier",
    roleCode: "CASHIER",
    roleTitle: "Cashier",
    name: "Khanh Vy",
    workstation: "Checkout Counter",
    x: 5.2,
    z: -26.8,
    yaw: 0,
    shirtColor: "#FFD400",
    schedule: "08:00-22:00",
    waypoints: [[5.2, -26.8]],
    greeting:
      "Ready to check out? We accept simulated Cash, Card, and QR Payment—and every purchase comes with a receipt and warranty!",
  },
];

export interface TgddInteractiveAnchor {
  id: string;

  label: string;

  x: number;

  z: number;

  radius: number;

  kind: "product" | "employee" | "checkout" | "service";

  productIds?: string[];

  employeeId?: string;
}

export const tgddAnchors: TgddInteractiveAnchor[] = [
  // Smartphone Department (Left side, X = -5.6)
  {
    id: "table-apple-iphone",
    label: "Inspect Apple iPhone",
    x: -5.6,
    z: -7.2,
    radius: 2.3,
    kind: "product",
    productIds: ["iphone-16-pro"],
  },
  {
    id: "table-samsung-galaxy",
    label: "Inspect Samsung Galaxy",
    x: -5.6,
    z: -12.0,
    radius: 2.3,
    kind: "product",
    productIds: ["galaxy-s25-ultra"],
  },
  {
    id: "table-oppo-xiaomi",
    label: "Inspect OPPO & Xiaomi Smartphones",
    x: -5.6,
    z: -16.8,
    radius: 2.3,
    kind: "product",
    productIds: ["oppo-find-x8", "xiaomi-15"],
  },
  {
    id: "table-vivo-realme",
    label: "Inspect Vivo & Realme Smartphones",
    x: -5.6,
    z: -21.2,
    radius: 2.3,
    kind: "product",
    productIds: ["vivo-v40", "realme-gt6"],
  },
  // Laptop & Tablet Department (Right side, X = +5.6)
  {
    id: "table-apple-macbook",
    label: "Inspect Apple MacBook & iPad",
    x: 5.6,
    z: -7.2,
    radius: 2.3,
    kind: "product",
    productIds: ["macbook-air-m3", "ipad-air-m2"],
  },
  {
    id: "table-windows-laptops",
    label: "Inspect ASUS, Dell & HP Laptops",
    x: 5.6,
    z: -12.0,
    radius: 2.3,
    kind: "product",
    productIds: ["asus-zenbook-14", "dell-xps-13", "hp-pavilion-15"],
  },
  {
    id: "table-gaming-tablets",
    label: "Inspect Lenovo Gaming, Acer & Galaxy Tab",
    x: 5.6,
    z: -16.8,
    radius: 2.3,
    kind: "product",
    productIds: ["lenovo-legion-5", "acer-swift-go", "galaxy-tab-s10"],
  },
  // Accessories Department (Right wall & back-right island)
  {
    id: "shelf-audio-wearables",
    label: "Inspect Earbuds, Headphones & Smartwatches",
    x: 5.6,
    z: -21.2,
    radius: 2.3,
    kind: "product",
    productIds: ["airpods-pro-2", "smartwatch-ultra", "bt-headphones-anc"],
  },
  {
    id: "shelf-power-accessories",
    label: "Inspect Chargers, Power Banks & Accessories",
    x: 8.6,
    z: -14.0,
    radius: 2.2,
    kind: "product",
    productIds: ["gan-charger-65w", "powerbank-20000", "accessories-bundle"],
  },
  // Customer Service & Technical Support (Back left, Z = -25.4)
  {
    id: "desk-customer-service",
    label: "Customer Service · Warranty & Trade-in",
    x: -5.4,
    z: -25.0,
    radius: 2.4,
    kind: "service",
    employeeId: "tgdd-customer-service",
  },
  {
    id: "desk-tech-support",
    label: "Technical Support & Repair Counter",
    x: -1.6,
    z: -25.0,
    radius: 2.2,
    kind: "service",
    employeeId: "tgdd-tech-support",
  },
  // Checkout Counters (Back right, Z = -25.4)
  {
    id: "desk-checkout",
    label: "Checkout · Cashier",
    x: 5.2,
    z: -25.0,
    radius: 2.6,
    kind: "checkout",
    employeeId: "tgdd-cashier",
  },
];

/**
 * Simplified AABB colliders [x0, z0, x1, z1] for the 20m x 30m showroom.
 * Matches display tables, accessories shelves, customer service desk, waiting benches, and checkout counters.
 */
export const TGDD_WALLS: [number, number, number, number][] = [
  // Left Smartphone Display Tables (4 tables, X in [-7.4, -3.8])
  [-7.4, -8.1, -3.8, -6.3],
  [-7.4, -12.9, -3.8, -11.1],
  [-7.4, -17.7, -3.8, -15.9],
  [-7.4, -22.1, -3.8, -20.3],
  // Right Laptop, Tablet & Audio Display Tables (4 tables, X in [3.8, 7.4])
  [3.8, -8.1, 7.4, -6.3],
  [3.8, -12.9, 7.4, -11.1],
  [3.8, -17.7, 7.4, -15.9],
  [3.8, -22.1, 7.4, -20.3],
  // Accessories Retail Wall Shelves (East wall X in [9.1, 10.0])
  [9.1, -22.8, 10.0, -5.6],
  // Smartphone Brand Feature Wall (West wall X in [-10.0, -9.1])
  [-10.0, -22.8, -9.1, -5.6],
  // Customer Service & Technical Support Counter (Back Left)
  [-8.2, -28.0, -0.4, -26.0],
  // Checkout Counter (Back Right)
  [2.2, -28.0, 8.4, -26.0],
  // Customer Waiting Benches (Center-back near service area)
  [-8.6, -24.6, -7.6, -22.8],
];

export const TGDD_SPAWN: [number, number] = [0, -1.8];
export const TGDD_EXIT: [number, number] = [0, -0.7];
export const TGDD_STAFF: [number, number] = [0, -9.5];
export const TGDD_TALK: [number, number] = [0, -8.2];

export function tgddAction(x: number, z: number): TgddInteractiveAnchor | null {
  let best: TgddInteractiveAnchor | null = null;
  let bestDist = Infinity;
  for (const a of tgddAnchors) {
    const d = Math.hypot(x - a.x, z - a.z);
    if (d <= a.radius && d < bestDist) {
      best = a;
      bestDist = d;
    }
  }
  if (best) return best;

  // Fallback: check proximity to any roaming employee NPC
  for (const emp of tgddEmployees) {
    const d = Math.hypot(x - emp.x, z - emp.z);
    if (d <= 2.1 && d < bestDist) {
      best = {
        id: "emp-" + emp.id,
        label: `Talk to ${emp.roleTitle} (${emp.name})`,
        x: emp.x,
        z: emp.z,
        radius: 2.1,
        kind: "employee",
        employeeId: emp.id,
      };
      bestDist = d;
    }
  }
  return best;
}

export interface TgddCartItem {
  productId: string;

  color: string;

  qty: number;
}

export interface TgddReceipt {
  id: string;

  timestamp: string;

  paymentMethod: "Cash" | "Card" | "Simulated QR";

  items: { name: string; color: string; qty: number; price: number }[];

  totalUsd: number;
}

export interface TgddChatMessage {
  sender: "customer" | "employee";

  speakerName: string;

  text: string;
}

export const useTgdd = create(() => ({
  panel: "" as "" | "inspect" | "compare" | "chat" | "checkout" | "missions",
  selectedProductId: "iphone-16-pro",
  selectedColor: "Desert Titanium",
  compareProductIds: ["iphone-16-pro", "galaxy-s25-ultra"] as [string, string],
  activeEmployeeId: "tgdd-sales",
  cart: [] as TgddCartItem[],
  purchasedReceipts: [] as TgddReceipt[],
  completedMissionIds: [] as string[],
  xpEarned: 0,
  showVietnamese: false,
  chatLog: [] as TgddChatMessage[],
}));

export function completeTgddMission(missionId: string) {
  const mission = TGDD_MISSIONS.find((m) => m.id === missionId);
  if (!mission) return;
  useTgdd.setState((s) => {
    if (s.completedMissionIds.includes(missionId)) return s;
    return {
      completedMissionIds: [...s.completedMissionIds, missionId],
      xpEarned: s.xpEarned + mission.xpReward,
    };
  });
}

/**
 * Dynamic catalog-aware English conversation responder for all 13 electronics retail scenarios.
 * Uses tgddCatalog data rather than fixed dialogue trees.
 */
export function generateTgddEmployeeReply(
  employee: TgddEmployee,
  userText: string,
): string {
  const q = userText.toLowerCase();

  // Extract budget number if mentioned (e.g., "500", "five hundred", "900")
  let budget: number | null = null;
  const numMatch = q.match(/\$?\s*(\d{2,4})/);
  if (numMatch) budget = Number(numMatch[1]);
  else if (q.includes("five hundred")) budget = 500;
  else if (q.includes("six hundred")) budget = 600;
  else if (q.includes("seven hundred")) budget = 700;
  else if (q.includes("eight hundred")) budget = 800;
  else if (q.includes("nine hundred")) budget = 900;
  else if (q.includes("thousand")) budget = 1000;

  if (q.includes("warranty") || q.includes("guarantee")) {
    completeTgddMission("ask-warranty");
    return `Every device at The Gioi Di Dong includes official simulated warranty coverage—12 months on Apple, Samsung, OPPO, Vivo, Realme, and Dell, and up to 18–24 months on Xiaomi 15, ASUS Zenbook, and Lenovo Legion 5. Would you like to check a specific model?`;
  }
  if (
    q.includes("return") ||
    q.includes("defect") ||
    q.includes("broken") ||
    q.includes("exchange")
  ) {
    completeTgddMission("return-defective");
    return `We're happy to help with Product Returns! In our educational simulation, defective devices can be exchanged 1-for-1 within 30 days at the Customer Service desk with your receipt. Could you describe the issue with your device?`;
  }
  if (
    q.includes("repair") ||
    q.includes("technical") ||
    q.includes("support") ||
    q.includes("overheat") ||
    q.includes("won't turn on")
  ) {
    completeTgddMission("tech-support");
    return `Our Technical Support team can run a free diagnostic check right here at the Repair Counter. Let's check battery health, charging port, and software updates first—which device model are you bringing in?`;
  }
  if (
    q.includes("installment") ||
    q.includes("monthly") ||
    q.includes("trade-in") ||
    q.includes("trade in")
  ) {
    completeTgddMission("installment-consult");
    return `We offer a simulated 0% Installment Payment plan over 6 or 12 months, plus a Trade-in Program where your old smartphone can discount a new model. Which phone or laptop would you like to calculate monthly payments for?`;
  }
  if (q.includes("compare") || q.includes("versus") || q.includes(" vs ")) {
    completeTgddMission("compare-phones");
    const iphone = tgddCatalog.find((p) => p.id === "iphone-16-pro")!;
    const galaxy = tgddCatalog.find((p) => p.id === "galaxy-s25-ultra")!;
    return `Great comparison! The ${iphone.name} ($${iphone.simulatedPrice} sim) has a ${iphone.camera} and compact Titanium build, while the ${galaxy.name} ($${galaxy.simulatedPrice} sim) offers a ${galaxy.camera} and larger ${galaxy.battery}. You can also click "Compare" on any product card to view specs side by side!`;
  }
  if (
    q.includes("laptop") ||
    q.includes("macbook") ||
    q.includes("gaming") ||
    q.includes("student")
  ) {
    if (budget !== null) completeTgddMission("find-laptop-budget");
    const laptops = tgddCatalog.filter(
      (p) =>
        p.department === "Laptops & Tablets" &&
        !p.name.includes("iPad") &&
        !p.name.includes("Tab") &&
        (budget === null || p.simulatedPrice <= budget + 50),
    );
    if (laptops.length > 0) {
      const picks = laptops
        .slice(0, 3)
        .map(
          (l) => `${l.name} ($${l.simulatedPrice} sim, ${l.ram}, ${l.storage})`,
        )
        .join("; ");
      return `For laptops${budget ? ` around $${budget}` : ""}, I recommend: ${picks}. Would you prefer macOS or Windows?`;
    }
    return `Our laptops start at $679 (simulated) with the HP Pavilion 15 (16 GB RAM, 512 GB SSD). Would you like to inspect it or check 0% installment options?`;
  }
  if (
    q.includes("charger") ||
    q.includes("power bank") ||
    q.includes("earbud") ||
    q.includes("headphone") ||
    q.includes("watch") ||
    q.includes("accessor")
  ) {
    const accs = tgddCatalog
      .filter((p) => p.department === "Accessories")
      .slice(0, 3)
      .map((a) => `${a.name} ($${a.simulatedPrice} sim)`)
      .join(", ");
    return `In our Accessories department we stock ${accs}, plus phone cases, screen protectors, mice, keyboards, and USB drives. Which accessory do you need?`;
  }
  if (
    q.includes("phone") ||
    q.includes("smartphone") ||
    q.includes("android") ||
    q.includes("iphone") ||
    q.includes("camera") ||
    q.includes("battery") ||
    budget !== null
  ) {
    const isAndroid =
      q.includes("android") ||
      q.includes("samsung") ||
      q.includes("oppo") ||
      q.includes("xiaomi") ||
      q.includes("vivo") ||
      q.includes("realme");
    const phones = tgddCatalog.filter(
      (p) =>
        p.department === "Smartphones" &&
        (!isAndroid || p.brand !== "Apple") &&
        (budget === null || p.simulatedPrice <= budget + 80),
    );
    const list = (
      phones.length > 0
        ? phones
        : tgddCatalog.filter((p) => p.department === "Smartphones")
    )
      .slice(0, 3)
      .map(
        (p) =>
          `${p.name} ($${p.simulatedPrice} sim · ${p.camera} · ${p.battery})`,
      )
      .join(" | ");
    return `Sure! Based on your preferences${budget ? ` (budget ~$${budget})` : ""}, here are our top simulated matches: ${list}. Would you like to check available colors or storage capacity?`;
  }
  if (q.includes("discount") || q.includes("offer") || q.includes("price")) {
    return `All prices shown are simulated educational prices! We currently feature simulated 0% installment plans and trade-in discounts across Smartphones, Laptops, and Accessories. Which model's price would you like to check?`;
  }
  if (q.includes("color") || q.includes("storage")) {
    return `Most of our flagship smartphones come in 256 GB storage with multiple finishes like Titanium Gray, Desert Titanium, Mint Green, and Obsidian Black. Press [E] at any display table to pick your preferred color!`;
  }

  return `${employee.greeting} You can ask me about budgets, comparing two models, battery life, camera specs, 0% installment payment, trade-in, or warranty service!`;
}
