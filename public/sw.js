/* =====================================================================
   HealthKiosk NG — Service Worker
   - Never caches navigation HTML documents (always network no-store)
   - Cache-first only for valid immutable hashed Vite assets (.js/.woff2)
   - Network-first for stylesheets & runtime metadata
   - Never intercepts /downloads/*.apk installers
   - Immediate skipWaiting + clients.claim on update, purging prior caches
   ===================================================================== */

const SW_VERSION = "healthkiosk-sw-v3";
const STATIC_CACHE = SW_VERSION + "-static";

const IMMUTABLE_EXTENSIONS = [".js", ".mjs", ".woff2", ".woff", ".ttf"];
const NETWORK_NO_CACHE_URLS = [
  "/",
  "/index.html",
  "/manifest.json",
  "/build-meta.json",
  "/downloads/app-release.json",
];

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
            .filter((key) => key !== STATIC_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== "GET" || url.origin !== self.location.origin) {
    return;
  }

  // Never intercept APK binary downloads or navigation requests for installers
  if (url.pathname.startsWith("/downloads/") && url.pathname.endsWith(".apk")) {
    return;
  }

  // Navigations and root/metadata documents always fetch fresh from network
  if (
    request.mode === "navigate" ||
    NETWORK_NO_CACHE_URLS.some((u) => url.pathname === u)
  ) {
    event.respondWith(fetch(request, { cache: "no-store" }));
    return;
  }

  if (url.pathname.toLowerCase().endsWith(".css")) {
    event.respondWith(networkFirstStylesheet(request));
    return;
  }

  if (IMMUTABLE_EXTENSIONS.some((ext) => url.pathname.endsWith(ext))) {
    event.respondWith(cacheFirst(request));
    return;
  }

  event.respondWith(fetch(request));
});

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached && hasExpectedAssetType(request, cached)) return cached;
  if (cached) await cache.delete(request);

  const response = await fetch(request, { cache: "no-cache" });
  if (hasExpectedAssetType(request, response)) {
    await cache.put(request, response.clone());
  }
  return response;
}

async function networkFirstStylesheet(request) {
  const cache = await caches.open(STATIC_CACHE);
  try {
    const response = await fetch(request, { cache: "no-store" });
    if (hasExpectedAssetType(request, response)) {
      await cache.put(request, response.clone());
      return response;
    }
    const cached = await cache.match(request);
    return cached && hasExpectedAssetType(request, cached) ? cached : response;
  } catch (error) {
    const cached = await cache.match(request);
    if (cached && hasExpectedAssetType(request, cached)) return cached;
    throw error;
  }
}

function hasExpectedAssetType(request, response) {
  if (!response.ok) return false;
  const pathname = new URL(request.url).pathname.toLowerCase();
  const contentType = (response.headers.get("content-type") || "")
    .split(";", 1)[0]
    .trim()
    .toLowerCase();

  if (pathname.endsWith(".css")) return contentType === "text/css";
  if (pathname.endsWith(".js") || pathname.endsWith(".mjs")) {
    return [
      "text/javascript",
      "application/javascript",
      "text/ecmascript",
      "application/ecmascript",
      "application/x-javascript",
    ].includes(contentType);
  }
  return true;
}

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});
