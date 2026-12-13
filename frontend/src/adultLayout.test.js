import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";

// Guards the adult typography/layout block in index.css (2026-12-13): readable sizes, touch-size targets,
// a visible keyboard focus ring (the Alt shortcuts make keyboard use normal), and no leakage into the kids tree.
const css = readFileSync(new URL("./index.css", import.meta.url), "utf8");
const block = css.slice(css.indexOf("/* ===== 大人版排版與功能按鈕字型"));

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
