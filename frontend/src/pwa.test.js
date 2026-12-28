import { lineupImg, mascotImg } from "./brandImages.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { routeFor, cacheable, cachesToDelete, trimList, RUNTIME_CACHE, SHELL_PREFIX } from "./pwa/swCore.js";
import { buildPrecache, listPublic, renderSw, versionFor, coreSource } from "./pwa/pwaPlugin.js";
import { fetchJson, isNetworkError, readOnline, shouldDropSession, NETWORK } from "./pwa/net.js";

const ORIGIN = "https://echo.example";
const r = (path, extra = {}) => routeFor({ method: "GET", url: `${ORIGIN}${path}`, origin: ORIGIN, mode: "no-cors", destination: "", ...extra });

// ---------- routing ----------
test("routeFor: non-GET, cross-origin and API traffic is never intercepted", () => {
  assert.equal(r("/api/auth/me", { method: "POST" }), "bypass");
  assert.equal(r("/api/auth/me"), "bypass");
  assert.equal(r("/api/tts/voices?languageCode=ja-JP"), "bypass");
  assert.equal(routeFor({ method: "GET", url: "https://backend.example/api/llm/messages", origin: ORIGIN, mode: "cors" }), "bypass");
  assert.equal(routeFor({ method: "GET", url: "https://fonts.gstatic.com/x.woff2", origin: ORIGIN, mode: "cors" }), "bypass");
  assert.equal(r("/sw.js"), "bypass");
  assert.equal(routeFor({ method: "GET", url: "not a url", origin: ORIGIN }), "bypass");
});

test("routeFor: navigations are network-first (new deploys show up at once), even with a query", () => {
  assert.equal(r("/", { mode: "navigate", destination: "document" }), "network-first");
  assert.equal(r("/?utm=x", { mode: "navigate" }), "network-first");
  assert.equal(r("/some/deep/link", { mode: "navigate" }), "network-first");
});

test("routeFor: hashed build files are cache-first, other static files stale-while-revalidate", () => {
  assert.equal(r("/assets/index-abc123.js"), "cache-first");
  assert.equal(r("/assets/noto-sans-tc-12-400-normal-xyz.woff2"), "cache-first");
  assert.equal(r("/brand/mascots/koto.png"), "stale-while-revalidate");
  assert.equal(r("/manifest.webmanifest"), "stale-while-revalidate");
  assert.equal(r("/brand/x.png?v=2"), "bypass");
});

test("cacheable: sub-resources never store an HTML fallback page", () => {
  const html = { ok: true, status: 200, type: "basic", headers: { get: () => "text/html; charset=utf-8" } };
  assert.equal(cacheable(html), false);
  assert.equal(cacheable(html, { allowHtml: true }), true);
});

test("cacheable: only full same-origin 200 responses", () => {
  assert.equal(cacheable({ ok: true, status: 200, type: "basic" }), true);
  assert.equal(cacheable({ ok: true, status: 206, type: "basic" }), false);
  assert.equal(cacheable({ ok: false, status: 404, type: "basic" }), false);
  assert.equal(cacheable({ ok: true, status: 200, type: "opaque" }), false);
  assert.equal(cacheable(null), false);
});

test("cachesToDelete: drops old shells, old runtime versions and the legacy cache only", () => {
  const cur = `${SHELL_PREFIX}new`;
  const keys = [cur, `${SHELL_PREFIX}old`, RUNTIME_CACHE, "echo-runtime-v0", "lingostep-v1", "someone-else"];
  assert.deepEqual(cachesToDelete(keys, cur).sort(), [`${SHELL_PREFIX}old`, "echo-runtime-v0", "lingostep-v1"].sort());
});

test("trimList: evicts the oldest entries beyond the cap", () => {
  assert.deepEqual(trimList([1, 2, 3], 5), []);
  assert.deepEqual(trimList([1, 2, 3, 4, 5], 3), [1, 2]);
});

// ---------- build output ----------
test("buildPrecache: shell first, JS/CSS from the bundle, fonts left to runtime", () => {
  const list = buildPrecache(
    ["index.html", "assets/index-a.js", "assets/index-b.css", "assets/noto-sans-tc-0-400-normal-c.woff2", "assets/x.woff", "sw.js"],
    ["/manifest.webmanifest", "/brand/app/favicon.svg"],
  );
  assert.deepEqual(list, ["/", "/assets/index-a.js", "/assets/index-b.css", "/manifest.webmanifest", "/brand/app/favicon.svg"]);
});

test("listPublic: includes manifest, icons and mascots that exist on disk", () => {
  const files = listPublic(fileURLToPath(new URL("../public", import.meta.url)));
  assert.ok(files.includes("/manifest.webmanifest"));
  assert.ok(files.includes("/manifest-kids.webmanifest"), "kids install manifest works offline");
  assert.ok(files.includes("/brand/app-adult/echo-ripple-192.png"), "adult app icons precached");
  assert.ok(files.includes("/brand/logo/mark-primary.svg"), "kids header logo must work offline");
  assert.ok(files.includes("/brand/adult/logo/mark-primary.svg"), "adult header logo must work offline");
  assert.ok(files.some((f) => f.startsWith("/brand/mascots/")));
  // Every picture the app shows from brandImages.js works offline (all sizes),
  // while the heavy PNG fallbacks are not precached.
  for (const img of [lineupImg(), ...["koto", "pip", "nami"].flatMap((w) => ["hello", "focus", "celebrate"].map((l) => mascotImg(w, l)))]) {
    for (const part of img.srcSet.split(", ")) assert.ok(files.includes(part.split(" ")[0]), `${part} is precached`);
    assert.ok(!files.includes(img.src), `${img.src} fallback is not precached`);
  }
  assert.ok(files.includes("/brand/mascots/koto-hello.svg"), "SVG mascots still precached");
  assert.ok(files.includes("/brand/adult/mascots/nami-hello.svg"), "adult recoloured SVG mascot (kids-entry button) precached");
  assert.ok(!files.some((f) => f.endsWith(".md")));
  const manifest = JSON.parse(readFileSync(new URL("../public/manifest.webmanifest", import.meta.url)));
  for (const icon of manifest.icons) assert.ok(files.includes(icon.src), `manifest icon ${icon.src} is precached`);
});

test("adult PWA uses versioned ripple icons and kids keeps its own install identity", () => {
  const adult = JSON.parse(readFileSync(new URL("../public/manifest.webmanifest", import.meta.url)));
  const kids = JSON.parse(readFileSync(new URL("../public/manifest-kids.webmanifest", import.meta.url)));
  assert.equal(adult.id, "/");
  assert.equal(kids.id, "/kids/");
  assert.deepEqual(adult.icons.map((icon) => [icon.src, icon.sizes, icon.purpose]), [
    ["/brand/app-adult/echo-ripple-192.png", "192x192", "any"],
    ["/brand/app-adult/echo-ripple-512.png", "512x512", "any"],
    ["/brand/app-adult/echo-ripple-maskable-512.png", "512x512", "maskable"],
  ]);
  assert.ok(kids.icons.every((icon) => icon.src.startsWith("/brand/app/lingostep-")));
  for (const icon of adult.icons) {
    const png = readFileSync(new URL("../public" + icon.src, import.meta.url));
    const size = Number(icon.sizes.split("x")[0]);
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
    assert.equal(png[25], 2, "fully opaque RGB PNG");
  }
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(html.includes("/brand/app-adult/echo-ripple-180.png"));
  assert.ok(html.includes("/brand/app-adult/echo-ripple.svg"));
});

test("versionFor: changes whenever the file list or index.html changes", () => {
  const a = versionFor(["/", "/assets/a.js"], "<html>");
  assert.equal(a, versionFor(["/", "/assets/a.js"], "<html>"));
  assert.notEqual(a, versionFor(["/", "/assets/b.js"], "<html>"));
  assert.notEqual(a, versionFor(["/", "/assets/a.js"], "<html >"));
  assert.notEqual(versionFor(["/m.png"], "", [Buffer.from("old")]), versionFor(["/m.png"], "", [Buffer.from("new")]), "same name, new image");
});

test("fontLicenses: bundles the OFL text of every self-hosted family", async () => {
  const { fontLicenses, FONT_FAMILIES } = await import("./pwa/pwaPlugin.js");
  const text = fontLicenses(fileURLToPath(new URL("../node_modules", import.meta.url)), FONT_FAMILIES);
  for (const f of FONT_FAMILIES) assert.match(text, new RegExp(`@fontsource/${f}`));
  assert.match(text, /SIL OPEN FONT LICENSE/i);
});

test("coreSource strips exports so the core can be inlined into a classic script", () => {
  assert.equal(coreSource("export const A = 1;\nexport function f() {}\n"), "const A = 1;\nfunction f() {}\n");
});

// ---------- rendered service worker, run against fake browser APIs ----------
function fakeResponse(body, { status = 200, type = "basic", contentType = "text/html", redirected = false } = {}) {
  return {
    body, status, type, redirected, ok: status >= 200 && status < 300,
    headers: { get: (k) => (k.toLowerCase() === "content-type" ? contentType : null) },
    clone() { return fakeResponse(body, { status, type, contentType, redirected }); },
  };
}

function loadSw({ precache = ["/", "/assets/app.js"], network, timers = { setTimeout, clearTimeout } }) {
  const template = readFileSync(new URL("./pwa/sw-template.js", import.meta.url), "utf8");
  const core = readFileSync(new URL("./pwa/swCore.js", import.meta.url), "utf8");
  const src = renderSw({ template, core, precache, version: "test1" });
  const store = new Map(); // cacheName -> Map(url -> response)
  const keyOf = (req) => (typeof req === "string" ? new URL(req, ORIGIN).href : req.url);
  const open = async (name) => {
    if (!store.has(name)) store.set(name, new Map());
    const m = store.get(name);
    return {
      addAll: async (reqs) => { for (const q of reqs) m.set(keyOf(q), await network(keyOf(q))); },
      put: async (req, res) => { m.set(keyOf(req), res); },
      keys: async () => [...m.keys()],
      delete: async (k) => m.delete(k),
    };
  };
  const caches = {
    open,
    keys: async () => [...store.keys()],
    delete: async (k) => store.delete(k),
    match: async (req, opts = {}) => {
      const names = opts.cacheName ? [opts.cacheName] : [...store.keys()];
      for (const n of names) { const hit = store.get(n)?.get(keyOf(req)); if (hit) return hit; }
      return undefined;
    },
  };
  const listeners = {};
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type, fn) => { listeners[type] = fn; },
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
  };
  const ctx = {
    self, caches,
    fetch: async (req) => network(keyOf(req)),
    Request: class { constructor(url) { this.url = new URL(url, ORIGIN).href; } },
    Response: class { constructor(body, init) { Object.assign(this, fakeResponse(body, { status: init.status })); } },
    URL,
    ...timers,
  };
  vm.runInNewContext(src, ctx);
  const fire = async (type, extra = {}) => {
    let responded; const waits = [];
    const ev = { ...extra, waitUntil: (p) => waits.push(p), respondWith: (p) => { responded = p; } };
    listeners[type](ev);
    // A fetch answer must not wait for background cache writes.
    if (responded) return await responded;
    await Promise.all(waits);
    return undefined;
  };
  const request = (path, mode = "no-cors", method = "GET") => ({ url: `${ORIGIN}${path}`, mode, method, destination: mode === "navigate" ? "document" : "" });
  return { store, fire, request };
}

test("service worker: installs the shell, then opens offline from cache", async () => {
  let offline = false;
  const network = async (url) => {
    if (offline) throw new TypeError("Failed to fetch");
    return fakeResponse(`net:${url}`, { contentType: url.endsWith(".js") ? "text/javascript" : "text/html" });
  };
  const sw = loadSw({ network: (u) => network(u) });
  await sw.fire("install");
  assert.ok(sw.store.get("echo-shell-test1").has(`${ORIGIN}/`));
  assert.ok(sw.store.get("echo-shell-test1").has(`${ORIGIN}/assets/app.js`));

  offline = true;
  const page = await sw.fire("fetch", { request: sw.request("/lessons", "navigate") });
  assert.equal(page.body, `net:${ORIGIN}/`, "offline navigation gets the cached app shell");
  const js = await sw.fire("fetch", { request: sw.request("/assets/app.js") });
  assert.equal(js.body, `net:${ORIGIN}/assets/app.js`);
});

test("service worker: offline with nothing cached shows a friendly bilingual page, not a browser error", async () => {
  const sw = loadSw({ precache: [], network: async () => { throw new TypeError("offline"); } });
  const page = await sw.fire("fetch", { request: sw.request("/", "navigate") });
  assert.equal(page.status, 503);
  assert.match(page.body, /目前離線/);
  assert.match(page.body, /offline/);
});

test("service worker: never answers API calls or non-GET requests", async () => {
  const sw = loadSw({ network: async (u) => fakeResponse(u) });
  assert.equal(await sw.fire("fetch", { request: sw.request("/api/auth/me") }), undefined);
  assert.equal(await sw.fire("fetch", { request: sw.request("/assets/app.js", "no-cors", "POST") }), undefined);
});

test("service worker: a non-HTML navigation never replaces the cached shell", async () => {
  const sw = loadSw({
    network: async (u) => fakeResponse(`net:${u}`, { contentType: u.endsWith("webmanifest") ? "application/manifest+json" : "text/html" }),
  });
  await sw.fire("install");
  await sw.fire("fetch", { request: sw.request("/manifest.webmanifest", "navigate") });
  await new Promise((res) => setTimeout(res, 0));
  assert.equal(sw.store.get("echo-shell-test1").get(`${ORIGIN}/`).body, `net:${ORIGIN}/`);
});

test("service worker: a stalled network falls back to the cached shell instead of a blank page", async () => {
  let stalled = false;
  const network = (u) => (stalled ? new Promise(() => {}) : Promise.resolve(fakeResponse(`net:${u}`)));
  const sw = loadSw({ network, timers: { setTimeout: (fn) => { fn(); return 0; }, clearTimeout: () => {} } });
  await sw.fire("install");
  stalled = true;
  const page = await sw.fire("fetch", { request: sw.request("/", "navigate") }).catch((e) => e);
  assert.equal(page.body, `net:${ORIGIN}/`);
});

test("service worker: a 5xx page during a deploy restart opens the cached app instead", async () => {
  let down = false;
  const sw = loadSw({ network: async (u) => (down ? fakeResponse("502 Bad Gateway", { status: 502 }) : fakeResponse(`net:${u}`)) });
  await sw.fire("install");
  down = true;
  const page = await sw.fire("fetch", { request: sw.request("/", "navigate") });
  assert.equal(page.body, `net:${ORIGIN}/`);
});

test("service worker: an HTML fallback served for a missing asset is not cached under that URL", async () => {
  const sw = loadSw({ precache: [], network: async (u) => fakeResponse(`index-for:${u}`, { contentType: "text/html" }) });
  await sw.fire("fetch", { request: sw.request("/assets/index-OLDHASH.js") });
  await sw.fire("fetch", { request: sw.request("/brand/missing.png") });
  await new Promise((res) => setTimeout(res, 0));
  for (const m of sw.store.values()) assert.equal(m.size, 0);
});

test("service worker: precached files are refreshed in the shell cache, not duplicated", async () => {
  let n = 0;
  const sw = loadSw({ precache: ["/manifest.webmanifest"], network: async (u) => fakeResponse(`v${++n}:${u}`, { contentType: "application/json" }) });
  await sw.fire("install");
  const first = await sw.fire("fetch", { request: sw.request("/manifest.webmanifest") });
  assert.equal(first.body, `v1:${ORIGIN}/manifest.webmanifest`, "served from cache immediately");
  await new Promise((res) => setTimeout(res, 0));
  assert.equal(sw.store.get("echo-shell-test1").get(`${ORIGIN}/manifest.webmanifest`).body, `v2:${ORIGIN}/manifest.webmanifest`);
  assert.equal(sw.store.get(RUNTIME_CACHE), undefined);
});

test("service worker: activate removes the old shell and the legacy cache but keeps fonts", async () => {
  const sw = loadSw({ network: async (u) => fakeResponse(u) });
  sw.store.set("echo-shell-old", new Map());
  sw.store.set("lingostep-v1", new Map());
  sw.store.set(RUNTIME_CACHE, new Map([["font", 1]]));
  await sw.fire("install");
  await sw.fire("activate");
  assert.deepEqual([...sw.store.keys()].sort(), ["echo-shell-test1", RUNTIME_CACHE].sort());
});

test("service worker: fonts fetched once are served from the runtime cache afterwards", async () => {
  let calls = 0;
  let offline = false;
  const sw = loadSw({
    precache: [],
    network: async (u) => {
      if (offline) throw new TypeError("offline");
      calls += 1;
      return fakeResponse(`font:${u}`, { contentType: "font/woff2" });
    },
  });
  const font = "/assets/noto-sans-tc-5-400-normal-abc.woff2";
  await sw.fire("fetch", { request: sw.request(font) });
  await new Promise((res) => setTimeout(res, 0));
  offline = true;
  const again = await sw.fire("fetch", { request: sw.request(font) });
  assert.equal(again.body, `font:${ORIGIN}${font}`);
  assert.equal(calls, 1);
  assert.ok(sw.store.get("echo-fonts-v1").has(`${ORIGIN}${font}`), "fonts live in their own cache");
});

// ---------- network errors & session ----------
test("fetchJson: unreachable server becomes status 0 / NETWORK", async () => {
  await assert.rejects(
    fetchJson(async () => { throw new TypeError("Failed to fetch"); }, "/x"),
    (err) => err.status === 0 && err.code === NETWORK && isNetworkError(err),
  );
});

test("fetchJson: keeps the existing error shape for HTTP errors and passes data through", async () => {
  const res = (status, body) => async () => ({ ok: status < 400, status, statusText: "S", json: async () => body });
  assert.deepEqual(await fetchJson(res(200, { a: 1 }), "/x"), { a: 1 });
  await assert.rejects(fetchJson(res(401, { error: "UNAUTHORIZED" }), "/x"), (e) => e.status === 401 && e.code === "UNAUTHORIZED" && e.message === "UNAUTHORIZED");
  await assert.rejects(fetchJson(res(429, { error: { message: "quota" } }), "/x"), (e) => e.status === 429 && e.message === "quota");
  await assert.rejects(
    fetchJson(async () => ({ ok: false, status: 502, statusText: "Bad Gateway", json: async () => { throw new Error("html"); } }), "/x"),
    (e) => e.status === 502 && e.message === "Bad Gateway" && !isNetworkError(e),
  );
});

test("fetchJson: an aborted request stays an AbortError", async () => {
  const abort = Object.assign(new Error("aborted"), { name: "AbortError" });
  await assert.rejects(fetchJson(async () => { throw abort; }, "/x"), (e) => e === abort);
});

test("shouldDropSession: only a 401 from our backend signs the learner out", () => {
  assert.equal(shouldDropSession({ status: 401 }), true);
  for (const status of [0, 403, 429, 500, 502, 503, undefined]) assert.equal(shouldDropSession({ status }), false, `status ${status}`);
  assert.equal(shouldDropSession(null), false);
});

test("readOnline: treats a missing navigator as online", () => {
  assert.equal(readOnline(undefined), true);
  assert.equal(readOnline({ onLine: true }), true);
  assert.equal(readOnline({ onLine: false }), false);
});

test("index.html no longer loads anything from Google Fonts", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.doesNotMatch(html, /fonts\.(googleapis|gstatic)\.com/);
});

test("every UI language has the offline notices", async () => {
  const { t, UI_LANGS } = await import("./i18n.js");
  for (const { id } of UI_LANGS) {
    for (const key of ["offlineBanner", "offlineLogin", "offlineAction", "offlineFallback", "offlineLookup"]) {
      const v = t(id, key);
      assert.ok(v && v !== key, `${id}.${key}`);
      if (id !== "zh") assert.notEqual(v, t("zh", key), `${id}.${key} is translated`);
    }
  }
});

test("stripWoffFallback: keeps woff2, drops the woff fallback", async () => {
  const { stripWoffFallback } = await import("./pwa/pwaPlugin.js");
  const css = "src: url(./files/a-400-normal.woff2) format('woff2'), url(./files/a-400-normal.woff) format('woff');";
  assert.equal(stripWoffFallback(css), "src: url(./files/a-400-normal.woff2) format('woff2');");
});
