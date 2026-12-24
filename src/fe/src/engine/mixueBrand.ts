/**
 * Centralized MIXUE Ice Cream & Tea exterior brand configuration.
 * Internal building/room ID ("ice-cream-shop") stays unchanged for DB, room, and routing compatibility.
 */
export const MIXUE_BRAND = {
  brandId: "mixue",
  buildingId: "ice-cream-shop",
  displayName: "MIXUE",
  fullName: "MIXUE Ice Cream & Tea",
  shortName: "MIXUE",
  tagline: "FRESH ICE CREAM · FRUIT TEA · BUBBLE TEA",
  openingHours: "08:00 – 22:30",
  colors: {
    brandRed: "#E60012",
    cleanWhite: "#F8FAFC",
    brushedMetal: "#CBD5E1",
    waffleGold: "#D99B43",
    strawberryPink: "#FF8FA3",
  },
  assets: {
    officialSvg: "/assets/brands/mixue/logo/mixue-official.svg",
    officialPng: "/assets/brands/mixue/logo/mixue-official.png",
    wordmarkSvg: "/assets/brands/mixue/logo/mixue-wordmark.svg",
    wordmarkPng: "/assets/brands/mixue/logo/mixue-wordmark.png",
    mainSign: "/assets/brands/mixue/textures/mixue-main-sign.png",
    canopyFascia: "/assets/brands/mixue/textures/mixue-canopy-fascia.png",
    snowKingStandee: "/assets/brands/mixue/textures/mixue-snowking-standee.png",
    posterIceCream: "/assets/brands/mixue/textures/mixue-poster-icecream.png",
    posterFruitTea: "/assets/brands/mixue/textures/mixue-poster-fruittea.png",
    digitalMenu: "/assets/brands/mixue/textures/mixue-digital-menu.png",
    hoursSign: "/assets/brands/mixue/textures/mixue-hours-sign.png",
    tileFloor: "/assets/brands/mixue/textures/mixue-tile-floor.png",
  },
} as const;
