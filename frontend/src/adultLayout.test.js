import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";

// Guards the adult typography/layout block in index.css (2026-12-13): readable sizes, touch-size targets,
// a visible keyboard focus ring (the Alt shortcuts make keyboard use normal), and no leakage into the kids tree.
const css = readFileSync(new URL("./index.css", import.meta.url), "utf8");
const block = css.slice(css.indexOf("/* ===== 大人版排版與功能按鈕字型"), css.indexOf("/* ===== 大人版 Neo-Brutalism"));

function px(source, selector, prop) {
  const m = source.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{[^}]*?${prop}:\\s*([\\d.]+)(px|rem)`));
  assert.ok(m, `${selector} ${prop} missing`);
  return m[2] === "rem" ? Number(m[1]) * 16 : Number(m[1]);
}

describe("adult typography and layout", () => {
  it("function buttons are at least 44px tall and 16px type; mini buttons at least 40px", () => {
    assert.ok(px(block, ".app-shell .btn", "min-height") >= 44);
    assert.ok(px(block, ".app-shell .btn", "font-size") >= 16);
    assert.ok(px(block, ".app-shell .btn-mini", "min-height") >= 40);
  });

  it("tab labels are at least 13px and tabs at least 60px tall", () => {
    assert.ok(px(block, ".app-shell .nav-btn", "font-size") >= 13);
    assert.ok(px(block, ".app-shell .nav-btn", "min-height") >= 60);
  });

  it("key caps stay readable (at least 11px)", () => {
    assert.ok(px(block, ".app-shell .nav-btn .kbd, .app-shell .kbd", "font-size") >= 11);
  });

  it("keyboard focus is always visible on the adult screens", () => {
    assert.match(block, /\.app-shell :is\(button[^)]*\):focus-visible\s*\{[^}]*outline:\s*3px solid/);
  });

  it("karaoke words are not pushed apart by extra padding or margin", () => {
    assert.match(block, /\.app-shell \.beat \{ margin: 0 0 2px; padding: 1px; \}/);
  });

  it("everything in the block is scoped to .app-shell (the kids tree is untouched)", () => {
    const rules = block.replace(/\/\*[\s\S]*?\*\//g, "").match(/[^{}]+\{/g) || [];
    for (const sel of rules) {
      const s = sel.trim();
      if (s.startsWith("@media")) continue;
      const flat = s.replace(/\([^)]*\)/g, "()");
      assert.ok(flat.split(",").every((part) => part.trim().startsWith(".app-shell")), `unscoped selector: ${s}`);
    }
    assert.doesNotMatch(block, /\.kids-/);
  });
});

// Neo-Brutalism for the adult version only (2026-12-13): thick deep-teal borders, hard offset shadows,
// a display face that does not fake-bold, and a reduced-motion escape. Kids keep their own look.
const neo = css.slice(css.indexOf("/* ===== 大人版 Neo-Brutalism"));

describe("adult neo-brutalism style", () => {
  it("the block exists and every selector is scoped to .app-shell", () => {
    assert.ok(css.includes("/* ===== 大人版 Neo-Brutalism"));
    const body = neo.replace(/\/\*[\s\S]*?\*\//g, "");
    const rules = body.match(/[^{}]+\{/g) || [];
    for (const sel of rules) {
      const s = sel.trim();
      if (s.startsWith("@media") || s.startsWith("@font-face")) continue;
      const flat = s.replace(/\([^)]*\)/g, "()");
      assert.ok(flat.split(",").every((p) => p.trim().startsWith(".app-shell")), `unscoped selector: ${s}`);
    }
    assert.doesNotMatch(body, /\.kids-|:root/);
  });

  it("buttons and panels have 2px+ deep-teal borders and a hard (unblurred) shadow", () => {
    assert.match(neo, /\.app-shell \.btn[^{]*\{[^}]*border:\s*2\.5px solid var\(--ls-ink\)/);
    assert.match(neo, /box-shadow:\s*3px 3px 0 var\(--ls-ink\)/);
    assert.doesNotMatch(neo, /box-shadow:[^;]*\d+px \d+px [1-9]\d*px/); // no blur radius
  });

  it("buttons press down on :active and the motion is switched off for reduced-motion users", () => {
    assert.match(neo, /\.btn:active[^{]*\{[^}]*translate\(3px, 3px\)/);
    assert.match(neo, /prefers-reduced-motion: reduce/);
  });

  it("the display family is a custom face with a 100-900 weight range (no synthetic bold) and CJK fallback", () => {
    assert.match(neo, /@font-face\s*\{[^}]*font-family:\s*"Echo Display"[^}]*font-weight:\s*100 900/);
    assert.match(neo, /archivo-black-latin-400-normal\.woff2/);
    assert.match(neo, /--ad-display:\s*"Echo Display",\s*"Noto Sans TC"/);
  });

  it("Archivo Black's licence ships with the build", async () => {
    const { FONT_FAMILIES } = await import("./pwa/pwaPlugin.js");
    assert.ok(FONT_FAMILIES.includes("archivo-black"));
  });
});
