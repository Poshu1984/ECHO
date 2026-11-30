// Usage guard for the paid TTS routes, with a shadow mode.
//
// TTS_GUARD=shadow  (default) check every request, count and log what WOULD
//                   be refused, but never change the response. Lets the
//                   owner compare real traffic before switching.
// TTS_GUARD=enforce refuse what the checks flag.
// TTS_GUARD=off     no checks (in-flight counting still runs, it is free).
//
// Logs never include the text, the voice or the user: only the route and
// the reason, so production logs stay free of learner content.

export const GUARD_MODES = ["off", "shadow", "enforce"];

export function guardMode(env = process.env) {
  const mode = String(env.TTS_GUARD || "shadow").trim().toLowerCase();
  return GUARD_MODES.includes(mode) ? mode : "shadow";
}

// Google's own input limit is 5000 bytes, so nothing legitimate is larger.
export const SYNTH_MAX_BYTES = 5000;
// Paid TTS calls one learner may have running at the same time.
export const INFLIGHT_MAX = 3;

const TOP_KEYS = new Set(["input", "ssml", "voice", "audioConfig", "marks"]);
const INPUT_KEYS = new Set(["text", "ssml"]);
const VOICE_KEYS = new Set(["languageCode", "name", "ssmlGender"]);
const AUDIO_KEYS = new Set(["audioEncoding", "speakingRate", "pitch", "volumeGainDb", "sampleRateHertz", "effectsProfileId"]);
const ENCODINGS = new Set(["MP3", "OGG_OPUS", "LINEAR16"]);
const LANG = /^[a-z]{2,3}-[A-Z]{2}$/;
const VOICE_NAME = /^[a-z]{2,3}-[A-Z]{2}-[A-Za-z0-9-]{1,40}$/;

function isObject(x) {
  return Boolean(x) && typeof x === "object" && !Array.isArray(x);
}

function inRange(value, lo, hi) {
  return value === undefined || (typeof value === "number" && Number.isFinite(value) && value >= lo && value <= hi);
}

// Shape check for POST /api/tts/synthesize. Returns "" when the body is
// fine, otherwise a short reason code.
export function synthesizeProblem(body) {
  if (!isObject(body)) return "BAD_BODY";
  if (Object.keys(body).some((k) => !TOP_KEYS.has(k))) return "UNKNOWN_FIELD";
  if (body.input !== undefined && (!isObject(body.input) || Object.keys(body.input).some((k) => !INPUT_KEYS.has(k)))) return "UNKNOWN_FIELD";
  const text = typeof body.ssml === "string" && !body.input
    ? body.ssml
    : (typeof body.input?.ssml === "string" ? body.input.ssml : body.input?.text);
  if (typeof text !== "string" || !text.trim()) return "EMPTY_INPUT";
  if (Buffer.byteLength(text, "utf8") > SYNTH_MAX_BYTES) return "TOO_LONG";
  const voice = body.voice;
  if (!isObject(voice) || Object.keys(voice).some((k) => !VOICE_KEYS.has(k))) return "BAD_VOICE";
  if (!LANG.test(String(voice.languageCode || ""))) return "BAD_VOICE";
  if (voice.name !== undefined && (!VOICE_NAME.test(String(voice.name)) || !String(voice.name).startsWith(`${voice.languageCode}-`))) return "BAD_VOICE";
  const audio = body.audioConfig;
  if (!isObject(audio) || Object.keys(audio).some((k) => !AUDIO_KEYS.has(k))) return "BAD_AUDIO";
  if (!ENCODINGS.has(audio.audioEncoding)) return "BAD_AUDIO";
  if (!inRange(audio.speakingRate, 0.5, 2) || !inRange(audio.pitch, -20, 20)
    || !inRange(audio.volumeGainDb, -96, 16) || !inRange(audio.sampleRateHertz, 8000, 48000)) return "BAD_AUDIO";
  return "";
}

// Paid calls currently running, per learner.
const inflight = new Map();

export function inflightOf(userId) {
  return inflight.get(userId) || 0;
}

export function beginCall(userId) {
  inflight.set(userId, inflightOf(userId) + 1);
  let done = false;
  return () => {
    if (done) return;
    done = true;
    const left = inflightOf(userId) - 1;
    if (left > 0) inflight.set(userId, left);
    else inflight.delete(userId);
  };
}

// Concurrency problems for a learner who has `quotaLeft` calls left this
// month (Infinity for the admin). Calls already running will each spend one
// unit, so starting another when they use up what is left would overshoot.
export function concurrencyProblem(userId, quotaLeft) {
  if (quotaLeft === Infinity) return "";
  const running = inflightOf(userId);
  if (running >= quotaLeft) return "QUOTA_RESERVED";
  if (running >= INFLIGHT_MAX) return "TOO_MANY_INFLIGHT";
  return "";
}

// Shadow report: what enforce mode would have refused since the server
// started (counts only).
const report = { since: new Date().toISOString(), checked: 0, wouldRefuse: {} };

export function noteCheck(route, reason) {
  report.checked += 1;
  if (!reason) return;
  const key = `${route}:${reason}`;
  report.wouldRefuse[key] = (report.wouldRefuse[key] || 0) + 1;
}

export function guardReport(mode = guardMode()) {
  return { mode, since: report.since, checked: report.checked, wouldRefuse: { ...report.wouldRefuse } };
}

// HTTP answer for a refused call in enforce mode.
export function refusal(reason) {
  if (reason === "QUOTA_RESERVED") return { status: 429, body: { error: "QUOTA_EXCEEDED", kind: "tts" } };
  if (reason === "TOO_MANY_INFLIGHT") return { status: 503, body: { error: "TTS_BUSY" } };
  return { status: 400, body: { error: "INVALID_REQUEST", reason } };
}
