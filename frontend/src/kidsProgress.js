// Kids mode · progress kept on this device only.
//
// Privacy by design: we store only which kana were practised, how many
// stars each row earned and which letters were traced (stickers). No name, age, voice, photo or free text, and nothing
// is sent to the server. "Clear" removes it completely.
import { COURSE_PICK_KEY, COURSES, DEFAULT_COURSE } from "./kidsCourses.js";

// Each course keeps its own entry; leaving the course out means hiragana.
const HIRAGANA = COURSES[DEFAULT_COURSE];
export const KIDS_KEY = HIRAGANA.storageKey;
const BAND_IDS = new Set(["little", "big"]);
const sets = new Map();
function idsOf(course) {
  if (!sets.has(course.id)) {
    sets.set(course.id, { rows: new Set(course.rows.map((row) => row.id)), items: new Set(course.all.map((k) => k.k)) });
  }
  return sets.get(course.id);
}

export function emptyProgress() {
  return { v: 1, band: "", rows: {}, kana: {}, traced: {} };
}

function count(n) {
  const x = Math.floor(Number(n));
  return Number.isFinite(x) && x > 0 ? Math.min(x, 100000) : 0;
}

// Accept only the fields we write, so a corrupted or tampered entry can't
// break the screen or smuggle other data in.
export function sanitizeProgress(raw, course = HIRAGANA) {
  const { rows: ROW_IDS, items: KANA_SET } = idsOf(course);
  const out = emptyProgress();
  if (!raw || typeof raw !== "object") return out;
  if (BAND_IDS.has(raw.band)) out.band = raw.band;
  for (const [id, row] of Object.entries(raw.rows || {})) {
    if (!ROW_IDS.has(id) || !row || typeof row !== "object") continue;
    out.rows[id] = { stars: Math.min(3, count(row.stars)), plays: count(row.plays) };
  }
  for (const [k, stat] of Object.entries(raw.kana || {})) {
    if (!KANA_SET.has(k) || !stat || typeof stat !== "object") continue;
    out.kana[k] = { hit: count(stat.hit), miss: count(stat.miss) };
  }
  const traced = raw.traced && typeof raw.traced === "object" && !Array.isArray(raw.traced) ? raw.traced : {};
  for (const [k, n] of Object.entries(traced)) {
    // Only "traced or not" is kept (data minimisation), never a count.
    if (KANA_SET.has(k) && count(n)) out.traced[k] = 1;
  }
  return out;
}

export function loadProgress(storage = globalThis.localStorage, course = HIRAGANA) {
  try {
    return sanitizeProgress(JSON.parse(storage?.getItem(course.storageKey) || "null"), course);
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(progress, storage = globalThis.localStorage, course = HIRAGANA) {
  try {
    storage?.setItem(course.storageKey, JSON.stringify(sanitizeProgress(progress, course)));
    return true;
  } catch {
    return false;
  }
}

export function clearProgress(storage = globalThis.localStorage, course = HIRAGANA) {
  try { storage?.removeItem(course.storageKey); } catch { /* ignore */ }
  return emptyProgress();
}

// Grown-up "clear everything": every course's records and the last course.
export function clearAllKids(storage = globalThis.localStorage) {
  for (const course of Object.values(COURSES)) {
    try { storage?.removeItem(course.storageKey); } catch { /* ignore */ }
  }
  try { storage?.removeItem(COURSE_PICK_KEY); } catch { /* ignore */ }
}

export function withBand(progress, band, course = HIRAGANA) {
  return sanitizeProgress({ ...progress, band }, course);
}

// Fold one finished round into the saved progress. Stars keep the best result.
export function recordRound(progress, rowId, round, stars, course = HIRAGANA) {
  const next = sanitizeProgress(progress, course);
  const prev = next.rows[rowId] || { stars: 0, plays: 0 };
  next.rows[rowId] = { stars: Math.max(prev.stars, stars), plays: prev.plays + 1 };
  const seen = new Set(round.queue.slice(0, round.asked).map((q) => q.target));
  for (const k of seen) {
    const stat = next.kana[k] || { hit: 0, miss: 0 };
    if (round.missed.includes(k)) stat.miss += 1;
    else stat.hit += 1;
    next.kana[k] = stat;
  }
  return sanitizeProgress(next, course);
}

// A finished tracing of one letter: the child gets (or re-earns) its sticker.
export function recordTrace(progress, ch, course = HIRAGANA) {
  const next = sanitizeProgress(progress, course);
  if (!idsOf(course).items.has(ch)) return next;
  next.traced[ch] = 1;
  return sanitizeProgress(next, course);
}

export function tracedCount(progress) {
  return Object.keys(progress?.traced || {}).length;
}

export function totalStars(progress) {
  return Object.values(progress?.rows || {}).reduce((sum, row) => sum + (row.stars || 0), 0);
}
