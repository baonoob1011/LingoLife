const CAFE_OBJECT_CODES: Record<string, string> = {
  "espresso-machine": "CAFE_ESPRESSO",
  "pastry-case": "CAFE_PASTRY",
  "pos-terminal": "CAFE_POS",
  "menu-board": "CAFE_MENU_BOARD",
  "coffee-shelves": "CAFE_GRINDER",
  "takeaway-cups": "CAFE_COUNTER_DECOR",
  chalkboard: "CAFE_SPECIALS_BOARD",
  "condiment-station": "CAFE_CONDIMENT_STATION",
  "trash-can": "CAFE_TRASH_RECYCLING",
  "lounge-sofa": "CAFE_LOUNGE_SEATING",
  "laptop-desk": "CAFE_WORK_TABLE",
  "restroom-sign": "CAFE_RESTROOM_SIGN",
  "staff-only": "CAFE_STAFF_SIGN",
  "pickup-counter": "CAFE_PICKUP_COUNTER",
};

export function cafeVocabularyObjectCode(objectId: string): string | null {
  return CAFE_OBJECT_CODES[objectId] ?? null;
}
