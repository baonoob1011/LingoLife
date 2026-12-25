import { current } from "../../engine/city";
import { registry } from "../../engine/buildings";
import {
  CHURCH_PRECINCT_BOUNDS,
  EUROPEAN_PARK_BOUNDS,
} from "../../engine/southExtension";
import { coffeeScenarios } from "../city/lessons";

export type ServiceIconKind =
  | "coffee"
  | "restaurant"
  | "bakery"
  | "supermarket"
  | "clothing"
  | "shoe"
  | "bookstore"
  | "jewelry"
  | "hospital"
  | "pharmacy"
  | "bank"
  | "police"
  | "school"
  | "hotel"
  | "gym"
  | "cinema"
  | "bus"
  | "airport"
  | "park"
  | "gas"
  | "other";

export interface MapLocation {
  id: string;
  name: string;
  category: ServiceIconKind;
  categoryLabel: string;
  district: string;
  street: string;
  x: number;
  z: number;
  openingHours: string;
  npcs: string[];
  difficulty: string;
  scenarios: string[];
  vocabulary: string[];
  searchText: string;
  outdoor?: boolean;
}

const ICON_BY_ID: Record<string, { kind: ServiceIconKind; label: string }> = {
  cafe: { kind: "coffee", label: "Coffee Shop" },
  diner: { kind: "restaurant", label: "Restaurant" },
  "fast-food": { kind: "restaurant", label: "Jollibee" },
  "pizza-house": { kind: "restaurant", label: "Pizza Restaurant" },
  "ice-cream-shop": { kind: "coffee", label: "MIXUE" },
  bakery: { kind: "bakery", label: "Tous les Jours" },
  market: { kind: "supermarket", label: "Convenience Store" },
  "convenience-store": { kind: "supermarket", label: "Convenience Store" },
  "clothing-store": { kind: "clothing", label: "Clothing Store" },
  "shoe-store": { kind: "shoe", label: "Shoe Store" },
  bookstore: { kind: "bookstore", label: "Bookstore" },
  library: { kind: "bookstore", label: "FPT University Library" },
  "medical-clinic": { kind: "jewelry", label: "Jewelry Store" },
  "dental-clinic": { kind: "hospital", label: "Vinmec International Clinic" },
  pharmacy: { kind: "pharmacy", label: "Pharmacy" },
  "union-bank": { kind: "bank", label: "Bank" },
  "police-station": { kind: "police", label: "Police Station" },
  school: { kind: "school", label: "Testing Center" },
  hotel: { kind: "hotel", label: "Hilton Hotel" },
  home: { kind: "hotel", label: "Home" },
  gym: { kind: "gym", label: "CITIGYM" },
  "flower-shop": { kind: "other", label: "Photoism" },
  "pet-shop": { kind: "other", label: "Electronics Store — The Gioi Di Dong" },
  "gift-shop": { kind: "other", label: "Electronics Store — FPT Shop" },
  cinema: { kind: "cinema", label: "Cinema" },
  "bus-stop": { kind: "bus", label: "Bus Station" },
  "taxi-stand": { kind: "bus", label: "Xanh SM Taxi Station" },
  "public-park": { kind: "park", label: "Park" },
  "gas-station": { kind: "gas", label: "Gas Station" },
  "auto-repair": { kind: "gas", label: "Motorcycle Dealership" },
};

const LEARNING_BY_CATEGORY: Record<
  ServiceIconKind,
  { difficulty: string; scenarios: string[]; vocabulary: string[] }
> = {
  coffee: {
    difficulty: "A1–C1",
    scenarios: [
      "Ordering coffee & drinks",
      "Asking about prices & milk options",
      "Changing an order or requesting a remake",
      "Making small talk with the barista",
    ],
    vocabulary: ["latte", "iced", "oat milk", "for here", "to go", "receipt"],
  },
  restaurant: {
    difficulty: "A1–B2",
    scenarios: [
      "Asking for a table & reading the menu",
      "Ordering food & dietary preferences",
      "Asking for the bill & tipping",
    ],
    vocabulary: ["menu", "appetizer", "allergy", "medium rare", "check", "tip"],
  },
  bakery: {
    difficulty: "A1–B1",
    scenarios: [
      "Choosing freshly baked pastries",
      "Asking about ingredients & allergens",
      "Paying & asking for a box to go",
    ],
    vocabulary: ["croissant", "sourdough", "fresh", "dozen", "warm", "bag"],
  },
  supermarket: {
    difficulty: "A1–B1",
    scenarios: [
      "Finding products in aisles",
      "Comparing prices & discounts",
      "Checking out with cash or card",
    ],
    vocabulary: ["aisle", "produce", "cart", "discount", "checkout", "change"],
  },
  clothing: {
    difficulty: "A2–B2",
    scenarios: [
      "Asking for sizes & colors",
      "Using the fitting room",
      "Exchanging or returning an item",
    ],
    vocabulary: ["fitting room", "medium", "try on", "exchange", "refund"],
  },
  shoe: {
    difficulty: "A2–B1",
    scenarios: [
      "Asking for your shoe size",
      "Checking comfort & durability",
      "Completing purchase at the counter",
    ],
    vocabulary: ["sneakers", "size", "comfortable", "pair", "in stock"],
  },
  bookstore: {
    difficulty: "A2–B2",
    scenarios: [
      "Asking for book recommendations",
      "Checking genres or borrowing books",
      "Discussing favorite authors",
    ],
    vocabulary: [
      "bestseller",
      "fiction",
      "paperback",
      "library card",
      "due date",
    ],
  },
  jewelry: {
    difficulty: "A2–B2",
    scenarios: [
      "Asking about jewelry materials and designs",
      "Comparing collections and prices",
      "Choosing a gift and asking about packaging",
    ],
    vocabulary: ["jewelry", "gold", "diamond", "ring", "necklace", "gift box"],
  },
  hospital: {
    difficulty: "B1–C1",
    scenarios: [
      "Checking in at reception",
      "Describing symptoms clearly",
      "Booking a follow-up appointment",
    ],
    vocabulary: [
      "appointment",
      "symptoms",
      "checkup",
      "insurance",
      "waiting room",
    ],
  },
  pharmacy: {
    difficulty: "A2–B2",
    scenarios: [
      "Picking up a prescription",
      "Asking about dosage & side effects",
      "Finding over-the-counter relief",
    ],
    vocabulary: [
      "prescription",
      "dosage",
      "twice daily",
      "side effects",
      "refill",
    ],
  },
  bank: {
    difficulty: "B1–C1",
    scenarios: [
      "Opening a checking account",
      "Exchanging currency or transferring funds",
      "Reporting a card issue",
    ],
    vocabulary: ["account", "balance", "transfer", "exchange rate", "PIN"],
  },
  police: {
    difficulty: "B1–C1",
    scenarios: [
      "Reporting a lost item",
      "Asking for safe directions",
      "Filing a basic incident report",
    ],
    vocabulary: [
      "lost property",
      "report",
      "description",
      "emergency",
      "address",
    ],
  },
  school: {
    difficulty: "A1–C1",
    scenarios: [
      "Enrolling in an English class",
      "Asking the teacher for clarification",
      "Practicing classroom presentations",
    ],
    vocabulary: ["course", "schedule", "homework", "pronunciation", "feedback"],
  },
  hotel: {
    difficulty: "A2–B2",
    scenarios: [
      "Checking in & confirming a reservation",
      "Requesting extra amenities or late checkout",
      "Asking reception for local recommendations",
    ],
    vocabulary: [
      "reservation",
      "key card",
      "check-in",
      "breakfast",
      "checkout",
    ],
  },
  gym: {
    difficulty: "A2–B1",
    scenarios: [
      "Asking about gym memberships",
      "Booking a trainer or fitness class",
      "Asking how to use equipment",
    ],
    vocabulary: ["membership", "locker", "treadmill", "warm-up", "trainer"],
  },
  cinema: {
    difficulty: "A1–B1",
    scenarios: [
      "Buying movie tickets & choosing seats",
      "Ordering popcorn & drinks",
      "Talking about movie genres",
    ],
    vocabulary: ["showtime", "aisle seat", "subtitles", "ticket", "popcorn"],
  },
  bus: {
    difficulty: "A1–B2",
    scenarios: [
      "Asking which bus goes downtown",
      "Buying a ticket or pass",
      "Asking when the next bus arrives",
    ],
    vocabulary: ["route", "schedule", "transfer", "fare", "stop", "platform"],
  },
  airport: {
    difficulty: "B1–C1",
    scenarios: [
      "Checking in luggage & getting a boarding pass",
      "Finding the departure gate",
      "Speaking at immigration & customs",
    ],
    vocabulary: ["boarding pass", "gate", "luggage", "departure", "customs"],
  },
  park: {
    difficulty: "A1–B1",
    scenarios: [
      "Making friendly small talk with neighbors",
      "Talking about the weather & hobbies",
      "Asking for walking directions",
    ],
    vocabulary: ["bench", "trail", "sunny", "picnic", "neighborhood"],
  },
  gas: {
    difficulty: "A2–B2",
    scenarios: [
      "Paying for fuel at the counter",
      "Explaining a car issue to the mechanic",
      "Asking for a repair estimate",
    ],
    vocabulary: ["fuel", "pump", "tire pressure", "estimate", "oil change"],
  },
  other: {
    difficulty: "A1–B2",
    scenarios: [
      "Greeting staff & asking for assistance",
      "Asking about prices & service hours",
      "Completing an everyday errand",
    ],
    vocabulary: ["service", "price", "open", "help", "receipt"],
  },
};

export const mapLocations: MapLocation[] = registry.map((b) => {
  const [x, z] = b.entrancePortal;
  const cell = current(x, z);
  const district = cell?.district ?? "Maple Street";
  const street =
    Math.abs(z) < 16
      ? "Maple Street"
      : z < 0
        ? "North Avenue"
        : "South Boulevard";
  const mapped = ICON_BY_ID[b.buildingId] ?? {
    kind: "other" as ServiceIconKind,
    label: b.site?.role ?? "Local Service",
  };
  const learning = LEARNING_BY_CATEGORY[mapped.kind];
  const scenarios =
    b.buildingId === "cafe"
      ? [
          ...learning.scenarios,
          ...coffeeScenarios.slice(0, 3).map((s) => s.title),
        ]
      : learning.scenarios;
  const npcs = b.npcDefinitions.map((n) => n.role);

  return {
    id: b.buildingId,
    name: b.name,
    category: mapped.kind,
    categoryLabel: mapped.label,
    district,
    street,
    x,
    z,
    openingHours: b.openingHours,
    npcs,
    difficulty: learning.difficulty,
    scenarios,
    vocabulary: learning.vocabulary,
    searchText: [
      b.name,
      b.buildingId,
      mapped.kind,
      mapped.label,
      district,
      street,
      ...npcs,
      ...scenarios,
      ...learning.vocabulary,
    ]
      .join(" ")
      .toLowerCase(),
  };
});

const SOUTH_DISTRICT_LANDMARKS: MapLocation[] = [
  {
    id: "jardin-royal-park",
    name: "Jardin Royal Park",
    category: "park",
    categoryLabel: "European Royal Park",
    district: "South District",
    street: "South Boulevard",
    x: EUROPEAN_PARK_BOUNDS.minX,
    z: EUROPEAN_PARK_BOUNDS.centerZ,
    openingHours: "Open 24h",
    npcs: [],
    difficulty: LEARNING_BY_CATEGORY.park.difficulty,
    scenarios: [
      "Strolling around Swan Lake & Venetian Bridge",
      "Exploring the Versailles Rose Garden",
      ...LEARNING_BY_CATEGORY.park.scenarios,
    ],
    vocabulary: ["swan", "koi", "fountain", "rose garden", "bridge", "bench"],
    searchText:
      "jardin royal park european royal park swan lake rose garden koi lotus south district south boulevard",
    outdoor: true,
  },
  {
    id: "la-victoire-monument",
    name: "La Victoire Monument",
    category: "park",
    categoryLabel: "Royal Park Monument",
    district: "South District",
    street: "La Victoire Plaza",
    x: EUROPEAN_PARK_BOUNDS.centerX,
    z: EUROPEAN_PARK_BOUNDS.orangerieZ - 2.9,
    openingHours: "Open 24h",
    npcs: [],
    difficulty: LEARNING_BY_CATEGORY.park.difficulty,
    scenarios: [
      "Describing monuments & European architecture",
      "Taking photos & asking for directions in a park",
    ],
    vocabulary: ["monument", "statue", "colonnade", "plaza", "sculpture"],
    searchText:
      "la victoire monument statue colonnade exedra jardin royal park south district plaza",
    outdoor: true,
  },
  {
    id: "st-maple-cathedral",
    name: "St. Maple Cathedral",
    category: "other",
    categoryLabel: "Gothic Cathedral",
    district: "South District",
    street: "Cathedral Precinct",
    x: CHURCH_PRECINCT_BOUNDS.maxX,
    z: CHURCH_PRECINCT_BOUNDS.centerZ,
    openingHours: "06:00–22:00",
    npcs: [],
    difficulty: "A2–B2",
    scenarios: [
      "Talking about architecture & historic landmarks",
      "Visiting the seasonal Christmas market walk",
    ],
    vocabulary: ["cathedral", "spire", "fountain", "courtyard", "arch"],
    searchText:
      "st maple cathedral church gothic christmas market south district cathedral precinct",
    outdoor: true,
  },
];

mapLocations.push(...SOUTH_DISTRICT_LANDMARKS);

export const mapDistricts = [
  ...new Set(mapLocations.map((l) => l.district)),
].sort();

export const mapCategories: Array<{ kind: ServiceIconKind; label: string }> = [
  { kind: "coffee", label: "Coffee" },
  { kind: "restaurant", label: "Dining" },
  { kind: "bakery", label: "Bakery" },
  { kind: "supermarket", label: "Market" },
  { kind: "clothing", label: "Clothing" },
  { kind: "shoe", label: "Shoes" },
  { kind: "bookstore", label: "Books" },
  { kind: "jewelry", label: "Jewelry" },
  { kind: "hospital", label: "Medical" },
  { kind: "pharmacy", label: "Pharmacy" },
  { kind: "bank", label: "Bank" },
  { kind: "police", label: "Police" },
  { kind: "school", label: "School" },
  { kind: "hotel", label: "Hotel" },
  { kind: "gym", label: "Gym" },
  { kind: "cinema", label: "Cinema" },
  { kind: "bus", label: "Transit" },
  { kind: "park", label: "Park" },
  { kind: "gas", label: "Auto & Gas" },
];

export function findMapLocation(id: string | null): MapLocation | undefined {
  if (!id) return undefined;
  return mapLocations.find((l) => l.id === id);
}
