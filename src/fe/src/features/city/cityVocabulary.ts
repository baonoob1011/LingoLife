const CITY_BUILDING_OBJECT_CODES: Record<string, string> = {
  cafe: "CITY_COFFEE_SHOP",
  bakery: "CITY_BAKERY",
  "fast-food": "CITY_FAST_FOOD",
  "pizza-house": "CITY_PIZZA_SHOP",
  "ice-cream-shop": "CITY_ICE_CREAM_SHOP",
  "convenience-store": "CITY_CONVENIENCE_STORE",
  "clothing-store": "CITY_CLOTHING_STORE",
  "shoe-store": "CITY_SHOE_STORE",
  bookstore: "CITY_BOOKSTORE",
  "electronics-store": "CITY_ELECTRONICS_STORE",
  "flower-shop": "CITY_PHOTO_BOOTH",
  "pet-shop": "CITY_PET_SHOP",
  "gift-shop": "CITY_GIFT_SHOP",
  hotel: "CITY_HOTEL",
  "union-bank": "CITY_BANK",
  "public-park": "CITY_SUPERMARKET",
  "post-office": "CITY_POST_OFFICE",
  "police-station": "CITY_POLICE_STATION",
  "information-center": "CITY_INFO_CENTER",
  home: "CITY_HOUSE",
  market: "CITY_MARKET",
  laundry: "CITY_LAUNDROMAT",
  library: "CITY_LIBRARY",
  school: "CITY_SCHOOL",
  diner: "CITY_DINER",
  "taxi-stand": "CITY_TAXI_STAND",
  cinema: "CITY_CINEMA",
  pharmacy: "CITY_PHARMACY",
  gym: "CITY_GYM",
  "bus-stop": "CITY_BUS_STOP",
  "medical-clinic": "CITY_JEWELRY_STORE",
  "dental-clinic": "CITY_DENTAL_CLINIC",
  "barber-shop": "CITY_BARBERSHOP",
  "auto-repair": "CITY_AUTO_REPAIR",
  "gas-station": "CITY_GAS_STATION",
};

const CITY_OBJECT_CODES: ReadonlySet<string> = new Set([
  ...Object.values(CITY_BUILDING_OBJECT_CODES),
  "CITY_STREETLAMP",
  "CITY_PARK_BENCH",
  "CITY_TRAFFIC_LIGHT",
  "CITY_CROSSWALK",
  "CITY_SIDEWALK",
  "CITY_ROAD",
  "CITY_INTERSECTION",
  "CITY_ROAD_BARRIER",
  "CITY_CATHEDRAL",
  "CITY_CATHEDRAL_FOUNTAIN",
  "CITY_ARCH_GATE",
  "CITY_IRON_FENCE",
  "CITY_HOLIDAY_TREE",
  "CITY_ROYAL_PARK",
  "CITY_SWAN_LAKE",
  "CITY_FOOTBRIDGE",
  "CITY_GAZEBO",
  "CITY_ROSE_GARDEN",
  "CITY_STATUE",
  "CITY_CONSERVATORY",
  "CITY_OAK_TREE",
  "CITY_FLOWER_BED",
  "CITY_PERGOLA",
]);

export function cityBuildingVocabularyCode(buildingId: string): string | null {
  return CITY_BUILDING_OBJECT_CODES[buildingId] ?? null;
}

/**
 * Resolves an outdoor city anchor ID (e.g. `city:CITY_CATHEDRAL` or
 * `city:CITY_STREETLAMP:3`) to its Backend `object_definitions.code`.
 */
export function cityVocabularyObjectCode(anchorId: string): string | null {
  if (!anchorId.startsWith("city:")) return null;
  const code = anchorId.split(":")[1];
  return code && CITY_OBJECT_CODES.has(code) ? code : null;
}
