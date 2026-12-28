import { create } from "zustand";
import type { ServiceIconKind } from "./MapRegistry";

export type MiniMapMode = "north-up" | "heading-up";

interface MapState {
  open: boolean;

  mode: MiniMapMode;

  miniZoom: number;

  selectedId: string | null;

  destinationId: string | null;

  query: string;

  category: ServiceIconKind | "";

  district: string;

  visited: string[];

  showStats: boolean;

  showLegend: boolean;

  setOpen: (open: boolean) => void;

  toggleOpen: () => void;

  toggleMode: () => void;

  cycleMiniZoom: () => void;

  setSelectedId: (id: string | null) => void;

  setDestinationId: (id: string | null) => void;

  setQuery: (q: string) => void;

  setCategory: (category: ServiceIconKind | "") => void;

  setDistrict: (district: string) => void;

  setVisited: (ids: string[]) => void;

  toggleStats: () => void;

  toggleLegend: () => void;
}

const MINI_ZOOMS = [1, 1.45, 2];

export const useMapStore = create<MapState>((set) => ({
  open: false,
  mode: "north-up",
  miniZoom: 1.45,
  selectedId: null,
  destinationId: null,
  query: "",
  category: "",
  district: "",
  visited: [],
  showStats: false,
  showLegend: false,
  setOpen: (open) => set({ open }),
  toggleOpen: () => set((s) => ({ open: !s.open })),
  toggleMode: () =>
    set((s) => ({ mode: s.mode === "north-up" ? "heading-up" : "north-up" })),
  cycleMiniZoom: () =>
    set((s) => {
      const idx = MINI_ZOOMS.indexOf(s.miniZoom);
      return { miniZoom: MINI_ZOOMS[(idx + 1) % MINI_ZOOMS.length] };
    }),
  setSelectedId: (selectedId) => set({ selectedId }),
  setDestinationId: (destinationId) => set({ destinationId }),
  setQuery: (query) => set({ query }),
  setCategory: (category) => set({ category }),
  setDistrict: (district) => set({ district }),
  setVisited: (visited) => set({ visited }),
  toggleStats: () => set((s) => ({ showStats: !s.showStats })),
  toggleLegend: () => set((s) => ({ showLegend: !s.showLegend })),
}));
