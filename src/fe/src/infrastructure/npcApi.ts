/**
 * Reusable, shop-agnostic HTTP client for LingoLife's Spring Boot NPC Dialogue
 * Engine APIs (/api/dialogue/**).
 *
 * - Surfaces real 4xx domain errors (NpcApiError with exact ErrorCode) cleanly.
 * - Accepts an optional feature-owned DialogueFallbackProvider so frontend-only
 *   previews stay functional when the local backend is offline without leaking
 *   shop-specific text into shared infrastructure.
 */

export type EnglishLevel = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
export type DialogueMode = "SCENARIO" | "FREE_TALK" | "COACH";

export type ObjectiveDto = {
  id: number;
  objectiveCode: string;
  description: string;
  objectiveType: string;
  required: boolean;
  sequenceNumber: number;
};

export type GrammarCorrectionDto = {
  hasError: boolean;
  originalText: string;
  correctedText: string;
  explanation: string | null;
};

export type ActionInvocationDto = {
  actionCode: string;
  parameters: Record<string, unknown>;
};

export type StartDialogueResponse = {
  conversationId: string;
  learningSessionId: string | null;
  npcId: number;
  npcCode: string;
  npcName: string;
  roleName: string;
  voiceKey: string | null;
  englishLevel: EnglishLevel;
  mode: DialogueMode;
  scenarioCode: string | null;
  scenarioTitle: string | null;
  objectives: ObjectiveDto[];
  openingReplyEn: string;
  openingReplyVi: string;
  suggestedResponses: string[];
};

export type DialogueTurnResponse = {
  conversationId: string;
  playerMessageId: number;
  npcMessageId: number;
  mode: DialogueMode;
  replyEn: string;
  replyVi: string;
  suggestedResponses: string[];
  grammarFeedback: GrammarCorrectionDto | null;
  action: ActionInvocationDto | null;
  completedObjectiveCodes: string[];
  matchedVocabulary: string[];
  provider: string;
};

export type CoachAnswerResponse = {
  conversationId: string;
  answerVi: string;
  naturalExampleEn: string;
  pronunciationTip: string;
  suggestedVocabWord: string;
  suggestedVocabMeaningVi: string;
  provider: string;
};

export type DialogueExitSummaryResponse = {
  conversationId: string;
  learningSessionId: string | null;
  npcName: string;
  summary: string;
  totalTurns: number;
  playerSentences: string[];
  feedbackItems: Array<{
    id: number;
    feedbackType: string;
    originalText: string;
    correctedText: string | null;
    explanation: string | null;
    suggestedResponse: string | null;
  }>;
};

export type DialogueFallbackProvider = {
  start: (params: {
    npcCode: string;
    englishLevel: EnglishLevel;
    mode: DialogueMode;
    scenarioCode?: string;
  }) => StartDialogueResponse;
  turn: (
    conversationId: string,
    params: { message: string; mode: DialogueMode },
  ) => DialogueTurnResponse;
  coach: (conversationId: string, question: string) => CoachAnswerResponse;
};

type ApiEnvelope<T> = {
  success: boolean;
  status: number;
  code: string;
  message: string;
  data?: T;
  errors?: Array<{ field: string; message: string }>;
};

export class NpcApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "NpcApiError";
    this.status = status;
    this.code = code;
  }
}

const PLAYER_ID_KEY = "lingolife.player.uuid.v1";
const REQUEST_TIMEOUT_MS = 20_000;
let cachedPlayerId: string | null = null;

function apiBase(): string {
  const env = (import.meta as { env?: Record<string, string | undefined> }).env;
  const configured = env?.VITE_API_BASE_URL;
  return configured ? configured.replace(/\/+$/, "") : "";
}

function isDomainBusinessError(err: unknown): err is NpcApiError {
  return (
    err instanceof NpcApiError &&
    err.status >= 400 &&
    err.status < 500 &&
    err.code !== "HTTP_ERROR"
  );
}

export function getOrCreatePlayerId(): string {
  if (cachedPlayerId) return cachedPlayerId;
  try {
    const existing = window.localStorage.getItem(PLAYER_ID_KEY);
    if (existing && /^[0-9a-f-]{36}$/i.test(existing)) {
      cachedPlayerId = existing;
      return existing;
    }
    const created =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : "00000000-0000-4000-8000-" +
          Math.random().toString(16).slice(2, 14).padEnd(12, "0");
    window.localStorage.setItem(PLAYER_ID_KEY, created);
    cachedPlayerId = created;
    return created;
  } catch {
    cachedPlayerId = "00000000-0000-4000-8000-000000000001";
    return cachedPlayerId;
  }
}

async function requestJson<T>(
  path: string,
  init?: RequestInit & { signal?: AbortSignal },
): Promise<T> {
  const timeoutSignal =
    typeof AbortSignal !== "undefined" &&
    typeof AbortSignal.timeout === "function"
      ? AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      : undefined;
  const res = await fetch(`${apiBase()}${path}`, {
    ...init,
    signal: init?.signal ?? timeoutSignal,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  let envelope: ApiEnvelope<T> | null = null;
  try {
    envelope = (await res.json()) as ApiEnvelope<T>;
  } catch {
    envelope = null;
  }
  if (!res.ok) {
    if (envelope && envelope.code) {
      throw new NpcApiError(
        envelope.status || res.status,
        envelope.code,
        envelope.message || `HTTP ${res.status}`,
      );
    }
    throw new NpcApiError(res.status, "HTTP_ERROR", `HTTP ${res.status}`);
  }
  if (!envelope || !envelope.success || envelope.data === undefined) {
    throw new NpcApiError(
      res.status,
      envelope?.code || "UNEXPECTED_RESPONSE",
      envelope?.message || "Unexpected API response",
    );
  }
  return envelope.data;
}

export async function startDialogueSession(
  params: {
    npcCode: string;
    englishLevel: EnglishLevel;
    mode: DialogueMode;
    scenarioCode?: string;
  },
  fallback?: DialogueFallbackProvider,
): Promise<StartDialogueResponse> {
  const playerId = getOrCreatePlayerId();
  try {
    return await requestJson<StartDialogueResponse>("/api/dialogue/sessions", {
      method: "POST",
      body: JSON.stringify({
        playerId,
        npcCode: params.npcCode,
        englishLevel: params.englishLevel,
        mode: params.mode,
        scenarioCode: params.scenarioCode ?? null,
      }),
    });
  } catch (err) {
    if (isDomainBusinessError(err) || !fallback) throw err;
    return fallback.start(params);
  }
}

export async function sendDialogueMessage(
  conversationId: string,
  params: {
    message: string;
    mode: DialogueMode;
    englishLevel: EnglishLevel;
    scenarioCode?: string;
  },
  fallback?: DialogueFallbackProvider,
): Promise<DialogueTurnResponse> {
  const playerId = getOrCreatePlayerId();
  if (conversationId.startsWith("offline-") && fallback) {
    return fallback.turn(conversationId, params);
  }
  try {
    return await requestJson<DialogueTurnResponse>(
      `/api/dialogue/sessions/${conversationId}/messages`,
      {
        method: "POST",
        body: JSON.stringify({
          playerId,
          message: params.message,
          mode: params.mode,
          englishLevel: params.englishLevel,
          scenarioCode: params.scenarioCode ?? null,
        }),
      },
    );
  } catch (err) {
    if (isDomainBusinessError(err) || !fallback) throw err;
    return fallback.turn(conversationId, params);
  }
}

export async function askDialogueCoach(
  conversationId: string,
  params: { question: string; englishLevel: EnglishLevel },
  fallback?: DialogueFallbackProvider,
): Promise<CoachAnswerResponse> {
  const playerId = getOrCreatePlayerId();
  if (conversationId.startsWith("offline-") && fallback) {
    return fallback.coach(conversationId, params.question);
  }
  try {
    return await requestJson<CoachAnswerResponse>(
      `/api/dialogue/sessions/${conversationId}/coach`,
      {
        method: "POST",
        body: JSON.stringify({
          playerId,
          question: params.question,
          englishLevel: params.englishLevel,
        }),
      },
    );
  } catch (err) {
    if (isDomainBusinessError(err) || !fallback) throw err;
    return fallback.coach(conversationId, params.question);
  }
}

export async function endDialogueSession(
  conversationId: string,
  score?: number,
): Promise<DialogueExitSummaryResponse | null> {
  const playerId = getOrCreatePlayerId();
  if (conversationId.startsWith("offline-")) return null;
  try {
    return await requestJson<DialogueExitSummaryResponse>(
      `/api/dialogue/sessions/${conversationId}/end`,
      {
        method: "POST",
        body: JSON.stringify({
          playerId,
          score: score ?? null,
          abandoned: false,
        }),
      },
    );
  } catch {
    return null;
  }
}
