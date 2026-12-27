/**
 * Centralized FPT Long Chau Pharmacy exterior brand configuration.
 * Internal building/room ID ("pharmacy") stays unchanged for DB, room, and routing compatibility.
 */
export const PHARMACY_BRAND = {
  brandId: "longchau",
  buildingId: "pharmacy",
  displayName: "FPT Long Chau Pharmacy",
  shortName: "FPT LONG CHÂU",
  vietnameseName: "NHÀ THUỐC LONG CHÂU",
  enterPrompt: "Enter Long Chau Pharmacy",
  tagline: "PHARMACY · PHARMACIST CONSULTATION · HEALTHCARE PRODUCTS",
  colors: {
    primary: "#1250DC",
    brandBlue: "#306DE4",
    deepBlue: "#0A369D",
    navy: "#020B27",
    skyBlue: "#91CAFF",
    fptBlue: "#034EA2",
    fptOrange: "#F37021",
    fptGreen: "#51B848",
    white: "#FFFFFF",
    lightGray: "#F1F5F9",
  },
  assets: {
    logoSvg: "/assets/brands/longchau/logo/longchau.svg",
    logoPng: "/assets/brands/longchau/logo/longchau-1024.png",
    storefrontSign: "/assets/brands/longchau/textures/storefront-sign.png",
    windowDecals: "/assets/brands/longchau/textures/window-decals.png",
    promotionalPoster:
      "/assets/brands/longchau/textures/promotional-poster.png",
    windowProducts: "/assets/brands/longchau/textures/window-products.png",
    upperWindowGlass: "/assets/brands/longchau/textures/upper-window-glass.png",
  },
} as const;
