/**
 * Centralized CGV Cinemas exterior brand configuration.
 * Internal building/room ID ("cinema") stays unchanged for DB, portal, and routing compatibility.
 */
export const CINEMA_BRAND = {
  brandId: "cgv",
  buildingId: "cinema",
  displayName: "CGV Cinemas",
  shortName: "CGV",
  tagline: "CULTUREPLEX · NOW SHOWING",
  openingHours: "08:30 – 23:30",
  colors: {
    primaryRed: "#EE2E24",
    accentOrange: "#F26F21",
    deepRed: "#B81D13",
    matteBlack: "#141518",
    darkConcrete: "#2B2D33",
    industrialBrick: "#4A3531",
    brushedAluminum: "#8A909A",
    warmWhite: "#F5F3EE",
  },
  assets: {
    logoSvg: "/assets/brands/cgv/logo/cgv.svg",
    wordmarkSvg: "/assets/brands/cgv/logo/cgv-cinemas.svg",
    logoPng: "/assets/brands/cgv/logo/cgv-1024.png",
    wordmarkPng: "/assets/brands/cgv/logo/cgv-cinemas-1024.png",
    storefrontSign: "/assets/brands/cgv/textures/storefront-sign.png",
    posterSpriteFright: "/assets/brands/cgv/textures/poster-sprite-fright.png",
    posterSintel: "/assets/brands/cgv/textures/poster-sintel.png",
    posterTearsOfSteel: "/assets/brands/cgv/textures/poster-tears-of-steel.png",
    upperBanner: "/assets/brands/cgv/textures/upper-banner.png",
    entranceInfo: "/assets/brands/cgv/textures/entrance-info.png",
  },
} as const;
