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
//      circuit breaker whatever the cause.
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

// Defaults leave room for a family or a classroom on one network; the
// owner can change them without a deploy of new code.
export function limits(env = process.env) {
  return {
    signupsPerHour: envInt(env, "SIGNUPS_PER_IP_HOUR", 10),
    signupsPerDay: envInt(env, "SIGNUPS_PER_IP_DAY", 30),
    ttsCharsPerDay: envInt(env, "TTS_DAILY_CHAR_CAP", 2_000_000),
  };
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
// Memory guard: at most this many addresses are remembered.
export const MAX_ADDRESSES = 20000;
const signups = new Map(); // address -> [timestamps]

function recent(list, now) {
  return list.filter((t) => now - t < DAY);
}

export function signupProblem(address, now = Date.now(), env = process.env) {
  if (!address) return "";
  const list = recent(signups.get(address) || [], now);
  const { signupsPerHour, signupsPerDay } = limits(env);
  if (list.length >= signupsPerDay) return "SIGNUP_DAY";
  if (list.filter((t) => now - t < HOUR).length >= signupsPerHour) return "SIGNUP_HOUR";
  return "";
}

export function noteSignup(address, now = Date.now()) {
  if (!address) return;
  const list = recent(signups.get(address) || [], now);
  list.push(now);
  signups.delete(address);
  signups.set(address, list);
  while (signups.size > MAX_ADDRESSES) signups.delete(signups.keys().next().value);
}

export function rememberedAddresses() {
  return signups.size;
}

export function resetSignups() {
  signups.clear();
}

// Site-wide characters sent to Google today (UTC).
let ttsDay = { day: "", chars: 0 };

function today(now) {
  return new Date(now).toISOString().slice(0, 10);
}

export function noteTtsChars(n, now = Date.now()) {
  const day = today(now);
  if (ttsDay.day !== day) ttsDay = { day, chars: 0 };
  ttsDay.chars += Math.max(0, Math.floor(Number(n) || 0));
}

export function ttsCharsToday(now = Date.now()) {
  return ttsDay.day === today(now) ? ttsDay.chars : 0;
}

export function siteCapProblem(now = Date.now(), env = process.env) {
  return ttsCharsToday(now) >= limits(env).ttsCharsPerDay ? "SITE_DAILY_CAP" : "";
}

export function resetTtsDay() {
  ttsDay = { day: "", chars: 0 };
}

const report = { since: new Date().toISOString(), wouldRefuse: {} };

// Count, log (no address, no user) and say whether to refuse.
export function decide(kind, reason, env = process.env) {
  const mode = costMode(env);
  if (mode === "off" || !reason) return false;
  report.wouldRefuse[`${kind}:${reason}`] = (report.wouldRefuse[`${kind}:${reason}`] || 0) + 1;
  console.log(`[cost-guard] mode=${mode} kind=${kind} ${mode === "enforce" ? "refused" : "would_refuse"}=${reason}`);
  return mode === "enforce";
}

export function costReport(env = process.env, now = Date.now()) {
  return {
    mode: costMode(env),
    since: report.since,
    limits: limits(env),
    ttsCharsToday: ttsCharsToday(now),
    wouldRefuse: { ...report.wouldRefuse },
  };
}
