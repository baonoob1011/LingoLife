/**
 * Centralized Photoism Self-Photo Studio exterior brand configuration.
 * Internal building/room ID ("flower-shop") stays unchanged for DB, room, and routing compatibility.
 */
export const PHOTOISM_BRAND = {
  brandId: "photoism",
  buildingId: "flower-shop",
  displayName: "Photoism",
  shortName: "Photoism",
  tagline: "SELF PHOTO STUDIO · CAPTURE YOUR MEMORIES",
  openingHours: "09:00 – 23:00 DAILY",
  colors: {
    pureWhite: "#F9FAFB",
    matteBlack: "#0E0F13",
    charcoal: "#1D1F26",
    pastelPink: "#F9C6D4",
    pastelMint: "#BCEAD5",
    pastelSky: "#C5E1FB",
    pastelLavender: "#DDD0F8",
  },
  assets: {
    logoSvg: "/assets/brands/photoism/logo/photoism.svg",
    logoPng: "/assets/brands/photoism/logo/photoism-1024.png",
    storefrontSign: "/assets/brands/photoism/textures/storefront-sign.png",
    entranceHeader: "/assets/brands/photoism/textures/entrance-header.png",
    pricingBoard: "/assets/brands/photoism/textures/pricing-board.png",
    instructionsBoard:
      "/assets/brands/photoism/textures/instructions-board.png",
    photoStripWall: "/assets/brands/photoism/textures/photo-strip-wall.png",
    promoPosterLeft: "/assets/brands/photoism/textures/promo-poster-left.png",
    promoPosterRight: "/assets/brands/photoism/textures/promo-poster-right.png",
    boothScreen: "/assets/brands/photoism/textures/booth-screen.png",
  },
} as const;
