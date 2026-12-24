/**
 * Centralized 30Shine Men's Hair Salon exterior brand configuration.
 * Internal building/room ID ("barber-shop") stays unchanged for DB, room, and routing compatibility.
 */
export const BARBER_BRAND = {
  brandId: "30shine",
  buildingId: "barber-shop",
  displayName: "30Shine",
  subtitle: "Men's Hair Salon",
  shortName: "30SHINE",
  enterPrompt: "Enter 30Shine",
  colors: {
    obsidian: "#12151A",
    charcoal: "#1E232B",
    royalBlue: "#15397F",
    accentBlue: "#A0C9EB",
    white: "#FFFFFF",
    offWhite: "#F4F6F9",
  },
} as const;
