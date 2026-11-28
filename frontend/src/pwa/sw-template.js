/* ECHO service worker — generated at build time by src/pwa/pwaPlugin.js.
 * Do not edit dist/sw.js by hand; edit src/pwa/sw-template.js and swCore.js. */
const VERSION = "__VERSION__";
const PRECACHE = __PRECACHE__;
const SHELL_URL = "/";

/*__CORE__*/

const SHELL_CACHE = SHELL_PREFIX + VERSION;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE.map((u) => new Request(u, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(cachesToDelete(keys, SHELL_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Writes a response into the right cache; `track` keeps the worker alive
// until the write finishes (event.waitUntil registered synchronously).
function store(track, cacheName, request, response) {
  track((async () => {
    try {
      const cache = await caches.open(cacheName);
      await cache.put(request, response);
      if (cacheName !== SHELL_CACHE) {
        const keys = await cache.keys();
        await Promise.all(trimList(keys, maxEntriesFor(cacheName)).map((k) => cache.delete(k)));
      }
    } catch {
      /* quota or private mode: serving still works without the cache */
    }
  })());
}

function cachedShell() {
  return caches.match(SHELL_URL, { cacheName: SHELL_CACHE }).then((hit) => hit || caches.match(SHELL_URL));
}

function offlinePage() {
  return new Response("<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width'><title>ECHO</title><p style='font:16px sans-serif;padding:24px'>目前離線，連上網路後再打開 ECHO。<br>You are offline. Connect to the internet and open ECHO again.</p>", {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

async function networkFirst(request, track) {
  const shell = await cachedShell();
  const network = fetch(request).then((response) => {
    const html = (response.headers.get("Content-Type") || "").includes("text/html");
    if (html && cacheable(response, { allowHtml: true }) && !response.redirected) {
      store(track, SHELL_CACHE, SHELL_URL, response.clone());
    }
    return response;
  });
  track(network.catch(() => {}));
  if (!shell) return network.catch(offlinePage);
  let timer;
  const slow = new Promise((resolve) => { timer = setTimeout(() => resolve(shell), NAV_TIMEOUT_MS); });
  try {
    const response = await Promise.race([network, slow]);
    // A restarting deploy answers with the platform's 5xx page: open the app instead.
    return response.status >= 500 ? shell : response;
  } catch {
    return shell;
  } finally {
    clearTimeout(timer);
  }
}

async function cacheFirst(request, track) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (cacheable(response)) store(track, cacheNameFor(request.url), request, response.clone());
  return response;
}

// Precached files are read from and refreshed in the shell cache, everything
// else in the runtime cache, so one URL never lives in two caches.
async function staleWhileRevalidate(request, track) {
  const inShell = await caches.match(request, { cacheName: SHELL_CACHE });
  const cacheName = inShell ? SHELL_CACHE : cacheNameFor(request.url);
  const cached = inShell || await caches.match(request, { cacheName });
  const refresh = fetch(request).then((response) => {
    if (cacheable(response)) store(track, cacheName, request, response.clone());
    return response;
  });
  track(refresh.catch(() => {}));
  return cached || refresh;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const route = routeFor({
    method: req.method,
    url: req.url,
    mode: req.mode,
    destination: req.destination,
    origin: self.location.origin,
  });
  if (route === "bypass") return;
  // Register waitUntil synchronously (older Safari rejects late calls) and let
  // the handlers add background work (cache writes) to it.
  const pending = [];
  let settle;
  const gate = new Promise((resolve) => { settle = resolve; });
  const track = (p) => { pending.push(p); };
  event.waitUntil(gate.then(async () => { while (pending.length) await Promise.allSettled(pending.splice(0)); }));
  const handler = route === "network-first" ? networkFirst : route === "cache-first" ? cacheFirst : staleWhileRevalidate;
  const response = handler(req, track);
  response.then(settle, settle);
  event.respondWith(response);
});
