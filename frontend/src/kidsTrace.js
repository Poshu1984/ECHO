// Kids mode · finger tracing engine (pure functions, no DOM).
//
// A stroke is checked the way a teacher watches a child write: did it start
// in the right place, go the right way, follow the shape and end in the right
// place? Size and speed don't matter. Coordinates are on the 100 × 100 grid
// used by kidsStrokes.js.
//
// Kind by design: 3–6 year olds get wider tolerances; after MAX_MISSES tries
// on one stroke the app draws it for the child and moves on, so nobody gets
// stuck. Nothing here is stored anywhere.

export const MAX_MISSES = 3;
const SAMPLES = 32;

// Tolerances in grid units (the whole box is 100 wide).
export const TOLERANCE = {
  little: { ends: 26, mean: 15, worst: 34 },
  big: { ends: 20, mean: 11, worst: 26 },
};

function dist(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

export function pathLength(points) {
  let n = 0;
  for (let i = 1; i < points.length; i += 1) n += dist(points[i - 1], points[i]);
  return n;
}

// Catmull-Rom spline through the points, sampled as a polyline. Corners
// (third value 1) split the curve so the turn stays sharp.
export function sampleStroke(stroke, steps = 8) {
  const pts = stroke.map((p) => [p[0], p[1], p[2] === 1]);
  const pieces = [];
  let cur = [pts[0]];
  for (let i = 1; i < pts.length; i += 1) {
    cur.push(pts[i]);
    if (pts[i][2] && i < pts.length - 1) {
      pieces.push(cur);
      cur = [pts[i]];
    }
  }
  pieces.push(cur);
  const out = [[pts[0][0], pts[0][1]]];
  for (const piece of pieces) {
    for (let i = 0; i < piece.length - 1; i += 1) {
      const p0 = piece[i - 1] || piece[i];
      const p1 = piece[i];
      const p2 = piece[i + 1];
      const p3 = piece[i + 2] || p2;
      for (let s = 1; s <= steps; s += 1) {
        const t = s / steps;
        const t2 = t * t;
        const t3 = t2 * t;
        const f = (k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
        out.push([Math.round(f(0) * 10) / 10, Math.round(f(1) * 10) / 10]);
      }
    }
  }
  return out;
}

export function strokePath(stroke) {
  const pts = sampleStroke(stroke);
  return pts.map((p, i) => `${i ? "L" : "M"}${p[0]} ${p[1]}`).join(" ");
}

// Evenly spaced points along a polyline (by distance travelled).
export function resample(points, n = SAMPLES) {
  const clean = points.filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]));
  if (!clean.length) return [];
  const total = pathLength(clean);
  if (clean.length === 1 || total === 0) return Array.from({ length: n }, () => [clean[0][0], clean[0][1]]);
  const step = total / (n - 1);
  const out = [[clean[0][0], clean[0][1]]];
  let need = step;
  let walked = 0;
  for (let i = 1; i < clean.length && out.length < n; i += 1) {
    const a = clean[i - 1];
    const b = clean[i];
    const seg = dist(a, b);
    while (seg > 0 && walked + seg >= need && out.length < n) {
      const t = (need - walked) / seg;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      need += step;
    }
    walked += seg;
  }
  const last = clean[clean.length - 1];
  while (out.length < n) out.push([last[0], last[1]]);
  return out;
}

function compare(drawn, model) {
  let sum = 0;
  let worst = 0;
  for (let i = 0; i < drawn.length; i += 1) {
    const d = dist(drawn[i], model[i]);
    sum += d;
    if (d > worst) worst = d;
  }
  return { mean: sum / drawn.length, worst, start: dist(drawn[0], model[0]), end: dist(drawn[drawn.length - 1], model[model.length - 1]) };
}

// Clean up raw finger input: drop junk and near-duplicate points, then
// smooth out tremor with a small moving average (ends kept as drawn).
export function tidy(points) {
  if (!Array.isArray(points)) return [];
  const clean = [];
  for (const p of points) {
    if (!Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) continue;
    const last = clean[clean.length - 1];
    if (!last || dist(last, p) >= 1.5) clean.push([p[0], p[1]]);
  }
  if (clean.length < 5) return clean;
  return clean.map((p, i) => {
    if (i === 0 || i === clean.length - 1) return p;
    const win = clean.slice(Math.max(0, i - 2), i + 3);
    return [win.reduce((a, q) => a + q[0], 0) / win.length, win.reduce((a, q) => a + q[1], 0) / win.length];
  });
}

// Judge one drawn stroke against the model stroke.
// why: "ok" | "short" (a tap or tiny scribble) | "reverse" (right shape,
// wrong direction) | "off" (wrong place or shape).
export function judgeStroke(raw, stroke, bandId = "big") {
  const drawn = tidy(raw);
  const tol = TOLERANCE[bandId] || TOLERANCE.big;
  const modelLine = sampleStroke(stroke);
  const modelLen = pathLength(modelLine);
  const drawnLen = pathLength(drawn);
  const minLen = Math.min(modelLen * 0.35, 10);
  if (drawn.length < 2 || drawnLen < Math.max(3, minLen)) return { ok: false, why: "short" };
  const a = resample(drawn);
  const m = resample(modelLine);
  const fwd = compare(a, m);
  const rev = compare(a, [...m].reverse());
  const fits = (s) => s.start <= tol.ends && s.end <= tol.ends && s.mean <= tol.mean && s.worst <= tol.worst;
  if (fits(fwd)) return { ok: true, why: "ok", score: fwd };
  // Only call it "reverse" when the stroke is long enough for direction to be
  // visible and the reversed stroke clearly matches.
  if (modelLen >= 14 && fits(rev)) return { ok: false, why: "reverse", score: fwd };
  return { ok: false, why: "off", score: fwd };
}

// --- one tracing session for a single kana --------------------------------

export function traceStart(strokes) {
  return { total: strokes.length, at: 0, misses: 0, helped: [], finished: strokes.length === 0 };
}

// Feed one drawn stroke. Returns the next state and what happened:
// "ok" | "helped" (the app finished this stroke after too many tries) |
// "short" | "reverse" | "off" | "finished" (already done; ignored).
export function traceStroke(state, drawn, strokes, bandId) {
  if (state.finished) return { state, result: "finished" };
  const verdict = judgeStroke(drawn, strokes[state.at], bandId);
  if (verdict.ok) return { state: advance(state, false), result: "ok" };
  // A stray tap shouldn't count as a try.
  if (verdict.why === "short") return { state, result: "short" };
  const misses = state.misses + 1;
  if (misses >= MAX_MISSES) return { state: advance(state, true), result: "helped" };
  return { state: { ...state, misses }, result: verdict.why };
}

function advance(state, helped) {
  const at = state.at + 1;
  return {
    ...state,
    at,
    misses: 0,
    helped: helped ? [...state.helped, state.at] : state.helped,
    finished: at >= state.total,
  };
}

export function strokesFor(course, ch) {
  const list = course?.strokes?.[ch];
  return Array.isArray(list) && list.length ? list : null;
}
