export type CefrLevel = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

export const CEFR_LEVEL_OPTIONS: ReadonlyArray<{
  value: CefrLevel;
  label: string;
}> = [
  { value: "A1", label: "A1 · Beginner" },
  { value: "A2", label: "A2 · Elementary" },
  { value: "B1", label: "B1 · Intermediate" },
  { value: "B2", label: "B2 · Upper-Int" },
  { value: "C1", label: "C1 · Advanced" },
  { value: "C2", label: "C2 · Mastery" },
];

export interface NpcDialogueRequest {
  message: string;

  previousQuestion?: string;

  mode?: string;

  cefrLevel?: CefrLevel;

  locale?: string;
}

export interface NpcDialogueResponse {
  npcCode: string;

  npcName: string;

  roleCode: string;

  reply: string;

  mode: string;

  provider: string;

  action?: "NONE" | "NOD" | "SHAKE" | "SHOW_MENU" | "SUGGEST_ORDER";

  suggestedProductCode?: string | null;

  suggestedVariantName?: string | null;

  groundedTopics: string[];
}
