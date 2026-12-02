import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HOLD_MS, holdOutcome } from "./kidsHold.js";
import { t } from "./i18n.js";

describe("kids exit button (hold to leave)", () => {
  it("only a full hold counts; a quick tap asks to hold longer", () => {
    assert.equal(holdOutcome(HOLD_MS), "done");
    assert.equal(holdOutcome(HOLD_MS + 500), "done");
    assert.equal(holdOutcome(120), "tooShort");
    assert.equal(holdOutcome(HOLD_MS - 1), "tooShort");
    assert.equal(holdOutcome(0), "tooShort");
    assert.equal(holdOutcome(Number.NaN), "tooShort");
  });

  it("is short enough that grown-ups don't give up, long enough that kids don't trigger it by accident", () => {
    assert.ok(HOLD_MS >= 1000 && HOLD_MS <= 2000, String(HOLD_MS));
  });

  it("phones do not turn the long press into text selection or a callout menu", () => {
    const css = readFileSync(new URL("./index.css", import.meta.url), "utf8");
    const rule = css.match(/\.kids-hold,[^{]*\{[^}]*\}/)?.[0] || "";
    for (const decl of ["touch-action: none", "user-select: none", "-webkit-user-select: none", "-webkit-touch-callout: none"]) {
      assert.ok(rule.includes(decl), decl);
    }
  });

  it("tells a grown-up who only tapped what to do", () => {
    assert.match(t("zh", "kidsExitHoldMore"), /按住/);
    assert.notEqual(t("en", "kidsExitHoldMore"), "kidsExitHoldMore");
  });
});
