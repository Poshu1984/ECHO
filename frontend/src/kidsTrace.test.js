import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { HIRAGANA_STROKES } from "./kidsStrokes.js";
import { ALL_KANA } from "./kidsHiragana.js";
import { COURSES } from "./kidsCourses.js";
import { MAX_MISSES, judgeStroke, pathLength, resample, sampleStroke, strokePath, strokesFor, traceStart, traceStroke } from "./kidsTrace.js";

// Independent table of textbook stroke counts (小学校で習う ひらがなの画数),
// typed separately from the stroke data so a missing or extra stroke fails.
const STROKE_COUNT = {
  あ: 3, い: 2, う: 2, え: 2, お: 3,
  か: 3, き: 4, く: 1, け: 3, こ: 2,
  さ: 3, し: 1, す: 2, せ: 3, そ: 1,
  た: 4, ち: 2, つ: 1, て: 1, と: 2,
  な: 4, に: 3, ぬ: 2, ね: 2, の: 1,
  は: 3, ひ: 1, ふ: 4, へ: 1, ほ: 4,
  ま: 3, み: 2, む: 3, め: 2, も: 3,
  や: 3, ゆ: 2, よ: 2,
  ら: 2, り: 2, る: 1, れ: 2, ろ: 1,
  わ: 2, を: 3, ん: 1,
};

function seeded(seed = 11) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

// What a finger on glass produces: the model curve, densely sampled.
const traced = (stroke) => sampleStroke(stroke, 12).map((p) => [p[0], p[1]]);
const jitter = (pts, amp, rng) => pts.map(([x, y]) => [x + (rng() - 0.5) * 2 * amp, y + (rng() - 0.5) * 2 * amp]);
const shift = (pts, dx, dy) => pts.map(([x, y]) => [x + dx, y + dy]);
// Real finger drift is slow, not per-point noise: bend the line sideways
// with a gentle wave.
const wave = (pts, amp, cycles = 1.5) => pts.map(([x, y], i) => {
  const t = i / Math.max(1, pts.length - 1);
  return [x + amp * Math.sin(t * Math.PI * 2 * cycles), y + amp * Math.cos(t * Math.PI * 2 * cycles)];
});
const scale = (pts, k) => pts.map(([x, y]) => [50 + (x - 50) * k, 50 + (y - 50) * k]);

describe("hiragana stroke data", () => {
  it("covers exactly the 46 kana of the hiragana course", () => {
    assert.deepEqual(Object.keys(HIRAGANA_STROKES).sort(), ALL_KANA.map((k) => k.k).sort());
  });

  it("has the textbook stroke count for every kana", () => {
    for (const [ch, strokes] of Object.entries(HIRAGANA_STROKES)) {
      assert.equal(strokes.length, STROKE_COUNT[ch], `${ch} stroke count`);
    }
    const total = Object.values(STROKE_COUNT).reduce((a, b) => a + b, 0);
    assert.equal(Object.values(HIRAGANA_STROKES).flat().length, total);
  });

  it("keeps every point inside the writing box, with no repeated points", () => {
    for (const [ch, strokes] of Object.entries(HIRAGANA_STROKES)) {
      strokes.forEach((s, i) => {
        assert.ok(s.length >= 2, `${ch} stroke ${i + 1} has a start and an end`);
        s.forEach((p, j) => {
          assert.ok(p[0] >= 8 && p[0] <= 92 && p[1] >= 8 && p[1] <= 92, `${ch} stroke ${i + 1} point ${j} inside`);
          assert.ok(p.length === 2 || p[2] === 1, `${ch} only uses 1 as the corner flag`);
          if (j) assert.ok(p[0] !== s[j - 1][0] || p[1] !== s[j - 1][1], `${ch} stroke ${i + 1} repeats a point`);
        });
        assert.ok(!s[0][2] && !s[s.length - 1][2], `${ch} ends are not marked as corners`);
      });
    }
  });

  it("follows the basic writing directions (horizontals left→right, verticals top→bottom)", () => {
    for (const [ch, strokes] of Object.entries(HIRAGANA_STROKES)) {
      strokes.forEach((s, i) => {
        const [x0, y0] = s[0];
        const [x1, y1] = s[s.length - 1];
        const dx = x1 - x0;
        const dy = y1 - y0;
        if (Math.abs(dx) > 2 * Math.abs(dy)) assert.ok(dx > 0, `${ch} stroke ${i + 1} horizontal goes left→right`);
        if (Math.abs(dy) > 2 * Math.abs(dx)) assert.ok(dy > 0, `${ch} stroke ${i + 1} vertical goes top→bottom`);
      });
      // The first stroke starts in the upper part (へ starts mid-left) (writing goes top → bottom).
      assert.ok(strokes[0][0][1] <= 60, `${ch} first stroke starts in the upper part`);
    }
  });

  it("puts the separate dots and short strokes where the textbook does", () => {
    // お / む: the dot comes last, top right.
    for (const ch of ["お", "む"]) {
      const dot = HIRAGANA_STROKES[ch].at(-1);
      assert.ok(dot[0][0] > 60 && dot[0][1] < 40, `${ch} dot top right, written last`);
    }
    // な: the dot is the 3rd stroke; や: the dot is the 2nd stroke.
    assert.ok(pathLength(HIRAGANA_STROKES["な"][2]) < 20);
    assert.ok(pathLength(HIRAGANA_STROKES["や"][1]) < 20);
    // ふ: centre-top, centre, left, right.
    const f = HIRAGANA_STROKES["ふ"].map((s) => s[0][0]);
    assert.ok(f[2] < f[1] && f[1] < f[3]);
    // よ / ら / う / え: the short top stroke comes first.
    for (const ch of ["よ", "ら", "う", "え"]) {
      assert.ok(pathLength(HIRAGANA_STROKES[ch][0]) < 30, `${ch} short stroke first`);
    }
    // け, に, は, ほ: the left vertical comes first.
    for (const ch of ["け", "に", "は", "ほ"]) {
      assert.ok(HIRAGANA_STROKES[ch][0][0][0] < 30, `${ch} left vertical first`);
    }
    // ね, れ, わ: the vertical comes first.
    for (const ch of ["ね", "れ", "わ"]) {
      const s = HIRAGANA_STROKES[ch][0];
      assert.ok(s[0][0] === s.at(-1)[0] && s.at(-1)[1] - s[0][1] > 60, `${ch} vertical first`);
    }
  });

  it("draws a smooth SVG path that starts at the first point", () => {
    for (const strokes of Object.values(HIRAGANA_STROKES)) {
      for (const s of strokes) {
        const d = strokePath(s);
        assert.match(d, /^M[\d.]+ [\d.]+( L-?[\d.]+ -?[\d.]+)+$/);
        assert.ok(d.startsWith(`M${s[0][0]} ${s[0][1]}`));
      }
    }
  });

  it("keeps corners sharp: the curve passes exactly through a corner point", () => {
    const s = HIRAGANA_STROKES["く"][0];
    const pts = sampleStroke(s);
    assert.ok(pts.some((p) => p[0] === 30 && p[1] === 50));
  });
});

describe("finger tracing judge", () => {
  it("accepts every stroke traced on the model, for both age groups", () => {
    for (const [ch, strokes] of Object.entries(HIRAGANA_STROKES)) {
      strokes.forEach((s, i) => {
        for (const band of ["little", "big"]) {
          assert.equal(judgeStroke(traced(s), s, band).ok, true, `${ch} stroke ${i + 1} (${band})`);
        }
      });
    }
  });

  it("accepts wobbly, slightly small or slightly offset strokes (kids' fingers)", () => {
    const rng = seeded();
    for (const [ch, strokes] of Object.entries(HIRAGANA_STROKES)) {
      strokes.forEach((s, i) => {
        assert.equal(judgeStroke(jitter(traced(s), 3, rng), s, "big").ok, true, `${ch} ${i + 1} shaky`);
        assert.equal(judgeStroke(wave(traced(s), 4), s, "big").ok, true, `${ch} ${i + 1} drifting`);
        assert.equal(judgeStroke(wave(traced(s), 6), s, "little").ok, true, `${ch} ${i + 1} drifting (little)`);
        assert.equal(judgeStroke(scale(traced(s), 0.88), s, "big").ok, true, `${ch} ${i + 1} small`);
        assert.equal(judgeStroke(shift(traced(s), 5, -4), s, "big").ok, true, `${ch} ${i + 1} offset`);
        assert.equal(judgeStroke(jitter(shift(traced(s), 8, 6), 5, rng), s, "little").ok, true, `${ch} ${i + 1} little band`);
      });
    }
  });

  it("says 'reverse' when the shape is right but the direction is backwards", () => {
    let checked = 0;
    for (const [ch, strokes] of Object.entries(HIRAGANA_STROKES)) {
      strokes.forEach((s, i) => {
        if (pathLength(sampleStroke(s)) < 20) return;
        const back = [...traced(s)].reverse();
        // A stroke whose two ends almost meet (の-like loops) can't be told
        // apart by its ends; it must at least not be accepted.
        const v = judgeStroke(back, s, "big");
        assert.equal(v.ok, false, `${ch} ${i + 1} reversed is not accepted`);
        if (Math.hypot(s[0][0] - s.at(-1)[0], s[0][1] - s.at(-1)[1]) > 30) {
          assert.equal(v.why, "reverse", `${ch} ${i + 1} reversed`);
          checked += 1;
        }
      });
    }
    assert.ok(checked > 50);
  });

  it("never praises a backwards stroke, however short (dots and flicks too)", () => {
    for (const [ch, strokes] of Object.entries(HIRAGANA_STROKES)) {
      strokes.forEach((s, i) => {
        for (const band of ["little", "big"]) {
          const v = judgeStroke([...traced(s)].reverse(), s, band);
          assert.equal(v.ok, false, `${ch} ${i + 1} reversed (${band})`);
        }
      });
    }
    // The short ones get the "wrong way" hint, not a generic miss.
    for (const [ch, i] of [["お", 2], ["な", 2], ["ふ", 0], ["ふ", 2], ["ふ", 3], ["む", 2], ["や", 1], ["ら", 0]]) {
      const s = HIRAGANA_STROKES[ch][i];
      assert.equal(judgeStroke([...traced(s)].reverse(), s, "big").why, "reverse", `${ch} ${i + 1}`);
    }
  });

  it("requires the loops: skipping one is not accepted (older children; big loops for all)", () => {
    // [kana, stroke index, model point indexes that form the loop]
    const loops = [
      ["す", 1, [3, 4, 5, 6], false], ["な", 3, [2, 3, 4, 5], true], ["は", 2, [2, 3, 4, 5], true],
      ["ま", 2, [2, 3, 4, 5], true], ["よ", 1, [2, 3, 4, 5], true], ["む", 1, [2, 3, 4, 5], false],
      ["お", 1, [3, 4, 5, 6], false], ["あ", 2, [3, 4, 5], true], ["る", 0, [6, 7, 8, 9], true], ["ほ", 3, [2, 3, 4, 5], true],
    ];
    for (const [ch, i, drop, alsoLittle] of loops) {
      const model = HIRAGANA_STROKES[ch][i];
      const skipped = traced(model.filter((_, j) => !drop.includes(j)));
      assert.equal(judgeStroke(skipped, model, "big").ok, false, `${ch} ${i + 1} loop skipped (big)`);
      if (alsoLittle) assert.equal(judgeStroke(skipped, model, "little").ok, false, `${ch} ${i + 1} loop skipped (little)`);
    }
  });

  it("does not accept a straight line in place of a curve", () => {
    for (const [ch, i] of [["す", 1], ["ね", 1], ["の", 0], ["ゆ", 0], ["し", 0], ["つ", 0], ["ん", 0]]) {
      const s = HIRAGANA_STROKES[ch][i];
      assert.equal(judgeStroke(traced([s[0], s.at(-1)]), s, "big").ok, false, `${ch} ${i + 1}`);
    }
  });

  it("does not accept a quick flick on a dot that is far too short", () => {
    const dot = HIRAGANA_STROKES["や"][1];
    assert.equal(judgeStroke([[44, 18], [46, 21]], dot, "big").ok, false);
  });

  it("rejects a stroke drawn in the wrong place", () => {
    for (const [ch, strokes] of Object.entries(HIRAGANA_STROKES)) {
      strokes.forEach((s, i) => {
        for (const band of ["little", "big"]) {
          assert.equal(judgeStroke(shift(traced(s), 32, 0), s, band).ok, false, `${ch} ${i + 1} far right`);
          assert.equal(judgeStroke(shift(traced(s), 0, 32), s, band).ok, false, `${ch} ${i + 1} far down`);
        }
      });
    }
  });

  it("does not accept the next stroke in place of the current one (older children)", () => {
    for (const [ch, strokes] of Object.entries(HIRAGANA_STROKES)) {
      for (let i = 0; i + 1 < strokes.length; i += 1) {
        assert.equal(judgeStroke(traced(strokes[i + 1]), strokes[i], "big").ok, false, `${ch}: stroke ${i + 2} for ${i + 1}`);
      }
    }
  });

  it("treats a tap or a tiny scribble as 'short', and survives junk input", () => {
    const s = HIRAGANA_STROKES["あ"][1];
    assert.equal(judgeStroke([[44, 14]], s).why, "short");
    assert.equal(judgeStroke([[44, 14], [45, 15]], s).why, "short");
    assert.equal(judgeStroke([], s).why, "short");
    assert.equal(judgeStroke(null, s).why, "short");
    assert.equal(judgeStroke([[NaN, 1], [2, NaN]], s).why, "short");
    // Short model strokes (dots) still accept a short, correct flick.
    const dot = HIRAGANA_STROKES["お"][2];
    assert.equal(judgeStroke([[68, 24], [73, 28], [78, 33]], dot, "little").ok, true);
  });

  it("resamples to evenly spaced points", () => {
    const pts = resample([[0, 0], [10, 0], [10, 10]], 5);
    assert.equal(pts.length, 5);
    assert.deepEqual(pts[0], [0, 0]);
    assert.deepEqual(pts[4], [10, 10]);
    assert.deepEqual(pts[2], [10, 0]);
    assert.equal(resample([[3, 4]], 4).length, 4);
    assert.deepEqual(resample([], 4), []);
  });
});

describe("tracing session", () => {
  const strokes = HIRAGANA_STROKES["た"];

  it("walks through the strokes in order and finishes", () => {
    let st = traceStart(strokes);
    assert.deepEqual(st, { total: 4, at: 0, misses: 0, helped: [], finished: false });
    for (let i = 0; i < 4; i += 1) {
      const r = traceStroke(st, traced(strokes[i]), strokes, "big");
      assert.equal(r.result, "ok");
      st = r.state;
    }
    assert.equal(st.finished, true);
    assert.equal(traceStroke(st, traced(strokes[0]), strokes, "big").result, "finished");
  });

  it(`draws the stroke for the child after ${MAX_MISSES} misses, so nobody gets stuck`, () => {
    let st = traceStart(strokes);
    const wrong = shift(traced(strokes[0]), 0, 40);
    for (let i = 1; i < MAX_MISSES; i += 1) {
      const r = traceStroke(st, wrong, strokes, "big");
      assert.equal(r.result, "off");
      assert.equal(r.state.misses, i);
      st = r.state;
    }
    const r = traceStroke(st, wrong, strokes, "big");
    assert.equal(r.result, "helped");
    assert.equal(r.state.at, 1);
    assert.equal(r.state.misses, 0);
    assert.deepEqual(r.state.helped, [0]);
  });

  it("does not count stray taps as tries", () => {
    const st = traceStart(strokes);
    const r = traceStroke(st, [[10, 10]], strokes, "big");
    assert.equal(r.result, "short");
    assert.equal(r.state, st);
  });

  it("counts a backwards stroke as a try and reports it", () => {
    const r = traceStroke(traceStart(strokes), [...traced(strokes[1])].reverse(), [strokes[1]], "big");
    assert.equal(r.result, "reverse");
    assert.equal(r.state.misses, 1);
  });
});

describe("tracing in the courses", () => {
  it("is available for every hiragana and only where stroke data exists", () => {
    const ja = COURSES["ja-hiragana"];
    for (const k of ja.all) assert.ok(strokesFor(ja, k.k), k.k);
    assert.equal(strokesFor(ja, "x"), null);
    for (const course of Object.values(COURSES)) {
      if (course.id === "ja-hiragana") continue;
      for (const k of course.all) assert.equal(strokesFor(course, k.k), null, `${course.id} has no tracing yet`);
    }
    assert.equal(strokesFor(null, "あ"), null);
  });
});
