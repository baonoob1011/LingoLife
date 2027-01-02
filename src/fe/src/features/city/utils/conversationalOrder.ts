import type { CafeCatalogVariant } from "../../../contracts/cafeCatalog";

const CONFIRM_PHRASES = new Set([
  "yes",
  "yeah",
  "yep",
  "yup",
  "sure",
  "ok",
  "okay",
  "confirm",
  "confirmed",
  "pay",
  "yes please",
  "yes confirm",
  "yes confirm please",
  "confirm please",
  "confirm order",
  "confirm order please",
  "place order",
  "place order please",
  "sounds good",
  "go ahead",
  "go ahead please",
  "thats right",
  "that is right",
  "correct",
  "pay now",
  "co",
  "vang",
  "da",
  "dong y",
  "xac nhan",
  "xac nhan don",
  "vang xac nhan",
  "vang xac nhan don",
  "vang xac nhan don nhe",
  "da xac nhan",
  "duoc",
  "thanh toan",
  "dat mon",
  "chot don",
  "はい",
  "お願いします",
  "はい お願いします",
  "確認",
  "確定",
  "好",
  "好的",
  "确认",
  "是的",
  "下单",
  "好的 请确认下单",
  "请确认下单",
]);

const CANCEL_PHRASES = new Set([
  "no",
  "nope",
  "nah",
  "cancel",
  "cancel that",
  "cancel order",
  "no cancel",
  "no cancel that",
  "never mind",
  "nevermind",
  "change",
  "wait",
  "stop",
  "no thanks",
  "no thank you",
  "khong",
  "huy",
  "huy don",
  "khong huy",
  "khong huy giup minh",
  "huy giup minh",
  "doi mon",
  "thoi",
  "いいえ",
  "キャンセル",
  "いいえ キャンセルします",
  "キャンセルします",
  "やめる",
  "不要",
  "取消",
  "不要了 请取消",
  "请取消",
  "换一个",
]);

export function normalizeUtterance(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function formatOrderMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

function variantAliases(normalizedVariant: string): string[] {
  switch (normalizedVariant) {
    case "small":
      return ["co nho", "size nho", "nho"];
    case "medium":
      return ["co vua", "size vua", "vua"];
    case "large":
      return ["co lon", "size lon", "lon"];
    default:
      return [];
  }
}

export function matchVariantFromMessage(
  message: string,
  variants: CafeCatalogVariant[],
): CafeCatalogVariant | null {
  const normalized = normalizeUtterance(message);
  if (!normalized || variants.length === 0) return null;

  const padded = ` ${normalized} `;
  const sorted = [...variants].sort(
    (left, right) => right.name.length - left.name.length,
  );
  for (const variant of sorted) {
    const variantPhrase = normalizeUtterance(variant.name);
    if (variantPhrase && padded.includes(` ${variantPhrase} `)) {
      return variant;
    }
    for (const alias of variantAliases(variantPhrase)) {
      if (padded.includes(` ${alias} `)) {
        return variant;
      }
    }
  }
  return null;
}

export function matchOrderIntent(message: string): "confirm" | "cancel" | null {
  const normalized = normalizeUtterance(message);
  if (!normalized || /[?？]/.test(message)) return null;

  if (CONFIRM_PHRASES.has(normalized)) return "confirm";
  if (CANCEL_PHRASES.has(normalized)) return "cancel";

  const trimmed = normalized
    .replace(/(?: please| nhe| nha| a| di| giup minh| giup toi)+$/, "")
    .trim();
  if (trimmed && trimmed !== normalized) {
    if (CONFIRM_PHRASES.has(trimmed)) return "confirm";
    if (CANCEL_PHRASES.has(trimmed)) return "cancel";
  }

  return null;
}

function extractPositiveClause(message: string): string {
  const raw = message
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase();
  const parts = raw
    .split(/[,;—-]|\b(?:but|instead|nhung|ma)\b/)
    .map((part) => normalizeUtterance(part))
    .filter(Boolean);
  const positive = parts.filter(
    (part) =>
      !/^(?:not |no |sorry not |instead of |khong phai |thay vi )/.test(part),
  );
  return positive.length > 0 ? positive.join(" ") : normalizeUtterance(message);
}

const KEEP_SIZE_PATTERN =
  /(?:keep (?:the )?(?:same )?size|same size|giu size cu|giu nguyen size)/;

export function draftSelection<
  T extends {
    productCode: string;
    name: string;
    available: boolean;
    variants: CafeCatalogVariant[];
  },
>(
  message: string,
  current: T,
  items: T[],
  currentVariant: CafeCatalogVariant | null = null,
) {
  if (/[?？]/.test(message)) return null;
  const fullNormalized = normalizeUtterance(message);
  if (!fullNormalized) return null;

  const keepSize = KEEP_SIZE_PATTERN.test(fullNormalized);
  const positive = extractPositiveClause(message);
  const cleaned = positive
    .replace(
      /^(?:actually |instead |sorry |wait |no (?=i want |switch to |make it |give me ))*/,
      "",
    )
    .replace(
      /(?:keep (?:the )?(?:same )?size|same size|giu size cu|giu nguyen size)\s*/g,
      "",
    )
    .replace(
      /^(?:make (?:that|it)|change (?:that|it) to|switch to|give me|i(?: ll take| want| would like| meant)|doi mon sang|doi sang|doi thanh|cho toi|cho minh|cho em|toi muon|minh muon|em muon|em lay|minh lay) /,
      "",
    )
    .replace(/^(?:a |an |one |mot |ly |size |co )+/, "")
    .replace(/(?: please| instead| nhe| nha| di| a| ban| anh| co)+$/, "")
    .trim();

  const available = items.filter((item) => item.available);
  const matchedItems = available
    .filter((item) => {
      const name = normalizeUtterance(item.name);
      return (
        cleaned === name ||
        ` ${cleaned} `.includes(` ${name} `) ||
        (name.startsWith("banh ") &&
          ` ${cleaned} `.includes(` ${name.slice(5)} `))
      );
    })
    .sort((a, b) => b.name.length - a.name.length);

  const uniqueItems = matchedItems.filter(
    (item, idx) =>
      !matchedItems
        .slice(0, idx)
        .some((longer) =>
          normalizeUtterance(longer.name).includes(
            normalizeUtterance(item.name),
          ),
        ),
  );

  if (uniqueItems.length === 1) {
    const item = uniqueItems[0];
    let variant = matchVariantFromMessage(cleaned, item.variants);
    if (!variant && keepSize && currentVariant) {
      variant =
        item.variants.find(
          (v) =>
            normalizeUtterance(v.name) ===
            normalizeUtterance(currentVariant.name),
        ) ?? null;
    }
    if (
      cleaned === normalizeUtterance(item.name) ||
      variant !== null ||
      positive !== fullNormalized ||
      keepSize ||
      /(?:make |change |switch |want |would like |take |give me |doi |cho |muon |lay )/.test(
        positive,
      )
    ) {
      return { item, variant };
    }
  }

  // Size-only change on current item (e.g., "Small instead", "Cỡ vừa nhé", "Đổi sang cỡ lớn")
  if (uniqueItems.length === 0 && current.variants.length > 0) {
    const explicitVariant = matchVariantFromMessage(cleaned, current.variants);
    if (explicitVariant) {
      const matchedCount = current.variants.filter((v) =>
        matchVariantFromMessage(cleaned, [v]),
      ).length;
      if (matchedCount === 1) {
        return { item: current, variant: explicitVariant };
      }
    }
  }

  return null;
}
