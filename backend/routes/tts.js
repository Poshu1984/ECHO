import { Router } from "express";
import { adminMiddleware, assertQuota, consumeQuota, isFreeUser, quotaLeft } from "../store.js";
import { costReport, decide, noteTtsChars, siteCapProblem } from "../costGuard.js";
import { beginCall, concurrencyProblem, guardMode, guardReport, noteCheck, noteOutcome, refusal, synthesizeProblem } from "../ttsGuard.js";

const router = Router();
// Base URL override exists only so the API tests can point at a local mock.
const TTS_ROOT = (process.env.TTS_API_BASE || "https://texttospeech.googleapis.com").replace(/\/$/, "");
const TTS_V1 = `${TTS_ROOT}/v1`;
const TTS_BETA = `${TTS_ROOT}/v1beta1`;

// Sentence-parts synthesis limits (one quota unit per request).
export const PARTS_MAX = 16;
export const PARTS_MAX_CHARS = 5000;
const VOICE_NAME = /^[a-z]{2,3}-[A-Z]{2}-(Chirp3-HD|Neural2|Wavenet|Standard)-[A-Za-z0-9]+$/;
const partCache = new Map();
const PART_CACHE_MAX = 400;
// Memory guard: cap the cache by size as well as by count.
const PART_CACHE_MAX_BYTES = 50 * 1024 * 1024;
let partCacheBytes = 0;
// At most this many sentences are sent to Google at the same time, so one
// tap never bursts past Google's per-minute request limit.
export const PARTS_CONCURRENCY = 6;
const GOOGLE_TIMEOUT_MS = Number(process.env.TTS_TIMEOUT_MS) || 15000;

function cacheGet(key) {
  const hit = partCache.get(key);
  if (!hit) return null;
  partCache.delete(key);
  partCache.set(key, hit);
  return hit;
}

function cacheSet(key, value) {
  if (partCache.has(key)) partCacheBytes -= partCache.get(key).length;
  partCache.set(key, value);
  partCacheBytes += value.length;
  while (partCache.size > PART_CACHE_MAX || partCacheBytes > PART_CACHE_MAX_BYTES) {
    const oldest = partCache.keys().next().value;
    partCacheBytes -= partCache.get(oldest).length;
    partCache.delete(oldest);
  }
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next;
      next += 1;
      out[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

function apiKey() {
  const key = (process.env.GOOGLE_TTS_API_KEY || "").trim();
  if (!key || key === "your_key_here") return "";
  return key;
}

function requireApiKey(res) {
  const key = apiKey();
  if (!key) {
    res.status(500).json({
      error: "GOOGLE_TTS_API_KEY is not configured on the server",
    });
    return null;
  }
  return key;
}

async function postGoogle(base, key, googleBody) {
  const url = new URL(`${base}/text:synthesize`);
  url.searchParams.set("key", key);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), GOOGLE_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(googleBody),
      signal: ctrl.signal,
    });
    // Read the body under the same timeout, so a stalled download can't
    // hold a call open forever.
    const text = await res.text();
    return new Response(text, { status: res.status });
  } catch (error) {
    if (error?.name === "AbortError") {
      return new Response(JSON.stringify({ error: "TTS_TIMEOUT" }), { status: 504 });
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function readJsonResponse(googleRes) {
  const text = await googleRes.text();
  try {
    return { status: googleRes.status, body: JSON.parse(text) };
  } catch {
    return { status: googleRes.status, body: { error: text || "Unknown error from TTS service" } };
  }
}

// Runs the usage guard for one paid call (bodyProblem is a function so off
// mode does no checking at all). Returns a release function, or
// null when the request was refused (enforce mode only; the response has
// been sent). In shadow mode it only counts and logs.
function guard(req, res, route, bodyProblem = null) {
  const mode = guardMode();
  if (mode !== "off") {
    const reason = (bodyProblem ? bodyProblem() : "") || concurrencyProblem(req.auth.sub, quotaLeft(req.auth.sub, "tts"));
    noteCheck(route, reason);
    if (reason) {
      req.ttsGuardFlag = reason;
      console.log(`[tts-guard] mode=${mode} route=${route} ${mode === "enforce" ? "refused" : "would_refuse"}=${reason}`);
      if (mode === "enforce") {
        const { status, body } = refusal(reason);
        res.status(status).json(body);
        return null;
      }
    }
  }
  return beginCall(req.auth.sub);
}

// Owner-only: what the guard has flagged since the last restart (counts).
router.get("/guard-report", adminMiddleware, (_req, res) => {
  res.json(guardReport());
});

// Owner-only: site-wide cost guard (sign-ups per address, daily TTS ceiling).
router.get("/cost-report", adminMiddleware, (_req, res) => {
  res.json(costReport());
});

// Site-wide daily ceiling: answered like "busy" so the app falls back to
// the device voice instead of telling a learner their quota is gone.
function siteCapped(req, res) {
  req.freeUser = isFreeUser(req.auth.sub);
  if (!decide("tts", siteCapProblem({ free: req.freeUser }))) return false;
  res.status(503).json({ error: "TTS_BUSY" });
  return true;
}

let statusMemo = { at: 0, body: null };

router.get("/status", async (_req, res) => {
  const key = apiKey();
  if (!key) {
    res.json({ ok: false, configured: false, voices: 0 });
    return;
  }
  if (statusMemo.body && Date.now() - statusMemo.at < 60 * 1000) {
    res.json(statusMemo.body);
    return;
  }
  try {
    const url = new URL(`${TTS_V1}/voices`);
    url.searchParams.set("languageCode", "en-US");
    url.searchParams.set("key", key);
    const googleRes = await fetch(url);
    const { body } = await readJsonResponse(googleRes);
    const voices = Array.isArray(body?.voices) ? body.voices.length : 0;
    const result = { ok: googleRes.ok && voices > 0, configured: true, voices };
    if (result.ok) statusMemo = { at: Date.now(), body: result };
    res.json(result);
  } catch {
    res.json({ ok: false, configured: true, voices: 0 });
  }
});

const voiceCache = new Map();

router.get("/voices", async (req, res) => {
  try {
    const key = requireApiKey(res);
    if (!key) return;

    const languageCode = req.query.languageCode || "";
    const cacheKey = languageCode || "*";
    const hit = voiceCache.get(cacheKey);
    if (hit && Date.now() - hit.at < 10 * 60 * 1000) {
      res.json(hit.body);
      return;
    }
    const url = new URL(`${TTS_V1}/voices`);
    if (languageCode) url.searchParams.set("languageCode", languageCode);
    url.searchParams.set("key", key);

    const googleRes = await fetch(url);
    const { status, body } = await readJsonResponse(googleRes);
    if (googleRes.ok) voiceCache.set(cacheKey, { at: Date.now(), body });
    res.status(status).json(body);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/synthesize", async (req, res) => {
  let release = null;
  try {
    const key = requireApiKey(res);
    if (!key) return;
    try {
      assertQuota(req.auth.sub, "tts");
    } catch (error) {
      if (error.message === "QUOTA_EXCEEDED") {
        res.status(429).json({ error: "QUOTA_EXCEEDED", kind: "tts" });
        return;
      }
      throw error;
    }
    if (siteCapped(req, res)) return;
    release = guard(req, res, "synthesize", () => synthesizeProblem(req.body));
    if (!release) return;
    const incoming = req.body ?? {};
    const wantMarks = Boolean(incoming.marks);
    const googleBody =
      incoming.ssml && !incoming.input
        ? {
            input: { ssml: incoming.ssml },
            voice: incoming.voice,
            audioConfig: incoming.audioConfig,
          }
        : { ...incoming };
    delete googleBody.enableTimePointing;
    delete googleBody.ssml;
    delete googleBody.marks;

    let parsed;
    if (wantMarks) {
      const betaRes = await postGoogle(TTS_BETA, key, {
        ...googleBody,
        enableTimePointing: ["SSML_MARK"],
      });
      parsed = await readJsonResponse(betaRes);
      if (!betaRes.ok) {
        const v1Res = await postGoogle(TTS_V1, key, googleBody);
        parsed = await readJsonResponse(v1Res);
      }
    } else {
      const v1Res = await postGoogle(TTS_V1, key, googleBody);
      parsed = await readJsonResponse(v1Res);
    }

    if (req.ttsGuardFlag) {
      noteOutcome("synthesize", req.ttsGuardFlag, parsed.status);
      console.log(`[tts-guard] outcome route=synthesize flagged=${req.ttsGuardFlag} google=${parsed.status}`);
    }
    if (parsed.status !== 200) {
      res.status(parsed.status).json(parsed.body);
      return;
    }
    const sent = googleBody.input?.text ?? googleBody.input?.ssml ?? "";
    noteTtsChars(typeof sent === "string" ? sent.length : 0, { free: req.freeUser });
    try {
      consumeQuota(req.auth.sub, "tts");
    } catch (error) {
      if (error.message === "QUOTA_EXCEEDED") {
        res.status(429).json({ error: "QUOTA_EXCEEDED", kind: "tts" });
        return;
      }
      throw error;
    }
    res.status(200).json(parsed.body);
  } catch (error) {
    res.status(500).json({ error: error.message });
  } finally {
    release?.();
  }
});

// Synthesize several sentences in parallel and return one clip per sentence.
// The client joins them into one track, so playback starts after the
// slowest single sentence instead of the whole passage, and every sentence
// boundary is exact even for voices without word timepoints (Chirp 3: HD).
router.post("/synthesize-parts", async (req, res) => {
  let release = null;
  try {
    const key = requireApiKey(res);
    if (!key) return;
    const body = req.body ?? {};
    const parts = Array.isArray(body.parts) ? body.parts.map((p) => String(p ?? "")) : [];
    const voice = body.voice || {};
    const languageCode = String(voice.languageCode || "");
    const name = String(voice.name || "");
    const rate = Number(body.audioConfig?.speakingRate ?? 1);
    if (!parts.length || parts.length > PARTS_MAX || parts.some((p) => !p.trim())) {
      res.status(400).json({ error: "INVALID_PARTS" });
      return;
    }
    if (parts.reduce((n, p) => n + p.length, 0) > PARTS_MAX_CHARS) {
      res.status(400).json({ error: "TOO_LONG" });
      return;
    }
    if (!VOICE_NAME.test(name) || !/^[a-z]{2,3}-[A-Z]{2}$/.test(languageCode) || !name.startsWith(languageCode)) {
      res.status(400).json({ error: "INVALID_VOICE" });
      return;
    }
    if (!Number.isFinite(rate) || rate < 0.5 || rate > 1.6) {
      res.status(400).json({ error: "INVALID_RATE" });
      return;
    }
    try {
      assertQuota(req.auth.sub, "tts");
    } catch (error) {
      if (error.message === "QUOTA_EXCEEDED") {
        res.status(429).json({ error: "QUOTA_EXCEEDED", kind: "tts" });
        return;
      }
      throw error;
    }
    if (siteCapped(req, res)) return;
    release = guard(req, res, "synthesize-parts");
    if (!release) return;
    const started = Date.now();
    let cached = 0;
    let synthesized = 0;
    const results = await mapLimit(parts, PARTS_CONCURRENCY, async (text) => {
      const cacheKey = `${name}|${rate}|${text}`;
      const hit = cacheGet(cacheKey);
      if (hit) {
        cached += 1;
        return { status: 200, audioContent: hit };
      }
      const googleRes = await postGoogle(TTS_V1, key, {
        input: { text },
        voice: { languageCode, name },
        audioConfig: { audioEncoding: "MP3", speakingRate: rate },
      });
      const parsed = await readJsonResponse(googleRes);
      if (parsed.status === 200 && parsed.body?.audioContent) {
        cacheSet(cacheKey, parsed.body.audioContent);
        synthesized += 1;
        noteTtsChars(text.length, { free: req.freeUser });
        return { status: 200, audioContent: parsed.body.audioContent };
      }
      // Google's own rate limit is not the learner's quota: report it as busy.
      if (parsed.status === 429) return { status: 503, error: { error: "TTS_BUSY" } };
      return { status: parsed.status || 502, error: parsed.body };
    });
    const failed = results.find((r) => r.status !== 200);
    if (req.ttsGuardFlag) noteOutcome("synthesize-parts", req.ttsGuardFlag, failed ? failed.status : 200);
    console.log(`[tts] parts=${parts.length} cached=${cached} voice=${name} ms=${Date.now() - started} status=${failed ? failed.status : 200}`);
    // Any sentence we paid Google for counts, even if another one failed.
    if (synthesized > 0) {
      try {
        consumeQuota(req.auth.sub, "tts");
      } catch (error) {
        if (error.message === "QUOTA_EXCEEDED") {
          res.status(429).json({ error: "QUOTA_EXCEEDED", kind: "tts" });
          return;
        }
        throw error;
      }
    }
    if (failed) {
      res.status(failed.status).json(failed.error || { error: "TTS_FAILED" });
      return;
    }
    res.json({ parts: results.map((r) => ({ audioContent: r.audioContent })) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  } finally {
    release?.();
  }
});

export default router;
