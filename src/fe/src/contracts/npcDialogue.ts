export interface NpcDialogueRequest {
  message: string;

  mode?: string;

  cefrLevel?: string;

  locale?: string;
}

export interface NpcDialogueResponse {
  npcCode: string;

  npcName: string;

  roleCode: string;

  reply: string;

  mode: string;

  provider: string;

  groundedTopics: string[];
}
