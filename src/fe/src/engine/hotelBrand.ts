/**
 * Centralized Hilton Hotel exterior brand configuration.
 * Internal building/room ID ("hotel") stays unchanged for DB, room, and routing compatibility.
 */
export const HOTEL_BRAND = {
  brandId: "hilton",
  buildingId: "hotel",
  displayName: "Hilton Hotel",
  shortName: "HILTON",
  tagline: "HOTELS & RESORTS · MAIN ENTRANCE · CONCIERGE",
  openingHours: "24h",
  colors: {
    heritageNavy: "#0B2540",
    hiltonBlue: "#104C7A",
    champagneGold: "#C5A56A",
    warmLimestone: "#DFD8CC",
    marbleCream: "#EEE9DF",
    darkBronze: "#1A222C",
  },
  assets: {
    logoSvg: "/assets/brands/hilton/logo/hilton-official.svg",
    logoPng: "/assets/brands/hilton/logo/hilton-official.png",
    rooftopSign: "/assets/brands/hilton/textures/hilton-rooftop-sign.png",
    canopySign: "/assets/brands/hilton/textures/hilton-canopy-sign.png",
    infoBoard: "/assets/brands/hilton/textures/hilton-info-board.png",
    dropoffSign: "/assets/brands/hilton/textures/hilton-dropoff-sign.png",
    flag: "/assets/brands/hilton/textures/hilton-flag.png",
    stoneFacade: "/assets/brands/hilton/textures/hilton-stone-facade.png",
    marbleFloor: "/assets/brands/hilton/textures/hilton-marble-floor.png",
    windowWarm: "/assets/brands/hilton/textures/hilton-window-warm.png",
    windowDay: "/assets/brands/hilton/textures/hilton-window-day.png",
  },
} as const;
