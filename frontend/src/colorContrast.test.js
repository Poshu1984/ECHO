import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";

// Guards the brand colours: if someone changes a token or the pairs below, the
// text/controls must still be readable (WCAG 2.x: 4.5:1 text, 3:1 control edges).
// Two themes live in index.css: the kids tree uses the :root "Lingostep" tokens, the adult
// tree (.app-shell) overrides them with the 2026-12-13 palette. Both are checked.
const css = readFileSync(new URL("./index.css", import.meta.url), "utf8");
const ADULT_MARK = "/* ===== 大人版配色";
const adultAt = css.indexOf(ADULT_MARK);
assert.ok(adultAt > 0, "adult palette block missing");
const KIDS_CSS = css.slice(0, adultAt);
const ADULT_CSS = css.slice(adultAt);

function tokenIn(source, name, fallback) {
  const hits = [...source.matchAll(new RegExp(`${name}:\\s*([^;]+);`, "g"))];
  if (!hits.length) {
    assert.ok(fallback, `missing ${name}`);
    return fallback(name);
  }
  const value = hits[hits.length - 1][1].trim();
  const ref = value.match(/^var\((--[\w-]+)\)$/);
  return ref ? tokenIn(source, ref[1], fallback) : value.toUpperCase();
}
const kidsToken = (name) => tokenIn(KIDS_CSS, name);
const adultToken = (name) => tokenIn(ADULT_CSS, name, kidsToken);

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const WHITE = "#FFFFFF";
const TEXT_PAIRS = [
  ["--ls-ink", "--ls-paper"], ["--ls-muted", "--ls-paper"], ["--ls-muted", WHITE], ["--ls-faint", WHITE], ["--ls-faint", "--ls-paper"],
  ["--ls-purple", WHITE], [WHITE, "--ls-purple"], ["--ls-purple", "--ls-lilac"], ["--ls-purple", "--ls-lime"],
  ["--ls-retry", "--ls-retry-bg"], ["--ls-wine", WHITE], ["--ls-ink", "--ls-lime"],
];
const EDGE_PAIRS = [["--ls-line-strong", WHITE], ["--ls-line-strong", "--ls-paper"]];

for (const [label, token] of [["kids (Lingostep)", kidsToken], ["adult (2026-12-13 palette)", adultToken]]) {
  const val = (x) => (x.startsWith("#") ? x : token(x));
  describe(`brand colour contrast: ${label}`, () => {
    for (const [fg, bg] of TEXT_PAIRS) {
      it(`text ${fg} on ${bg} is at least 4.5:1`, () => {
        assert.ok(ratio(val(fg), val(bg)) >= 4.5, `${fg} ${val(fg)} on ${bg} ${val(bg)} = ${ratio(val(fg), val(bg)).toFixed(2)}`);
      });
    }
    for (const [fg, bg] of EDGE_PAIRS) {
      it(`control edge ${fg} on ${bg} is at least 3:1`, () => {
        assert.ok(ratio(val(fg), val(bg)) >= 3, `${fg} = ${ratio(val(fg), val(bg)).toFixed(2)}`);
      });
    }
    it("the quiet Chinese text stays clearly lighter than the lit part", () => {
      assert.notEqual(token("--ls-faint"), token("--ls-purple"));
      assert.ok(luminance(token("--ls-faint")) > luminance(token("--ls-purple")) * 2);
    });
  });
}

describe("adult palette (reference image) and kids isolation", () => {
  it("adult primary button (white on teal) and rust text meet 4.5:1", () => {
    assert.ok(ratio(WHITE, adultToken("--ad-primary")) >= 4.5);
    assert.ok(ratio(adultToken("--ls-wine"), adultToken("--ls-paper")) >= 4.5);
  });
  it("the orange #D35E36 stays decoration-only (it cannot carry white text)", () => {
    assert.ok(ratio(WHITE, "#D35E36") < 4.5);
    assert.equal(adultToken("--ad-accent"), "#D35E36");
    assert.notEqual(adultToken("--ls-wine"), "#D35E36");
  });
  it("kids tokens keep the Lingostep purple/lime/lilac", () => {
    assert.equal(kidsToken("--ls-purple"), "#392477");
    assert.equal(kidsToken("--ls-lime"), "#D9F36B");
    assert.equal(kidsToken("--ls-lilac"), "#CEC0FF");
  });
  it("the adult overrides are scoped to .app-shell, never :root or .kids-shell", () => {
    assert.ok(/\.app-shell\s*\{[^}]*--ls-purple/.test(ADULT_CSS));
    assert.ok(!/:root|\.kids-/.test(ADULT_CSS.replace(/\/\*[\s\S]*?\*\//g, "")));
  });
});
