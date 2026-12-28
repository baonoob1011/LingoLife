export interface PnjBrandConfig {
  readonly brandId: string;

  readonly buildingId: string;

  readonly displayName: string;

  readonly shortName: string;

  readonly secondarySignage: string;

  readonly category: string;

  readonly role: string;

  readonly enterPrompt: string;

  readonly openingHours: string;

  readonly glassPrefix: string;

  readonly item: string;

  readonly topic: string;

  readonly vocabulary: readonly string[];

  readonly mission: string;

  readonly dialogue: readonly string[];

  readonly description: string;

  readonly palette: {
    readonly navyPrimary: string;
    readonly navyDeep: string;
    readonly goldPrimary: string;
    readonly goldChampagne: string;
    readonly marbleWhite: string;
    readonly velvetNavy: string;
    readonly warmLed: string;
  };

  readonly assets: {
    readonly logo: string;
    readonly storefrontSign: string;
    readonly bladeSign: string;
    readonly wallLogo: string;
    readonly goldPoster: string;
    readonly weddingPoster: string;
    readonly serviceBoard: string;
    readonly marbleVein: string;
    readonly exteriorGlb: string;
  };
}

export const PNJ_BRAND: PnjBrandConfig = {
  brandId: "pnj",
  buildingId: "medical-clinic",
  displayName: "PNJ Jewelry Store",
  shortName: "PNJ",
  secondarySignage: "FINE JEWELRY",
  category: "Jewelry Store",
  role: "Jewelry Consultant",
  enterPrompt: "Enter PNJ",
  openingHours: "Not specified",
  glassPrefix: "PNJ_Glass",
  item: "jewelry consultation",
  topic: "Jewelry",
  vocabulary: ["jewelry", "gold", "diamond", "ring"],
  mission: "Ask a PNJ consultant about the jewelry collections.",
  dialogue: [
    "Welcome to PNJ. What kind of jewelry are you looking for?",
    "Could you show me the gold and diamond collections?",
    "Of course. I can help you compare the collections.",
  ],
  description: "Practice asking a jewelry consultant about PNJ collections.",
  palette: {
    navyPrimary: "#003468",
    navyDeep: "#082344",
    goldPrimary: "#C9A14A",
    goldChampagne: "#E5C77B",
    marbleWhite: "#F7F5F0",
    velvetNavy: "#0B1E38",
    warmLed: "#FFF2D6",
  },
  assets: {
    logo: "/assets/brands/pnj/logo/pnj-official.png",
    storefrontSign: "/assets/brands/pnj/textures/storefront-sign.png",
    bladeSign: "/assets/brands/pnj/textures/blade-sign.png",
    wallLogo: "/assets/brands/pnj/textures/wall-logo.png",
    goldPoster: "/assets/brands/pnj/textures/gold-poster.png",
    weddingPoster: "/assets/brands/pnj/textures/wedding-poster.png",
    serviceBoard: "/assets/brands/pnj/textures/service-board.png",
    marbleVein: "/assets/brands/pnj/textures/marble-vein.png",
    exteriorGlb: "/assets/3d/previews/pnj-exterior-04bf5841849f.glb",
  },
};
