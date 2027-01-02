import type { CafeCatalogData } from "../../../contracts/cafeCatalog";

const MAX_HINTS_LENGTH = 600;

const GENERIC_SHOP_TRIGGERS: Record<string, readonly string[]> = {
  en: ["menu", "order", "confirm", "cancel", "yes", "no", "please"],
  vi: ["menu", "thực đơn", "đặt món", "xác nhận", "hủy", "có", "không"],
  ja: ["メニュー", "注文", "確認", "キャンセル", "はい", "いいえ"],
  zh: ["菜单", "点单", "确认", "取消", "好的", "不要"],
};

function primaryLanguage(locale: string): string {
  return (locale || "en").split("-")[0].toLowerCase();
}

export function buildSpeechHints(
  catalog: CafeCatalogData | null,
  locale: string,
): string | undefined {
  const seen = new Set<string>();
  const terms: string[] = [];

  const pushTerm = (raw: string | null | undefined) => {
    const cleaned = raw?.trim();
    if (!cleaned) return;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    terms.push(cleaned);
  };

  const lang = primaryLanguage(locale);
  const triggers = GENERIC_SHOP_TRIGGERS[lang] ?? GENERIC_SHOP_TRIGGERS.en;
  for (const trigger of triggers) {
    pushTerm(trigger);
  }

  if (catalog) {
    for (const item of catalog.items) {
      if (!item.available) continue;
      pushTerm(item.name);
      for (const variant of item.variants) {
        pushTerm(variant.name);
      }
      for (const group of item.modifierGroups) {
        for (const option of group.options) {
          if (option.available) {
            pushTerm(option.name);
          }
        }
      }
    }
  }

  if (terms.length === 0) return undefined;

  let result = "";
  for (const term of terms) {
    const next = result ? `${result}, ${term}` : term;
    if (next.length > MAX_HINTS_LENGTH) break;
    result = next;
  }
  return result || undefined;
}
