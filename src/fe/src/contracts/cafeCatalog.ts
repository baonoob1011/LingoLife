export type DataVerificationStatus =
  "VERIFIED" | "SIMULATED" | "UNVERIFIED" | "UNKNOWN" | "EXPIRED";

export interface CafeCatalogVariant {
  id: number;
  sku: string;
  name: string;
  volumeMl: number | null;
  unitPrice: number;
  verificationStatus: DataVerificationStatus;
}

export interface CafeCatalogModifier {
  id: number;

  code: string;
  name: string;
  priceDelta: number;
  available: boolean;
  verificationStatus: DataVerificationStatus;
}

export interface CafeCatalogModifierGroup {
  code: string;
  name: string;
  minSelections: number;
  maxSelections: number;
  options: CafeCatalogModifier[];
}

export interface CafeCatalogIngredient {
  code: string;
  name: string;
  verificationStatus: DataVerificationStatus;
  allergenDisclosureStatus: string;
}

export type CafeDialogueScriptStage =
  | "DIALOGUE_SCRIPT_ORDER_REQUEST"
  | "DIALOGUE_SCRIPT_ORDER_CONFIRMATION"
  | "DIALOGUE_SCRIPT_PICKUP_CALLOUT"
  | "DIALOGUE_SCRIPT_CUSTOMER_THANKS"
  | "DIALOGUE_SCRIPT_SERVER_GREETING"
  | "DIALOGUE_SCRIPT_STAFF_GREETING"
  | "DIALOGUE_SCRIPT_QUICK_STARTER"
  | "DIALOGUE_SCRIPT_SERVER_DELIVERY"
  | "DIALOGUE_SCRIPT_BARISTA_READY"
  | (string & {});

export interface CafeCatalogDialogueScript {
  stage: CafeDialogueScriptStage;
  content: string;
  language: string;
  verificationStatus: DataVerificationStatus;
}

export interface CafeCatalogItem {
  catalogItemId: number;
  productCode: string;
  name: string;
  description: string | null;
  categoryCode: string | null;
  categoryName: string | null;
  basePrice: number;
  priceStatus: DataVerificationStatus;
  productStatus: DataVerificationStatus;
  available: boolean;
  stockTracked: boolean;
  variants: CafeCatalogVariant[];
  modifierGroups: CafeCatalogModifierGroup[];
  ingredients: CafeCatalogIngredient[];
}

export interface CafeCatalogData {
  storeId: number;

  storeCode: string;
  storeName: string;
  catalogCode: string;
  locale: string;
  currency: string;
  items: CafeCatalogItem[];
  dialogueScripts: CafeCatalogDialogueScript[];
}
