/**
 * Centralized FPT Shop (fptshop.com.vn) electronics store brand configuration.
 * Internal building/room ID ("gift-shop") stays unchanged for DB, room, and routing compatibility.
 */
export const FPT_SHOP_BRAND = {
  brandId: "fptshop",
  buildingId: "gift-shop",
  category: "ELECTRONICS_STORE",
  displayName: "FPT Shop",
  shortName: "FPT SHOP",
  domain: "fptshop.com.vn",
  enterPrompt: "Enter FPT Shop",
  openingHours: "08:00–22:00",
  glassPrefix: "FPT_Glass",
  signMaterials: ["FPT_MainSign", "FPT_BladeSign"] as readonly string[],
  daySignEmissive: 0.0,
  nightSignEmissive: 0.55,
  role: "Consultant",
  colors: {
    fptRed: "#CB1C22",
    obsidianBlack: "#15181E",
    cleanWhite: "#F3F5F8",
  },
  assets: {
    logoDarkText: "/assets/brands/fptshop/logo/fptshop-official-darktext.png",
    logoWhiteText: "/assets/brands/fptshop/logo/fptshop-official-whitetext.png",
    mainSign: "/assets/brands/fptshop/textures/fptshop-main-sign.png",
    bladeSign: "/assets/brands/fptshop/textures/fptshop-blade-sign.png",
    promoPhone: "/assets/brands/fptshop/textures/fptshop-promo-phone.png",
    promoLaptop: "/assets/brands/fptshop/textures/fptshop-promo-laptop.png",
    wallBrand: "/assets/brands/fptshop/textures/fptshop-wall-brand.png",
  },
  mission:
    "Explore flagship smartphones, laptops, and accessories at FPT Shop.",
  description:
    "Modern FPT Shop electronics flagship store featuring smartphones, AI laptops, tablets, smartwatches, and wireless audio accessories.",
  vocabulary: [
    "smartphone",
    "laptop",
    "gaming laptop",
    "tablet",
    "smartwatch",
    "wireless headphones",
    "warranty",
    "installment",
  ],
  dialogue: [
    "Welcome to FPT Shop! Would you like to check out our latest smartphones or laptops today?",
    "Could you show me the flagship phones and gaming laptops on display?",
    "Certainly! All devices are official retail models with full manufacturer warranty.",
  ],
} as const;
