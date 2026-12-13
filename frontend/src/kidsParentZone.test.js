import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { t } from "./i18n.js";

const KEYS = ["kidsParentBtn", "kidsParent", "kidsParentClose", "kidsExitHold"];

describe("kids parent zone: single entry for grown-ups", () => {
  it("every label exists in Chinese and English (no raw key shown)", () => {
    for (const lang of ["zh", "en"]) {
      for (const key of KEYS) {
        const text = t(lang, key);
        assert.ok(text && text !== key, `${lang}.${key}`);
      }
    }
  });

  it("the leave button still says where it goes", () => {
    assert.equal(t("zh", "kidsExitHold"), "回一般版");
    assert.match(t("en", "kidsExitHold"), /ECHO/);
  });

  it("the hold-to-exit wording is gone from both languages", () => {
    for (const lang of ["zh", "en"]) {
      for (const key of ["kidsExitHoldSub", "kidsExitHoldMore", "kidsExitHint"]) {
        assert.equal(t(lang, key), key, `${lang}.${key} should be removed`);
      }
    }
  });

  it("kids screen has one header entry and no leftover hold button", () => {
    const src = readFileSync(new URL("./KidsMode.jsx", import.meta.url), "utf8");
    assert.equal((src.match(/className="kids-parent-btn"/g) || []).length, 1);
    assert.doesNotMatch(src, /HoldButton|kidsHold/);
  });
});
