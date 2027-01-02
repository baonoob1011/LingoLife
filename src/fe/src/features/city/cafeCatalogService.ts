import type { CafeCatalogData } from "../../contracts/cafeCatalog";
import { apiFetch } from "../../infrastructure/apiClient";

function normalizeLocale(locale: string): string {
  try {
    return Intl.getCanonicalLocales(locale || "en-US")[0] ?? "en-US";
  } catch {
    return "en-US";
  }
}

export function loadJuniperCafeCatalog(
  locale: string,
  signal?: AbortSignal,
): Promise<CafeCatalogData> {
  const normalizedLocale = normalizeLocale(locale);
  return apiFetch<CafeCatalogData>(
    `/api/stores/by-code/JUNIPER_COFFEE/catalogs/JUNIPER_MENU?locale=${encodeURIComponent(normalizedLocale)}`,
    { signal },
  );
}
