export function speechSupported() {
  return typeof window !== "undefined" && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

function recognitionCtor() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function micErrorKey(error) {
  const code = String(error?.error || error?.name || error?.message || error || "");
  if (/not-allowed|NotAllowed|Permission/i.test(code)) return "micDenied";
  if (/audio-capture|NotFound|DevicesNotFound/i.test(code)) return "micError";
  if (/not-supported|unsupported/i.test(code)) return "micOff";
  if (/aborted/i.test(code)) return "";
  if (/no-speech/i.test(code)) return "micError";
  if (/network/i.test(code)) return "micError";
  if (/busy|in-use|NotReadable|TrackStart/i.test(code)) return "micBusy";
  return "micError";
}

// Ask for mic permission without keeping a second capture open: the browser's
// speech engine opens the microphone itself, and holding our own stream at the
// same time can starve it on some phones. Permission is remembered by the
// browser, so the recognizer can start right after.
export async function ensureMicPermission() {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) return;
  try {
    const status = await navigator.permissions?.query({ name: "microphone" });
    if (status?.state === "granted") return;
  } catch { /* permissions API missing: fall through and ask */ }
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  stream.getTracks().forEach((track) => track.stop());
}

export function joinText(...parts) {
  return parts.map((part) => String(part || "").trim()).filter(Boolean).join(" ");
}

const FATAL_ERRORS = /not-allowed|service-not-allowed|audio-capture|language-not-supported/i;
const MAX_RESTARTS = 40;
const SETTLE_MS = 1800;

// Wraps the browser recognizer for press-and-hold talking.
// - Text is rebuilt from the whole result list each time, so engines that
//   replay earlier results (some Android builds) cannot duplicate words.
// - While handlers.shouldContinue() is true the recognizer is restarted when
//   the engine ends on its own (pause, time limit), keeping what was heard.
// - stop() waits for the engine's last result and returns everything heard,
//   including words that never became "final" before the button was released.
export function createRecognizer(lang, handlers = {}) {
  const Ctor = recognitionCtor();
  if (!Ctor) return null;
  let committed = "";
  let sessionFinal = "";
  let interim = "";
  let rec = null;
  let stopped = false;
  let fatal = false;
  let restarts = 0;
  let done = false;
  const waiters = [];

  const heard = () => joinText(committed, sessionFinal, interim);

  function finish() {
    if (done) return;
    done = true;
    handlers.onEnd?.();
    waiters.splice(0).forEach((resolve) => resolve(heard()));
  }

  function spawn() {
    const next = new Ctor();
    next.lang = lang || "en-US";
    next.interimResults = true;
    next.continuous = Boolean(handlers.continuous);
    next.maxAlternatives = 1;
    next.onresult = (event) => {
      let finals = "";
      let partial = "";
      for (let i = 0; i < event.results.length; i += 1) {
        const piece = event.results[i][0]?.transcript || "";
        if (event.results[i].isFinal) finals = joinText(finals, piece);
        else partial = joinText(partial, piece);
      }
      sessionFinal = finals;
      interim = partial;
      handlers.onText?.(heard(), { final: !partial });
    };
    next.onerror = (event) => {
      const code = String(event?.error || "");
      if (/no-speech|aborted/i.test(code) && handlers.shouldContinue) return;
      if (FATAL_ERRORS.test(code)) fatal = true;
      handlers.onError?.(event);
    };
    next.onend = () => {
      committed = heard();
      sessionFinal = "";
      interim = "";
      const again = !stopped && !fatal && restarts < MAX_RESTARTS && handlers.shouldContinue?.();
      if (!again) { finish(); return; }
      restarts += 1;
      setTimeout(() => {
        if (stopped) { finish(); return; }
        try { rec = spawn(); rec.start(); } catch (error) { handlers.onError?.(error); finish(); }
      }, 120);
    };
    return next;
  }

  rec = spawn();
  return {
    start() { rec.start(); },
    text: heard,
    stop(timeoutMs = SETTLE_MS) {
      stopped = true;
      return new Promise((resolve) => {
        if (done) { resolve(heard()); return; }
        waiters.push(resolve);
        setTimeout(() => { committed = heard(); sessionFinal = ""; interim = ""; finish(); }, timeoutMs);
        try { rec.stop(); } catch { finish(); }
      });
    },
    abort() {
      stopped = true;
      try { rec.abort(); } catch { /* ignore */ }
      finish();
    },
  };
}

// Push-to-talk hotkey: the Space bar, but never while a grown-up is typing or
// pressing a button/link, and never with a modifier held (those are shortcuts).
const TYPING_TAGS = /^(INPUT|TEXTAREA|SELECT|BUTTON|A|SUMMARY)$/i;

export function isTalkKey(event) {
  if (!event || (event.key !== " " && event.code !== "Space")) return false;
  if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return false;
  const el = event.target;
  if (el && (el.isContentEditable || TYPING_TAGS.test(el.tagName || ""))) return false;
  return true;
}
