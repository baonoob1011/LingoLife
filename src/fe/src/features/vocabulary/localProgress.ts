export type VocabStage = "encountered" | "practiced" | "mastered";

export const CAFE_MASTERY_CHANGED_EVENT = "lingolife:cafe-mastery-changed";

const VOCAB_STAGE_KEY = "lingolife.cafe.vocabStages.v1";
const STAGE_RANK: Record<VocabStage, number> = {
  encountered: 1,
  practiced: 2,
  mastered: 3,
};

export function loadVocabStages(): Record<string, VocabStage> {
  try {
    const raw = window.localStorage.getItem(VOCAB_STAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<string, VocabStage> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (
        value === "encountered" ||
        value === "practiced" ||
        value === "mastered"
      ) {
        clean[key] = value;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function persistVocabStages(next: Record<string, VocabStage>) {
  try {
    window.localStorage.setItem(VOCAB_STAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(CAFE_MASTERY_CHANGED_EVENT));
  } catch {
    // ignore storage errors
  }
}

export function markVocabStage(
  id: string,
  stage: VocabStage,
): Record<string, VocabStage> {
  const current = loadVocabStages();
  const previous = current[id];
  if (previous && STAGE_RANK[previous] >= STAGE_RANK[stage]) return current;
  const next = { ...current, [id]: stage };
  persistVocabStages(next);
  return next;
}
