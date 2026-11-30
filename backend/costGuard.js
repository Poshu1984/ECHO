// Cost guard: limits that protect the bill across ALL accounts, with the
// same shadow mode as the TTS usage guard.
//
// COST_GUARD=shadow  (default) count and log what WOULD be refused, change nothing.
// COST_GUARD=enforce refuse.
// COST_GUARD=off     no checks.
//
//   1. New accounts per network address (every account gets free voice quota,
//      so unlimited sign-ups would mean unlimited free voice).
//   2. A site-wide daily ceiling on characters sent to Google TTS, as a
//      circuit breaker whatever the cause. Free accounts together may only
//      use part of it, so free sign-ups can't silence paying learners.
// The "day" is the Taiwan calendar day (UTC+8, no daylight saving).
//
// Network addresses are kept in memory only, for at most a day, are never
// logged and never appear in reports (reports are counts only).

export const COST_MODES = ["off", "shadow", "enforce"];

export function costMode(env = process.env) {
  const mode = String(env.COST_GUARD || "shadow").trim().toLowerCase();
  return COST_MODES.includes(mode) ? mode : "shadow";
}

function envInt(env, name, fallback) {
  const n = Math.floor(Number(env[name]));
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

// Defaults leave room for a whole class (or a mobile carrier's shared
// address) signing up at once; the owner changes them with env variables.
export function limits(env = process.env) {
  const share = Number(env.TTS_FREE_SHARE);
  return {
    signupsPerHour: envInt(env, "SIGNUPS_PER_IP_HOUR", 40),
    signupsPerDay: envInt(env, "SIGNUPS_PER_IP_DAY", 150),
    ttsCharsPerDay: envInt(env, "TTS_DAILY_CHAR_CAP", 500_000),
    freeShare: Number.isFinite(share) && share > 0 && share <= 1 ? share : 0.3,
  };
}

// One person controls a whole IPv6 /64, so count that block as one
// address; IPv4 written as ::ffff:1.2.3.4 is plain IPv4.
export function addressKey(ip) {
  const raw = String(ip || "").trim().toLowerCase();
  if (!raw) return "";
  const v4 = raw.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (v4) return v4[1];
  if (!raw.includes(":")) return raw;
  const [head, tail = ""] = raw.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = raw.includes("::") ? [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right] : left;
  return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
// Memory guard: at most this many addresses are remembered.
export const MAX_ADDRESSES = 20000;
const signups = new Map(); // address key -> [timestamps]
let lastPrune = 0;

function recent(list, now) {
  return list.filter((t) => now - t < DAY);
}

// Forget every address whose last sign-up is over a day old (at most once
// an hour), so "kept for at most a day" really holds.
function prune(now) {
  if (now - lastPrune < HOUR) return;
  lastPrune = now;
  for (const [key, list] of signups) {
    const keep = recent(list, now);
    if (keep.length) signups.set(key, keep);
    else signups.delete(key);
  }
}

// Also prune on a timer, so old addresses go even when nobody signs up.
// unref(): the timer never keeps the process (or a test run) alive.
setInterval(() => prune(Date.now()), HOUR).unref();

export function signupProblem(ip, now = Date.now(), env = process.env) {
  const address = addressKey(ip);
  if (!address) return "";
  prune(now);
  const list = recent(signups.get(address) || [], now);
  const { signupsPerHour, signupsPerDay } = limits(env);
  if (list.length >= signupsPerDay) return "SIGNUP_DAY";
  if (list.filter((t) => now - t < HOUR).length >= signupsPerHour) return "SIGNUP_HOUR";
  return "";
}

// Records a sign-up and returns a function that takes it back (used when
// creating the account then fails). Recording happens BEFORE the account is
// created, so a burst of parallel sign-ups can't all pass the check.
export function noteSignup(ip, now = Date.now()) {
  const address = addressKey(ip);
  if (!address) return () => {};
  const list = recent(signups.get(address) || [], now);
  list.push(now);
  signups.delete(address);
  signups.set(address, list);
  while (signups.size > MAX_ADDRESSES) signups.delete(signups.keys().next().value);
  return () => {
    const cur = signups.get(address);
    const i = cur ? cur.lastIndexOf(now) : -1;
    if (i >= 0) cur.splice(i, 1);
  };
}

// Numbers only: how many distinct addresses signed up, and the most from
// one. If most sign-ups share one address, the proxy setting is wrong.
function addressStats(now) {
  let most = 0;
  let count = 0;
  for (const list of signups.values()) {
    const n = recent(list, now).length;
    if (n) { count += 1; most = Math.max(most, n); }
  }
  return { distinctAddresses: count, mostFromOneAddress: most };
}

export function rememberedAddresses() {
  return signups.size;
}

export function resetSignups() {
  signups.clear();
}

// Site-wide characters sent to Google today (Taiwan day), all and free.
let ttsDay = { day: "", chars: 0, free: 0 };
const TAIWAN = 8 * HOUR;

export function dayKey(now) {
  return new Date(now + TAIWAN).toISOString().slice(0, 10);
}

export function noteTtsChars(n, { free = false } = {}, now = Date.now()) {
  const day = dayKey(now);
  if (ttsDay.day !== day) ttsDay = { day, chars: 0, free: 0 };
  const add = Math.max(0, Math.floor(Number(n) || 0));
  ttsDay.chars += add;
  if (free) ttsDay.free += add;
}

export function ttsCharsToday(now = Date.now()) {
  return ttsDay.day === dayKey(now) ? ttsDay.chars : 0;
}

export function freeCharsToday(now = Date.now()) {
  return ttsDay.day === dayKey(now) ? ttsDay.free : 0;
}

export function siteCapProblem({ free = false } = {}, now = Date.now(), env = process.env) {
  const { ttsCharsPerDay, freeShare } = limits(env);
  if (ttsCharsToday(now) >= ttsCharsPerDay) return "SITE_DAILY_CAP";
  if (free && freeCharsToday(now) >= ttsCharsPerDay * freeShare) return "FREE_DAILY_CAP";
  return "";
}

export function resetTtsDay() {
  ttsDay = { day: "", chars: 0, free: 0 };
}

const report = { since: new Date().toISOString(), wouldRefuse: {} };
const lastLog = new Map();

// Count, log (no address, no user; one line per reason per minute at most)
// and say whether to refuse.
export function decide(kind, reason, env = process.env, now = Date.now()) {
  const mode = costMode(env);
  if (mode === "off" || !reason) return false;
  const key = `${kind}:${reason}`;
  report.wouldRefuse[key] = (report.wouldRefuse[key] || 0) + 1;
  if (now - (lastLog.get(key) || 0) >= 60 * 1000) {
    lastLog.set(key, now);
    console.log(`[cost-guard] mode=${mode} kind=${kind} ${mode === "enforce" ? "refused" : "would_refuse"}=${reason} total=${report.wouldRefuse[key]}`);
  }
  return mode === "enforce";
}

export function costReport(env = process.env, now = Date.now()) {
  return {
    mode: costMode(env),
    since: report.since,
    limits: limits(env),
    day: dayKey(now),
    ttsCharsToday: ttsCharsToday(now),
    freeTtsCharsToday: freeCharsToday(now),
    signupsLastDay: addressStats(now),
    wouldRefuse: { ...report.wouldRefuse },
  };
}
