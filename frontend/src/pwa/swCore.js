// Service-worker routing rules, kept as plain functions so they can be unit
// tested in Node. The build (vite.config.js → pwaPlugin.js) inlines this file
// into dist/sw.js with the `export` keywords removed, so it must stay
// dependency-free and must not reference `window` or `document`.

export const SHELL_PREFIX = "echo-shell-";
export const RUNTIME_CACHE = "echo-runtime-v1";
export const RUNTIME_MAX_ENTRIES = 300;

// Decide how a GET request should be served. Returns one of:
//   "bypass"        – let the browser handle it (no respondWith at all)
//   "network-first" – app navigations: always try the network so a new deploy
//                     shows up immediately; fall back to the cached shell offline
//   "cache-first"   – content-hashed build files (/assets/*): never change
//   "stale-while-revalidate" – other same-origin static files (icons, brand)
export function routeFor({ method, url, mode, origin, destination }) {
  if (method !== "GET") return "bypass";
  let u;
  try {
    u = new URL(url);
  } catch {
    return "bypass";
  }
  if (u.origin !== origin) return "bypass"; // API, TTS and anything third-party
  if (u.pathname.startsWith("/api/")) return "bypass";
  if (u.pathname === "/sw.js") return "bypass";
  if (mode === "navigate" || destination === "document") return "network-first";
  if (u.search && !u.pathname.startsWith("/assets/")) return "bypass";
  if (u.pathname.startsWith("/assets/")) return "cache-first";
  return "stale-while-revalidate";
}

// Only keep responses that are safe to replay later.
export function cacheable(response) {
  return Boolean(response && response.ok && response.status === 200 && response.type === "basic");
}

// Caches written by the first ECHO service worker (before this file existed).
export const LEGACY_CACHES = ["lingostep-v1"];
const RUNTIME_PREFIX = "echo-runtime-";

// Old shell caches are dropped on activate; the runtime cache (hashed fonts
// and lazily loaded chunks) survives updates because its keys never collide.
// Only caches this app created are ever touched.
export function cachesToDelete(keys, currentShell) {
  return keys.filter((k) =>
    (k.startsWith(SHELL_PREFIX) && k !== currentShell)
    || (k.startsWith(RUNTIME_PREFIX) && k !== RUNTIME_CACHE)
    || LEGACY_CACHES.includes(k));
}

// Oldest-first keys to evict so the runtime cache stays bounded.
export function trimList(keys, max = RUNTIME_MAX_ENTRIES) {
  return keys.length > max ? keys.slice(0, keys.length - max) : [];
}
