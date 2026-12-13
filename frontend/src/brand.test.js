import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { MASCOTS } from "./brandMascots.js";
import { UI_LANGS, t } from "./i18n.js";

const pub = new URL("../public/", import.meta.url);

describe("ECHO brand assets", () => {
  it("ships the logo, app icons and UI icons the app references", () => {
    for (const file of [
      "brand/logo/mark-primary.svg", "brand/mascots/lingostep-lineup.png",
      "brand/app-adult/lingostep-192.png", "brand/app-adult/lingostep-512.png", "brand/app-adult/lingostep-maskable-512.png", "brand/app-adult/favicon.svg", "brand/app-adult/favicon.ico", "brand/adult/logo/mark-primary.svg", "brand/adult/mascots/lingostep-lineup.png", "brand/adult/mascots/nami-hello.svg",
      "brand/app/lingostep-180.png", "brand/app/lingostep-192.png", "brand/app/lingostep-512.png", "brand/app/favicon.svg",
      ...["speak", "listen", "read", "grammar", "write", "retry", "confused", "review", "mastered"].map((n) => `brand/icons/${n}.svg`),
    ]) assert.ok(existsSync(new URL(file, pub)), file);
  });

  it("points the PWA manifest at the new name and icons", () => {
    const manifest = JSON.parse(readFileSync(new URL("manifest.webmanifest", pub), "utf8"));
    assert.equal(manifest.short_name, "ECHO");
    assert.equal(manifest.name, "ECHO");
    for (const icon of manifest.icons) assert.ok(existsSync(new URL(icon.src.slice(1), pub)), icon.src);
  });

  it("has three mascots with three looks, each with eyes and a mouth", () => {
    for (const id of ["koto", "pip", "nami"]) {
      for (const look of ["hello", "focus", "celebrate"]) {
        const l = MASCOTS[id].looks[look];
        assert.ok(l.body.length >= 6, `${id} ${look} body`);
        assert.ok(l.eyes.length >= 2, `${id} ${look} eyes`);
        assert.ok(l.mouth && l.mouthCenter.every(Number.isFinite), `${id} ${look} mouth`);
      }
    }
  });

  it("uses the new slogan in every UI language", () => {
    for (const ui of UI_LANGS) assert.doesNotMatch(t(ui.id, "tagShort"), /YOUR FUTURE/, ui.id);
  });

  it("adult art is recoloured to the 2026-12-13 palette while the original (kids) art keeps the CI v2 colours", () => {
    const OLD = ["#392477", "#D9F36B", "#CEC0FF", "#FF875B", "#691F37", "#212033", "#FAF8F2"];
    const NEW = ["#416B66", "#2A4343", "#F1D49A", "#C0C29D", "#D35E36", "#7A2E14"];
    const svgs = ["logo/mark-primary.svg", "mascots/lingostep-lineup.svg", ...["koto", "pip", "nami"].flatMap((w) => ["hello", "focus", "celebrate"].map((l) => `mascots/${w}-${l}.svg`))];
    for (const f of svgs) {
      const adult = readFileSync(new URL(`brand/adult/${f}`, pub), "utf8").toUpperCase();
      const original = readFileSync(new URL(`brand/${f}`, pub), "utf8").toUpperCase();
      for (const c of OLD) assert.ok(!adult.includes(c), `${f}: adult art still has ${c}`);
      for (const c of NEW) assert.ok(!original.includes(c), `${f}: original (kids) art must not take adult colour ${c}`);
      assert.ok(NEW.some((c) => adult.includes(c)), `${f}: no new palette colour found`);
    }
  });
});
