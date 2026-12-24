import { create } from "zustand";

export type CarriedPropType = "gas-mini" | "gas-regulator" | "gas-hose";

export type CarriedItemState = {
  itemId: string;
  sourceShopId: string;
  propType: CarriedPropType;
  label: string;
  usesLeft: number;
};

type InventoryStore = {
  carried: CarriedItemState | null;
  setCarried: (item: CarriedItemState | null) => void;
  clearCarried: () => void;
};

export const useInventoryStore = create<InventoryStore>((set) => ({
  carried: null,
  setCarried: (item) => set({ carried: item }),
  clearCarried: () => set({ carried: null }),
}));

export type DeliveryVehicleStatus =
  "IDLE" | "LOADING" | "LOADED_ON_BIKE" | "ON_THE_WAY" | "DELIVERED";

export type ActiveDeliveryState = {
  orderId: string;
  shopId: string;
  itemId: string;
  cylinderSize: "12kg" | "45kg";
  tankMode: "exchange" | "new";
  deliverySpeed: "standard" | "express";
  targetLocation: string;
  quantity: number;
  totalCents: number;
  status: DeliveryVehicleStatus;
  loadedAt: number;
};

type DeliveryStore = {
  active: ActiveDeliveryState | null;
  startDelivery: (delivery: ActiveDeliveryState) => void;
  setDeliveryStatus: (status: DeliveryVehicleStatus) => void;
  clearDelivery: () => void;
};

export const useDeliveryStore = create<DeliveryStore>((set) => ({
  active: null,
  startDelivery: (delivery) => set({ active: delivery }),
  setDeliveryStatus: (status) =>
    set((s) =>
      s.active
        ? {
            active: {
              ...s.active,
              status,
              loadedAt:
                status === "LOADED_ON_BIKE" ? Date.now() : s.active.loadedAt,
            },
          }
        : s,
    ),
  clearDelivery: () => set({ active: null }),
}));
