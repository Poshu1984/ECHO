// Service-worker routing rules, kept as plain functions so they can be unit
// tested in Node. The build (vite.config.js → pwaPlugin.js) inlines this file
// into dist/sw.js with the `export` keywords removed, so it must stay
// dependency-free and must not reference `window` or `document`.

export const SHELL_PREFIX = "echo-shell-";
export const RUNTIME_CACHE = "echo-runtime-v1";
export const RUNTIME_MAX_ENTRIES = 300;
// Font slices get their own, larger cache so they never push out other files
// (Chinese alone has ~100 slices per weight; a learner uses a fraction of them).
export const FONT_CACHE = "echo-fonts-v1";
export const FONT_MAX_ENTRIES = 1200;
// Weak-signal guard: if the network has not answered a navigation within this
// time and a cached shell exists, open the cached shell instead of a blank page.
export const NAV_TIMEOUT_MS = 4000;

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

// Only keep responses that are safe to replay later. Sub-resources must never
// be HTML: `serve -s` answers unknown paths (an old /assets hash, a missing
// image) with index.html and a 200, which must not be stored under that URL.
export function cacheable(response, { allowHtml = false } = {}) {
  if (!(response && response.ok && response.status === 200 && response.type === "basic")) return false;
  if (allowHtml) return true;
  const type = (response.headers && response.headers.get && response.headers.get("Content-Type")) || "";
  return !type.includes("text/html");
}

export function cacheNameFor(url) {
  return /\.woff2?$/.test(new URL(url).pathname) ? FONT_CACHE : RUNTIME_CACHE;
}

export function maxEntriesFor(name) {
  return name === FONT_CACHE ? FONT_MAX_ENTRIES : RUNTIME_MAX_ENTRIES;
}

// Caches written by the first ECHO service worker (before this file existed).
export const LEGACY_CACHES = ["lingostep-v1"];
const RUNTIME_PREFIXES = ["echo-runtime-", "echo-fonts-"];
const KEEP = [RUNTIME_CACHE, FONT_CACHE];

// Old shell caches are dropped on activate; the runtime cache (hashed fonts
// and lazily loaded chunks) survives updates because its keys never collide.
// Only caches this app created are ever touched.
export function cachesToDelete(keys, currentShell) {
  return keys.filter((k) =>
    (k.startsWith(SHELL_PREFIX) && k !== currentShell)
    || (RUNTIME_PREFIXES.some((p) => k.startsWith(p)) && !KEEP.includes(k))
    || LEGACY_CACHES.includes(k));
}

// Oldest-first keys to evict so the runtime cache stays bounded.
export function trimList(keys, max = RUNTIME_MAX_ENTRIES) {
  return keys.length > max ? keys.slice(0, keys.length - max) : [];
}
