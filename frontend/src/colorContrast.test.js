import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";

// Guards the brand colours: if someone changes a token or the pairs below, the
// text/controls must still be readable (WCAG 2.x: 4.5:1 text, 3:1 control edges).
const css = readFileSync(new URL("./index.css", import.meta.url), "utf8");

function token(name) {
  const hits = [...css.matchAll(new RegExp(`${name}:\\s*([^;]+);`, "g"))];
  assert.ok(hits.length, `missing ${name}`);
  const value = hits[hits.length - 1][1].trim();
  const ref = value.match(/^var\((--[\w-]+)\)$/);
  return ref ? token(ref[1]) : value.toUpperCase();
}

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
const val = (x) => (x.startsWith("#") ? x : token(x));

describe("brand colour contrast", () => {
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
