// Generated sound effects (Web Audio; no files, no network, works offline). One small design for both the adult
// and the kids version: bright rising notes mean "right / done", low falling notes mean "wrong / error",
// and very short soft blips confirm a button press.
const n = (f, at, dur, gain, type = "sine") => ({ f, at, dur, gain, type });

const DESIGN = {
  right: [n(523, 0, 0.16, 0.22, "triangle"), n(659, 0.08, 0.16, 0.22, "triangle"), n(784, 0.16, 0.28, 0.24, "triangle")],
  wrong: [n(233, 0, 0.18, 0.2, "triangle"), n(175, 0.13, 0.3, 0.2, "triangle")],
  done: [n(523, 0, 0.14, 0.2, "triangle"), n(659, 0.1, 0.14, 0.2, "triangle"), n(784, 0.2, 0.14, 0.2, "triangle"), n(1047, 0.3, 0.4, 0.24, "triangle")],
  send: [n(440, 0, 0.06, 0.14), n(660, 0.05, 0.09, 0.14)],
  start: [n(523, 0, 0.12, 0.16), n(784, 0.09, 0.22, 0.18)],
  save: [n(784, 0, 0.1, 0.16), n(988, 0.08, 0.2, 0.16)],
  tab: [n(660, 0, 0.05, 0.08)],
  tap: [n(880, 0, 0.035, 0.07)],
  error: [n(196, 0, 0.12, 0.16, "sawtooth"), n(147, 0.1, 0.22, 0.16, "sawtooth")],
};

export const SFX_NAMES = Object.keys(DESIGN);
export const sfxNotes = (name) => DESIGN[name] || [];

// While a teacher voice is speaking, only the sounds that carry an answer play.
const ALWAYS = new Set(["right", "wrong", "done", "error"]);
const KEY = "echo-sfx";

function defaultCtx() {
  const Ctx = typeof window !== "undefined" ? window.AudioContext || window.webkitAudioContext : null;
  return Ctx ? new Ctx() : null;
}
function defaultBusy() {
  try { return !!window.speechSynthesis?.speaking; } catch { return false; }
}

export function createSfx({ ctxFactory = defaultCtx, storage = typeof localStorage === "undefined" ? null : localStorage, busy = defaultBusy, now = () => Date.now() } = {}) {
  let prefs = { on: true, vol: 0.6 };
  try {
    const saved = JSON.parse(storage?.getItem(KEY) || "null");
    if (saved) prefs = { on: saved.on !== false, vol: Math.min(1, Math.max(0, Number(saved.vol ?? 0.6))) };
  } catch { /* keep defaults */ }
  let ctx = null;
  const last = new Map();
  let lastAny = -1e9;
  const save = () => { try { storage?.setItem(KEY, JSON.stringify(prefs)); } catch { /* optional */ } };

  return {
    get: () => ({ ...prefs }),
    // true when no effect has played in the last `ms` (lets the generic button tap stay out of the way)
    quietFor: (ms) => now() - lastAny >= ms,
    setEnabled(on) { prefs.on = !!on; save(); },
    setVolume(v) { prefs.vol = Math.min(1, Math.max(0, Number(v) || 0)); save(); },
    play(name) {
      try {
        const notes = sfxNotes(name);
        if (!notes.length || !prefs.on || prefs.vol <= 0) return;
        if (!ALWAYS.has(name) && busy()) return;
        const t = now();
        if (t - (last.get(name) ?? -1e9) < 40) return;
        last.set(name, t);
        lastAny = t;
        ctx = ctx || ctxFactory();
        if (!ctx) return;
        if (ctx.state === "suspended") ctx.resume();
        for (const note of notes) {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = note.type;
          o.frequency.value = note.f;
          const t0 = ctx.currentTime + note.at;
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(Math.max(0.0002, note.gain * prefs.vol), t0 + 0.012);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + note.dur);
          o.connect(g).connect(ctx.destination);
          o.start(t0);
          o.stop(t0 + note.dur + 0.03);
        }
      } catch { /* sound effects are optional */ }
    },
  };
}

export const sfx = createSfx();
export const playSfx = (name) => sfx.play(name);
