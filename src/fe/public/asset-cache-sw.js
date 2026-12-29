const CACHE_NAME = "lifelingo-3d-assets-v1";

const CACHEABLE_PREFIXES = [
  "/assets/3d/",
  "/assets/audio/",
  "/assets/cafe-real/",
  "/assets/brands/",
];

const CACHEABLE_EXT_RE =
  /\.(glb|gltf|bin|hdr|ktx2|webp|png|jpe?g|mp3|wav|ogg|json)$/i;

function isCacheableAsset(request) {
  if (request.method !== "GET") return false;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return false;
  if (!CACHEABLE_EXT_RE.test(url.pathname)) return false;
  return CACHEABLE_PREFIXES.some((prefix) => url.pathname.startsWith(prefix));
}

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith("lifelingo-3d-assets-") && key !== CACHE_NAME,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (!isCacheableAsset(event.request)) return;
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(event.request);
      if (cached) return cached;
      const response = await fetch(event.request);
      if (response.ok && response.status === 200) {
        void cache.put(event.request, response.clone());
      }
      return response;
    }),
  );
});
