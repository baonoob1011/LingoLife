import type { CafeCatalogData } from "../../contracts/cafeCatalog";
import { apiFetch } from "../../infrastructure/apiClient";

export function loadJuniperCafeCatalog(
  locale: string,
  signal?: AbortSignal,
): Promise<CafeCatalogData> {
  const normalizedLocale = Intl.getCanonicalLocales(locale || "en-US")[0];
  return apiFetch<CafeCatalogData>(
    `/stores/by-code/JUNIPER_COFFEE/catalogs/JUNIPER_MENU?locale=${encodeURIComponent(normalizedLocale)}`,
    { signal },
  );
}
