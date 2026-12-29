const SW_URL = "/asset-cache-sw.js";

/**
 * Registers the static 3D/audio asset cache Service Worker so repeat visits
 * serve `.glb`, textures, and audio directly from local Cache Storage.
 */
export function registerAssetCacheServiceWorker(): void {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  const isSecureOrLocal =
    window.location.protocol === "https:" ||
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1";
  if (!isSecureOrLocal) return;

  window.addEventListener(
    "load",
    () => {
      navigator.serviceWorker.register(SW_URL, { scope: "/" }).catch(() => {
        // Non-fatal: app works normally without Service Worker caching
      });
    },
    { once: true },
  );
}
