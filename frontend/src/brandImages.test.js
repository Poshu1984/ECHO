import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { LINEUP_WIDTHS, MASCOT_WIDTHS, lineupImg, mascotImg } from "./brandImages.js";

const pub = (p) => new URL(`../public${p}`, import.meta.url);
const files = (img) => img.srcSet.split(", ").map((s) => s.split(" ")[0]);

// WebP files start with "RIFF....WEBP"; width is in the VP8/VP8L/VP8X header.
function webpWidth(path) {
  const b = readFileSync(pub(path));
  assert.equal(b.toString("ascii", 0, 4), "RIFF");
  assert.equal(b.toString("ascii", 8, 12), "WEBP");
  const kind = b.toString("ascii", 12, 16);
  if (kind === "VP8X") return 1 + b.readUIntLE(24, 3);
  if (kind === "VP8L") return 1 + (b.readUInt32LE(21) & 0x3fff);
  return b.readUInt16LE(26) & 0x3fff; // "VP8 "
}

describe("responsive brand images", () => {
  it("every mascot look has all sizes on disk, each the width it claims", () => {
    for (const who of ["koto", "pip", "nami"]) {
      for (const look of ["hello", "focus", "celebrate"]) {
        const img = mascotImg(who, look);
        assert.ok(existsSync(pub(img.src)), img.src);
        files(img).forEach((f, i) => {
          assert.ok(existsSync(pub(f)), f);
          assert.equal(webpWidth(f), MASCOT_WIDTHS[i], f);
        });
      }
    }
  });

  it("the login line-up has all sizes, and the small ones are much lighter than the original", () => {
    const img = lineupImg();
    const original = statSync(pub(img.src)).size;
    files(img).forEach((f, i) => {
      assert.equal(webpWidth(f), LINEUP_WIDTHS[i], f);
    });
    assert.ok(statSync(pub(files(img)[1])).size < original / 2);
  });

  it("falls back to safe names and keeps the original aspect ratio", () => {
    assert.equal(mascotImg("../../etc", "x").src, "/brand/adult/mascots/koto-hello.png");
    assert.equal(mascotImg("pip", "focus").src, "/brand/adult/mascots/pip-focus.png");
    assert.deepEqual([mascotImg("nami").width, mascotImg("nami").height], [720, 810]);
    assert.deepEqual([lineupImg().width, lineupImg().height], [1920, 810]);
    assert.match(mascotImg("pip").srcSet, /pip-hello-160\.webp 160w, .*pip-hello-480\.webp 480w$/);
  });
});
