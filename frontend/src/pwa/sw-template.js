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

async function putRuntime(request, response) {
  if (!cacheable(response)) return;
  try {
    const cache = await caches.open(RUNTIME_CACHE);
    await cache.put(request, response);
    const keys = await cache.keys();
    await Promise.all(trimList(keys).map((k) => cache.delete(k)));
  } catch {
    /* quota or private mode: serving still works without the cache */
  }
}

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    const html = (response.headers.get("Content-Type") || "").includes("text/html");
    if (html && cacheable(response) && !response.redirected) {
      const copy = response.clone();
      caches.open(SHELL_CACHE).then((c) => c.put(SHELL_URL, copy)).catch(() => {});
    }
    return response;
  } catch {
    const cached = await caches.match(SHELL_URL, { cacheName: SHELL_CACHE }) || await caches.match(SHELL_URL);
    if (cached) return cached;
    return new Response("<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width'><title>ECHO</title><p style='font:16px sans-serif;padding:24px'>目前離線，連上網路後再打開 ECHO。<br>You are offline. Connect to the internet and open ECHO again.</p>", {
      status: 503,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  putRuntime(request, response.clone());
  return response;
}

async function staleWhileRevalidate(request, event) {
  const cached = await caches.match(request);
  const refresh = fetch(request).then((response) => {
    putRuntime(request, response.clone());
    return response;
  });
  if (cached) {
    event.waitUntil(refresh.catch(() => {}));
    return cached;
  }
  return refresh;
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
  if (route === "network-first") event.respondWith(networkFirst(req));
  else if (route === "cache-first") event.respondWith(cacheFirst(req));
  else event.respondWith(staleWhileRevalidate(req, event));
});
