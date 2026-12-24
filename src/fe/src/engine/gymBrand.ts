/**
 * Centralized CITIGYM exterior brand configuration.
 * Internal building/room ID ("gym") stays unchanged for DB, room, and routing compatibility.
 */
export const GYM_BRAND = {
  brandId: "citigym",
  buildingId: "gym",
  displayName: "CITIGYM",
  shortName: "CITIGYM",
  tagline: "FITNESS & YOGA · PERSONAL TRAINING · GROUP X",
  openingHours: "06:00 – 22:00 DAILY",
  colors: {
    primaryRed: "#A81C22",
    brightRed: "#D9232B",
    matteBlack: "#111216",
    charcoal: "#20222A",
    brushedAluminum: "#8F96A2",
    warmWhite: "#F5F5F7",
  },
  assets: {
    logoPng: "/assets/brands/citigym/logo/citigym-official.png",
    storefrontSign: "/assets/brands/citigym/textures/storefront-sign.png",
    membershipBoard: "/assets/brands/citigym/textures/membership-board.png",
    promoPoster1: "/assets/brands/citigym/textures/promo-poster-1.png",
    promoPoster2: "/assets/brands/citigym/textures/promo-poster-2.png",
    entranceHeader: "/assets/brands/citigym/textures/entrance-header.png",
    darkCladding: "/assets/brands/citigym/textures/dark-cladding.png",
  },
} as const;
