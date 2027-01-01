/** Presentation palette and non-catalog signage for the Juniper Coffee scene. */
export const CAFE_BRAND = {
  displayName: "Juniper Coffee",
  buildingId: "cafe",
  colors: {
    primary: "#00754A",
    darkGreen: "#1E3932",
    cream: "#F7F3EA",
    gold: "#D8AA60",
    matteBlack: "#1A1E1D",
    wood: "#AB774C",
    white: "#FFFFFF",
  },
  signage: {
    mainHeaderTitle: "JUNIPER COFFEE",
    mainHeaderSubtitle: "MAPLE STREET · CAFE MENU",
    orderHere: "ORDER HERE",
    orderSub: "CHOOSE FROM THE CURRENT MENU",
    pickup: "PICK UP",
    mobilePickup: "ORDER PICKUP",
    condimentStation: "CONDIMENT STATION",
    condimentSub: "STRAWS · NAPKINS · SUGAR",
    returnTray: "PLEASE RETURN YOUR TRAY",
  },
} as const;
