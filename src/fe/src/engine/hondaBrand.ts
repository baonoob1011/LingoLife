/**
 * Centralized Honda HEAD Motorcycle Showroom & Service Center brand configuration.
 * Internal building/room ID ("auto-repair") stays unchanged for DB, room, and routing compatibility.
 */
export const HONDA_HEAD_BRAND = {
  brandId: "honda-head",
  buildingId: "auto-repair",
  displayName: "Honda HEAD",
  shortName: "HONDA HEAD",
  vietnameseSubtitle: "CỬA HÀNG BÁN XE VÀ DỊCH VỤ DO HONDA ỦY NHIỆM",
  enterPrompt: "Enter Honda HEAD",
  categoryLabel: "Motorcycle Dealership",
  colors: {
    hondaRed: "#CC0000",
    deepRed: "#990000",
    white: "#FFFFFF",
    silver: "#D4DBE2",
    charcoal: "#1A1E24",
  },
} as const;
