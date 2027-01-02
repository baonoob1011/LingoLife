import type {
  CafeCatalogData,
  CafeCatalogItem,
} from "../../../contracts/cafeCatalog";
import type { NpcDto } from "../../../contracts/npc";

const GREETING_STAGES = [
  "DIALOGUE_SCRIPT_STAFF_GREETING",
  "DIALOGUE_SCRIPT_SERVER_GREETING",
] as const;

const QUICK_STARTER_STAGE = "DIALOGUE_SCRIPT_QUICK_STARTER";

export function resolveGreeting(
  catalog: CafeCatalogData | null,
  locale: string,
  npc?: NpcDto,
): string | null {
  const scripts = catalog?.dialogueScripts ?? [];
  const normalized = locale.toLowerCase();
  const roleStage = npc?.roleCode
    ? `DIALOGUE_SCRIPT_${npc.roleCode.toUpperCase()}_GREETING`
    : null;
  const candidates = roleStage
    ? [roleStage, ...GREETING_STAGES]
    : [...GREETING_STAGES];

  for (const stage of candidates) {
    const exact = scripts.find(
      (entry) =>
        entry.stage === stage && entry.language.toLowerCase() === normalized,
    );
    if (exact?.content.trim()) return exact.content.trim();
    const fallbackLocale = scripts.find((entry) => entry.stage === stage);
    if (fallbackLocale?.content.trim()) return fallbackLocale.content.trim();
  }
  return null;
}

export function resolveQuickStarters(
  catalog: CafeCatalogData | null,
  locale: string,
): string[] {
  const scripts = (catalog?.dialogueScripts ?? []).filter(
    (entry) => entry.stage === QUICK_STARTER_STAGE && entry.content.trim(),
  );
  const normalized = locale.toLowerCase();
  const exact = scripts.filter(
    (entry) => entry.language.toLowerCase() === normalized,
  );
  const source = exact.length > 0 ? exact : scripts;
  return Array.from(new Set(source.map((entry) => entry.content.trim())));
}

export function resolveDialogueScript(
  catalog: CafeCatalogData | null,
  locale: string,
  stage: string,
  replacements?: Record<string, string>,
): string | null {
  const scripts = catalog?.dialogueScripts ?? [];
  const normalized = locale.toLowerCase();
  const exact = scripts.find(
    (entry) =>
      entry.stage === stage && entry.language.toLowerCase() === normalized,
  );
  const match =
    exact ?? scripts.find((entry) => entry.stage === stage && entry.content);
  if (!match?.content.trim()) return null;

  let text = match.content.trim();
  if (replacements) {
    for (const [key, value] of Object.entries(replacements)) {
      text = text.replaceAll(`{${key}}`, value);
    }
  }
  return text;
}

export type LearningHintPhase =
  "greet" | "order" | "size" | "confirm" | "enjoy";

export type LearningStepHints = {
  goal: string | null;

  hints: string[];
};

export function resolveLearningStepHints(
  catalog: CafeCatalogData | null,
  locale: string,
  phase: LearningHintPhase,
  draftItem?: CafeCatalogItem | null,
): LearningStepHints {
  if (!catalog) return { goal: null, hints: [] };

  const quickStarters = resolveQuickStarters(catalog, locale);

  if (phase === "size" && draftItem && draftItem.variants.length > 0) {
    const goal = resolveDialogueScript(
      catalog,
      locale,
      "DIALOGUE_SCRIPT_GOAL_SIZE",
    );
    const template = resolveDialogueScript(
      catalog,
      locale,
      "DIALOGUE_SCRIPT_HINT_SIZE",
    );
    const hints = draftItem.variants.map((variant) =>
      template ? template.replaceAll("{size}", variant.name) : variant.name,
    );
    return { goal, hints };
  }

  if (phase === "confirm") {
    const goal = resolveDialogueScript(
      catalog,
      locale,
      "DIALOGUE_SCRIPT_GOAL_CONFIRM",
    );
    const raw = resolveDialogueScript(
      catalog,
      locale,
      "DIALOGUE_SCRIPT_HINT_CONFIRM",
    );
    const hints = raw
      ? raw
          .split("|")
          .map((part) => part.trim())
          .filter(Boolean)
      : [];
    return { goal, hints };
  }

  if (phase === "order") {
    const goal = resolveDialogueScript(
      catalog,
      locale,
      "DIALOGUE_SCRIPT_GOAL_ORDER",
    );
    const availableItems = catalog.items
      .filter((item) => item.available)
      .slice(0, 3);
    const orderHints: string[] = [];
    for (const item of availableItems) {
      const sampleVariant = item.variants[1] ?? item.variants[0];
      const itemLabel = sampleVariant
        ? `${sampleVariant.name} ${item.name}`
        : item.name;
      const phrase = resolveDialogueScript(
        catalog,
        locale,
        "DIALOGUE_SCRIPT_ORDER_REQUEST",
        { item: itemLabel },
      );
      if (phrase) orderHints.push(phrase);
    }
    return {
      goal,
      hints: orderHints.length > 0 ? orderHints : quickStarters,
    };
  }

  if (phase === "enjoy") {
    const goal = resolveDialogueScript(
      catalog,
      locale,
      "DIALOGUE_SCRIPT_GOAL_ORDER",
    );
    const thanks = resolveDialogueScript(
      catalog,
      locale,
      "DIALOGUE_SCRIPT_CUSTOMER_THANKS",
    );
    const hints = Array.from(
      new Set([...(thanks ? [thanks] : []), ...quickStarters.slice(0, 2)]),
    );
    return { goal, hints };
  }

  const goal = resolveDialogueScript(
    catalog,
    locale,
    "DIALOGUE_SCRIPT_GOAL_GREET",
  );
  return { goal, hints: quickStarters };
}

export function formatRoleLabel(roleCode?: string): string {
  if (!roleCode) return "Staff";
  return roleCode
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}
