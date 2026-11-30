// TTS usage guard: pure checks, then shadow vs enforce against a mocked Google.
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { caller, freePort, startServer } from "./test-support/server.js";
import {
  INFLIGHT_MAX, SYNTH_MAX_BYTES, beginCall, concurrencyProblem, guardMode, inflightOf, refusal, synthesizeProblem,
} from "./ttsGuard.js";

// The exact request shapes the app sends today (frontend/src/App.jsx and
// frontend/src/voiceLab.js). None of them may ever be flagged.
const APP_SHAPES = [
  { input: { text: "Hello there." }, marks: false, voice: { languageCode: "en-US", name: "en-US-Chirp3-HD-Aoede" }, audioConfig: { audioEncoding: "MP3", speakingRate: 0.8 } },
  { ssml: `<speak>${"<mark name=\"b1\"/>word ".repeat(150)}</speak>`, marks: true, voice: { languageCode: "ja-JP", name: "ja-JP-Neural2-B" }, audioConfig: { audioEncoding: "MP3", speakingRate: 1 } },
  { input: { text: "你好" }, marks: false, voice: { languageCode: "cmn-TW", name: "cmn-TW-Wavenet-A" }, audioConfig: { audioEncoding: "MP3", speakingRate: 1.2 } },
  { input: { text: "Hi" }, marks: false, voice: { languageCode: "en-US", name: "en-US-Studio-O" }, audioConfig: { audioEncoding: "MP3", speakingRate: 1 } },
];

describe("TTS guard checks", () => {
  it("defaults to shadow mode and ignores unknown modes", () => {
    assert.equal(guardMode({}), "shadow");
    assert.equal(guardMode({ TTS_GUARD: "ENFORCE" }), "enforce");
    assert.equal(guardMode({ TTS_GUARD: "off" }), "off");
    assert.equal(guardMode({ TTS_GUARD: "yolo" }), "shadow");
  });

  it("never flags what the app sends", () => {
    for (const body of APP_SHAPES) assert.equal(synthesizeProblem(body), "", JSON.stringify(body).slice(0, 80));
  });

  it("flags oversize, empty, unknown and out-of-range requests", () => {
    const ok = APP_SHAPES[0];
    assert.equal(synthesizeProblem({ ...ok, input: { text: "a".repeat(SYNTH_MAX_BYTES + 1) } }), "TOO_LONG");
    assert.equal(synthesizeProblem({ ...ok, input: { text: "語".repeat(2000) } }), "TOO_LONG", "limit is in bytes");
    assert.equal(synthesizeProblem({ ...ok, input: { text: "  " } }), "EMPTY_INPUT");
    assert.equal(synthesizeProblem({ ...ok, extra: 1 }), "UNKNOWN_FIELD");
    assert.equal(synthesizeProblem({ ...ok, input: { text: "x", more: 1 } }), "UNKNOWN_FIELD");
    assert.equal(synthesizeProblem({ ...ok, voice: { languageCode: "en-US", name: "ja-JP-Neural2-B" } }), "BAD_VOICE");
    assert.equal(synthesizeProblem({ ...ok, voice: { languageCode: "english" } }), "BAD_VOICE");
    assert.equal(synthesizeProblem({ ...ok, audioConfig: { audioEncoding: "MP3", speakingRate: 9 } }), "BAD_AUDIO");
    assert.equal(synthesizeProblem({ ...ok, audioConfig: { audioEncoding: "ALAW" } }), "BAD_AUDIO");
    assert.equal(synthesizeProblem(null), "BAD_BODY");
    assert.equal(synthesizeProblem([]), "BAD_BODY");
  });

  it("counts running calls and flags overshooting the quota or the per-learner cap", () => {
    const done = [];
    assert.equal(concurrencyProblem("u1", 5), "");
    done.push(beginCall("u1"));
    assert.equal(concurrencyProblem("u1", 1), "QUOTA_RESERVED", "one call running, one unit left");
    for (let i = 1; i < INFLIGHT_MAX; i += 1) done.push(beginCall("u1"));
    assert.equal(concurrencyProblem("u1", 100), "TOO_MANY_INFLIGHT");
    assert.equal(concurrencyProblem("u1", Infinity), "", "the admin is never limited");
    done[0]();
    done[0]();
    assert.equal(inflightOf("u1"), INFLIGHT_MAX - 1, "releasing twice counts once");
    done.forEach((f) => f());
    assert.equal(inflightOf("u1"), 0);
  });

  it("answers a refusal the app already understands", () => {
    assert.deepEqual(refusal("QUOTA_RESERVED"), { status: 429, body: { error: "QUOTA_EXCEEDED", kind: "tts" } });
    assert.equal(refusal("TOO_MANY_INFLIGHT").status, 503);
    assert.equal(refusal("TOO_LONG").status, 400);
  });
});

const ADMIN = { username: "ci-admin", password: "ci-admin-password" };
let mock;
let mockBase;
const google = { calls: 0 };

before(async () => {
  const port = await freePort();
  mockBase = `http://127.0.0.1:${port}`;
  mock = createServer((req, res) => {
    let s = "";
    req.on("data", (d) => { s += d; });
    req.on("end", async () => {
      google.calls += 1;
      await new Promise((r) => setTimeout(r, 250));
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ audioContent: Buffer.from("mp3").toString("base64") }));
    });
  });
  await new Promise((r) => mock.listen(port, "127.0.0.1", r));
});

after(() => mock?.close());

async function boot(mode) {
  const env = { ECHO_ADMIN_USER: ADMIN.username, ECHO_ADMIN_PASSWORD: ADMIN.password, GOOGLE_TTS_API_KEY: "test-tts-key", TTS_API_BASE: mockBase };
  if (mode) env.TTS_GUARD = mode;
  const api = await startServer(env);
  const call = caller(api.base);
  const admin = (await call("POST", "/api/auth/login", { body: ADMIN })).data.token;
  return { api, call, admin };
}

const BAD = { input: { text: "hello" }, voice: { languageCode: "en-US", name: "en-US-Neural2-A" }, audioConfig: { audioEncoding: "MP3" }, extra: "x" };
const GOOD = APP_SHAPES[0];

describe("TTS guard on the API", () => {
  it("shadow (default): answers exactly as before and only counts what it would refuse", async () => {
    const { api, call, admin } = await boot();
    try {
      const token = (await call("POST", "/api/auth/register", { body: { username: "shadow1", password: "secret1" } })).data.token;
      const bad = await call("POST", "/api/tts/synthesize", { token, body: BAD });
      assert.equal(bad.status, 200, "shadow mode must not change the response");
      const good = await call("POST", "/api/tts/synthesize", { token, body: GOOD });
      assert.equal(good.status, 200);
      const report = await call("GET", "/api/tts/guard-report", { token: admin });
      assert.equal(report.data.mode, "shadow");
      assert.equal(report.data.checked, 2);
      assert.deepEqual(report.data.wouldRefuse, { "synthesize:UNKNOWN_FIELD": 1 });
      assert.match(api.log(), /\[tts-guard\] mode=shadow route=synthesize would_refuse=UNKNOWN_FIELD/);
      assert.doesNotMatch(api.log(), /hello/, "logs carry no learner text");
      assert.equal((await call("GET", "/api/tts/guard-report", { token })).status, 403, "owner only");
    } finally {
      api.stop();
    }
  });

  it("enforce: refuses bad bodies before Google and stops parallel calls from overshooting the quota", async () => {
    const { api, call } = await boot("enforce");
    try {
      const token = (await call("POST", "/api/auth/register", { body: { username: "enf1", password: "secret1" } })).data.token;
      const before = google.calls;
      const bad = await call("POST", "/api/tts/synthesize", { token, body: BAD });
      assert.equal(bad.status, 400);
      assert.equal(google.calls, before, "nothing was sent to Google");
      // Free plan: 30 calls. Ten at once may only start as many as the cap allows.
      const burst = await Promise.all(Array.from({ length: 10 }, () => call("POST", "/api/tts/synthesize", { token, body: GOOD })));
      const ok = burst.filter((r) => r.status === 200).length;
      assert.ok(ok >= 1 && ok <= INFLIGHT_MAX, `started ${ok}`);
      assert.ok(burst.every((r) => r.status === 200 || r.status === 503));
      const me = await call("GET", "/api/auth/me", { token });
      assert.equal(me.data.user.quota.ttsUsed, ok, "quota spent equals calls actually made");
    } finally {
      api.stop();
    }
  });
});
