// Cost guard: sign-ups per network address and the site-wide daily TTS ceiling.
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { caller, freePort, startServer } from "./test-support/server.js";
import {
  MAX_ADDRESSES, addressKey, costMode, dayKey, decide, freeCharsToday, limits, noteSignup, noteTtsChars, rememberedAddresses,
  resetSignups, resetTtsDay, signupProblem, siteCapProblem, ttsCharsToday,
} from "./costGuard.js";

describe("cost guard rules", () => {
  it("defaults to shadow with classroom-friendly limits", () => {
    assert.equal(costMode({}), "shadow");
    assert.equal(costMode({ COST_GUARD: "Enforce" }), "enforce");
    assert.equal(costMode({ COST_GUARD: "?" }), "shadow");
    assert.deepEqual(limits({}), { signupsPerHour: 40, signupsPerDay: 150, ttsCharsPerDay: 500_000, freeShare: 0.3 });
    assert.equal(limits({ SIGNUPS_PER_IP_HOUR: "3", TTS_DAILY_CHAR_CAP: "-5" }).signupsPerHour, 3);
    assert.equal(limits({ TTS_DAILY_CHAR_CAP: "-5" }).ttsCharsPerDay, 500_000, "bad values fall back");
    assert.equal(limits({ TTS_FREE_SHARE: "2" }).freeShare, 0.3);
  });

  it("limits sign-ups per address per hour and per day, and forgets after a day", () => {
    resetSignups();
    const env = { SIGNUPS_PER_IP_HOUR: "2", SIGNUPS_PER_IP_DAY: "3" };
    const t0 = Date.UTC(2026, 10, 30, 8);
    noteSignup("a", t0);
    noteSignup("a", t0 + 1000);
    assert.equal(signupProblem("a", t0 + 2000, env), "SIGNUP_HOUR");
    assert.equal(signupProblem("b", t0 + 2000, env), "", "another address is not affected");
    noteSignup("a", t0 + 2 * 3600e3);
    assert.equal(signupProblem("a", t0 + 2 * 3600e3 + 1, env), "SIGNUP_DAY");
    assert.equal(signupProblem("a", t0 + 25 * 3600e3, env), "", "a day later it is clear again");
    assert.equal(signupProblem("", t0, env), "", "no address, no limit");
  });

  it("counts a whole IPv6 /64 as one address and unwraps IPv4-in-IPv6", () => {
    assert.equal(addressKey("::ffff:203.0.113.9"), "203.0.113.9");
    assert.equal(addressKey("2001:db8:1:2:aaaa::1"), "2001:db8:1:2::/64");
    assert.equal(addressKey("2001:db8:1:2:ffff:ffff:ffff:ffff"), "2001:db8:1:2::/64");
    assert.equal(addressKey("2001:db8::5"), "2001:db8:0:0::/64");
    resetSignups();
    const env = { SIGNUPS_PER_IP_HOUR: "2" };
    noteSignup("2001:db8:1:2::a");
    noteSignup("2001:db8:1:2::b");
    assert.equal(signupProblem("2001:db8:1:2::c", Date.now(), env), "SIGNUP_HOUR", "rotating inside the /64 does not help");
    resetSignups();
  });

  it("counts a sign-up before the account exists and can take it back", () => {
    resetSignups();
    const env = { SIGNUPS_PER_IP_HOUR: "1" };
    const undo = noteSignup("192.0.2.1");
    assert.equal(signupProblem("192.0.2.1", Date.now(), env), "SIGNUP_HOUR", "a parallel second sign-up is already blocked");
    undo();
    assert.equal(signupProblem("192.0.2.1", Date.now(), env), "", "failed creation gives the slot back");
    resetSignups();
  });

  it("remembers a bounded number of addresses", () => {
    resetSignups();
    for (let i = 0; i < MAX_ADDRESSES + 50; i += 1) noteSignup(`10.0.${i}`);
    assert.equal(rememberedAddresses(), MAX_ADDRESSES);
    resetSignups();
  });

  it("counts characters per Taiwan day; free accounts only get their share", () => {
    resetTtsDay();
    const t0 = Date.UTC(2026, 10, 30, 15, 59); // 23:59 in Taiwan
    assert.equal(dayKey(t0), "2026-11-30");
    noteTtsChars(600, { free: false }, t0);
    noteTtsChars(300, { free: true }, t0);
    assert.equal(ttsCharsToday(t0), 900);
    assert.equal(freeCharsToday(t0), 300);
    const env = { TTS_DAILY_CHAR_CAP: "1000", TTS_FREE_SHARE: "0.3" };
    assert.equal(siteCapProblem({ free: true }, t0, env), "FREE_DAILY_CAP", "free share used up");
    assert.equal(siteCapProblem({ free: false }, t0, env), "", "paying learners still have voice");
    noteTtsChars(100, { free: false }, t0);
    assert.equal(siteCapProblem({ free: false }, t0, env), "SITE_DAILY_CAP");
    assert.equal(dayKey(t0 + 2 * 60e3), "2026-12-01");
    assert.equal(ttsCharsToday(t0 + 2 * 60e3), 0, "midnight in Taiwan starts a new day");
    resetTtsDay();
  });

  it("only enforce refuses; off does not even count", () => {
    assert.equal(decide("x", "R", { COST_GUARD: "shadow" }), false);
    assert.equal(decide("x", "R", { COST_GUARD: "enforce" }), true);
    assert.equal(decide("x", "", { COST_GUARD: "enforce" }), false);
    assert.equal(decide("x", "R", { COST_GUARD: "off" }), false);
  });
});

const ADMIN = { username: "ci-admin", password: "ci-admin-password" };
let mock;
let mockBase;

before(async () => {
  const port = await freePort();
  mockBase = `http://127.0.0.1:${port}`;
  mock = createServer((req, res) => {
    req.resume();
    req.on("end", () => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ audioContent: Buffer.from("mp3").toString("base64") }));
    });
  });
  await new Promise((r) => mock.listen(port, "127.0.0.1", r));
});

after(() => mock?.close());

async function boot(extra = {}) {
  const api = await startServer({
    ECHO_ADMIN_USER: ADMIN.username, ECHO_ADMIN_PASSWORD: ADMIN.password,
    GOOGLE_TTS_API_KEY: "test-tts-key", TTS_API_BASE: mockBase, ...extra,
  });
  const base = api.base;
  const call = caller(base);
  const admin = (await call("POST", "/api/auth/login", { body: ADMIN })).data.token;
  // Sign up as if from a given network address (the proxy hop is trusted).
  const signup = async (username, from) => {
    const res = await fetch(`${base}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Forwarded-For": from },
      body: JSON.stringify({ username, password: "secret1" }),
    });
    return { status: res.status, data: await res.json().catch(() => ({})) };
  };
  return { api, call, admin, signup };
}

const say = (text) => ({ input: { text }, voice: { languageCode: "en-US", name: "en-US-Neural2-A" }, audioConfig: { audioEncoding: "MP3" } });

describe("cost guard on the API", () => {
  it("shadow (default): every sign-up and voice call works as before; the owner sees counts only", async () => {
    const { api, call, admin, signup } = await boot({ SIGNUPS_PER_IP_HOUR: "2", TTS_DAILY_CHAR_CAP: "10" });
    try {
      const results = [];
      for (let i = 0; i < 4; i += 1) results.push(await signup(`fam${i}`, "203.0.113.7"));
      assert.ok(results.every((r) => r.status === 200), "shadow never blocks a sign-up");
      const token = results[0].data.token;
      for (let i = 0; i < 2; i += 1) assert.equal((await call("POST", "/api/tts/synthesize", { token, body: say("Hello there, friend.") })).status, 200);
      const report = await call("GET", "/api/tts/cost-report", { token: admin });
      assert.equal(report.data.mode, "shadow");
      assert.equal(report.data.wouldRefuse["signup:SIGNUP_HOUR"], 2);
      assert.equal(report.data.wouldRefuse["tts:SITE_DAILY_CAP"], 1);
      assert.equal(report.data.ttsCharsToday, 40);
      assert.equal(report.data.freeTtsCharsToday, 40);
      assert.deepEqual(report.data.signupsLastDay, { distinctAddresses: 1, mostFromOneAddress: 4 });
      assert.doesNotMatch(JSON.stringify(report.data), /203\.0\.113/, "no addresses in the report");
      assert.doesNotMatch(api.log(), /203\.0\.113/, "no addresses in the logs");
      assert.equal((await call("GET", "/api/tts/cost-report", { token })).status, 403, "owner only");
    } finally {
      api.stop();
    }
  });

  it("enforce: stops mass sign-ups from one address, not other addresses, and trips the daily ceiling", async () => {
    const { api, call, signup } = await boot({ COST_GUARD: "enforce", SIGNUPS_PER_IP_HOUR: "2", TTS_DAILY_CHAR_CAP: "30", TTS_FREE_SHARE: "1" });
    try {
      assert.equal((await signup("enf1", "198.51.100.1")).status, 200);
      assert.equal((await signup("enf2", "198.51.100.1")).status, 200);
      const third = await signup("enf3", "198.51.100.1");
      const burst = await Promise.all(["enf5", "enf6", "enf7"].map((n) => signup(n, "198.51.100.9")));
      assert.equal(burst.filter((r) => r.status === 200).length, 2, "parallel sign-ups can't slip past the limit");
      assert.equal(third.status, 429);
      assert.equal(third.data.error, "TOO_MANY_SIGNUPS");
      const other = await signup("enf4", "198.51.100.2");
      assert.equal(other.status, 200, "a different network is fine");
      const token = other.data.token;
      assert.equal((await call("POST", "/api/tts/synthesize", { token, body: say("Twenty characters...") })).status, 200);
      assert.equal((await call("POST", "/api/tts/synthesize", { token, body: say("Twenty characters!!!") })).status, 200, "under the ceiling before this call");
      const capped = await call("POST", "/api/tts/synthesize", { token, body: say("One more.") });
      assert.equal(capped.status, 503);
      assert.equal(capped.data.error, "TTS_BUSY", "answered as busy so the app falls back to the device voice");
      const parts = await call("POST", "/api/tts/synthesize-parts", { token, body: { parts: ["x"], voice: { languageCode: "en-US", name: "en-US-Neural2-A" }, audioConfig: { speakingRate: 1 } } });
      assert.equal(parts.status, 503, "the parts route has the same ceiling");
      assert.equal((await call("GET", "/api/auth/me", { token })).data.user.quota.ttsUsed, 2, "refused calls cost no quota");
    } finally {
      api.stop();
    }
  });

  it("counts only characters actually sent to Google (cache hits are free)", async () => {
    const { api, call, admin, signup } = await boot();
    try {
      const token = (await signup("cnt1", "192.0.2.50")).data.token;
      const body = { parts: ["Same sentence."], voice: { languageCode: "en-US", name: "en-US-Neural2-A" }, audioConfig: { speakingRate: 1 } };
      assert.equal((await call("POST", "/api/tts/synthesize-parts", { token, body })).status, 200);
      assert.equal((await call("POST", "/api/tts/synthesize-parts", { token, body })).status, 200);
      const report = await call("GET", "/api/tts/cost-report", { token: admin });
      assert.equal(report.data.ttsCharsToday, "Same sentence.".length, "second call came from the cache");
    } finally {
      api.stop();
    }
  });
});
