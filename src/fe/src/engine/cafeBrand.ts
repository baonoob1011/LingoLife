export type CoffeeSize = "Tall" | "Grande" | "Venti";

export interface BrandMenuItem {
  id: string;

  name: string;

  category:
    | "HOT COFFEE"
    | "COLD COFFEE"
    | "FRAPPUCCINO"
    | "TEA & REFRESHERS"
    | "FOOD & BAKERY";

  price: number;

  defaultIced?: boolean;
}

/**
 * Centralized coffee shop brand configuration shared across exterior signage,
 * interior decor, menu boards, product packaging, barista uniforms, and dialogue.
 * Internal building/room ID ("cafe") stays unchanged for DB and routing compatibility.
 */
export const CAFE_BRAND = {
  brandId: "starbucks",
  buildingId: "cafe",
  displayName: "Starbucks Coffee",
  shortName: "STARBUCKS",
  tagline: "FRESHLY BREWED COFFEE · MAPLE ST.",
  wifiNetwork: "StarbucksGuest",
  wifiPassword: "coffee2026",
  assets: {
    logoPng: "/assets/brands/starbucks/logo/siren-1024.png",
    logoSvg: "/assets/brands/starbucks/logo/siren.svg",
    fallbackLogoSvg: "/assets/brands/starbucks/logo/fallback-emblem.svg",
  },
  colors: {
    primary: "#00754A",
    darkGreen: "#1E3932",
    cream: "#F7F3EA",
    gold: "#D8AA60",
    matteBlack: "#1A1E1D",
    wood: "#AB774C",
    white: "#FFFFFF",
  },
  signage: {
    mainHeaderTitle: "STARBUCKS COFFEE",
    mainHeaderSubtitle: "FRESHLY BREWED · MAPLE ST.",
    orderHere: "ORDER HERE",
    orderSub: "TALL · GRANDE · VENTI",
    pickup: "PICK UP",
    mobilePickup: "MOBILE ORDER PICKUP",
    condimentStation: "CONDIMENT STATION",
    condimentSub: "STRAWS · NAPKINS · SUGAR",
    returnTray: "PLEASE RETURN YOUR TRAY",
    coffeeOfDay: "COFFEE OF THE DAY",
    enjoyCoffee: "ENJOY YOUR COFFEE",
    freeWifi: "FREE WI-FI",
    restroom: "RESTROOM →",
    employeesOnly: "EMPLOYEES ONLY",
  },
  uniform: {
    apronColor: "#00754A",
    apronStrapColor: "#1E3932",
    shirtColor: "#1C201F",
    nameTagColor: "#111615",
  },
  sizes: [
    { name: "Tall" as CoffeeSize, delta: -0.5 },
    { name: "Grande" as CoffeeSize, delta: 0 },
    { name: "Venti" as CoffeeSize, delta: 0.75 },
  ],
  menu: [
    // HOT COFFEE
    {
      id: "americano",
      name: "Caffè Americano",
      category: "HOT COFFEE",
      price: 3.75,
      defaultIced: false,
    },
    {
      id: "latte",
      name: "Caffè Latte",
      category: "HOT COFFEE",
      price: 4.75,
      defaultIced: false,
    },
    {
      id: "cappuccino",
      name: "Cappuccino",
      category: "HOT COFFEE",
      price: 4.5,
      defaultIced: false,
    },
    {
      id: "macchiato",
      name: "Caramel Macchiato",
      category: "HOT COFFEE",
      price: 5.25,
      defaultIced: false,
    },
    {
      id: "flatwhite",
      name: "Flat White",
      category: "HOT COFFEE",
      price: 4.95,
      defaultIced: false,
    },
    // COLD COFFEE
    {
      id: "iced-americano",
      name: "Iced Americano",
      category: "COLD COFFEE",
      price: 3.95,
      defaultIced: true,
    },
    {
      id: "iced-latte",
      name: "Iced Caffè Latte",
      category: "COLD COFFEE",
      price: 4.95,
      defaultIced: true,
    },
    {
      id: "coldbrew",
      name: "Cold Brew",
      category: "COLD COFFEE",
      price: 4.25,
      defaultIced: true,
    },
    {
      id: "iced-macchiato",
      name: "Iced Caramel Macchiato",
      category: "COLD COFFEE",
      price: 5.45,
      defaultIced: true,
    },
    // FRAPPUCCINO
    {
      id: "caramel-frap",
      name: "Caramel Frappuccino",
      category: "FRAPPUCCINO",
      price: 5.75,
      defaultIced: true,
    },
    {
      id: "mocha-frap",
      name: "Mocha Frappuccino",
      category: "FRAPPUCCINO",
      price: 5.75,
      defaultIced: true,
    },
    {
      id: "javachip-frap",
      name: "Java Chip Frappuccino",
      category: "FRAPPUCCINO",
      price: 5.95,
      defaultIced: true,
    },
    // TEA & REFRESHERS
    {
      id: "matcha",
      name: "Matcha Latte",
      category: "TEA & REFRESHERS",
      price: 5.25,
      defaultIced: true,
    },
    {
      id: "chai",
      name: "Chai Tea Latte",
      category: "TEA & REFRESHERS",
      price: 4.95,
      defaultIced: false,
    },
    {
      id: "refresher",
      name: "Strawberry Açaí Refresher",
      category: "TEA & REFRESHERS",
      price: 4.75,
      defaultIced: true,
    },
    // FOOD & BAKERY
    {
      id: "croissant",
      name: "Butter Croissant",
      category: "FOOD & BAKERY",
      price: 3.75,
    },
    {
      id: "choc-croissant",
      name: "Chocolate Croissant",
      category: "FOOD & BAKERY",
      price: 4.25,
    },
    {
      id: "muffin",
      name: "Blueberry Muffin",
      category: "FOOD & BAKERY",
      price: 3.95,
    },
    { id: "sandwich", name: "Sandwich", category: "FOOD & BAKERY", price: 7.5 },
    { id: "cake", name: "Cheesecake", category: "FOOD & BAKERY", price: 5.75 },
  ] as BrandMenuItem[],
  dialogue: {
    welcomeMorningEn:
      "Good morning! Welcome to Starbucks! What can I get started for you?",
    welcomeMorningVi:
      "Chào buổi sáng! Chào mừng bạn đến Starbucks! Mình có thể pha gì cho bạn hôm nay?",
    welcomeAfternoonEn:
      "Good afternoon! Welcome to Starbucks! What can I get started for you?",
    welcomeAfternoonVi:
      "Chào buổi chiều! Chào mừng đến Starbucks! Bạn muốn gọi đồ uống gì nào?",
    welcomeEveningEn:
      "Good evening! Welcome to Starbucks! What can I get started for you?",
    welcomeEveningVi:
      "Chào buổi tối! Chào mừng đến Starbucks! Bạn muốn dùng gì tối nay?",
    serverGreetingEn:
      "Hi there! Welcome to Starbucks Coffee. Press E whenever you'd like to order drinks or pastries!",
    serverGreetingVi:
      "Chào bạn! Chào mừng đến Starbucks Coffee. Bấm E bất cứ lúc nào để gọi nước hay bánh tại bàn nhé!",
  },
} as const;
