import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { COURSES } from "./kidsCourses.js";
import { clearAllKids, clearProgress, emptyProgress, loadProgress, recordTrace, sanitizeProgress, saveProgress, tracedCount } from "./kidsProgress.js";
import { t } from "./i18n.js";

const ja = COURSES["ja-hiragana"];
const ko = COURSES["ko-hangul"];

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    map,
  };
}

describe("kids stickers (letters the child has traced)", () => {
  it("records a traced letter once as a sticker (no counts kept)", () => {
    let p = emptyProgress();
    assert.equal(tracedCount(p), 0);
    p = recordTrace(p, "あ", ja);
    p = recordTrace(p, "あ", ja);
    p = recordTrace(p, "い", ja);
    assert.deepEqual(p.traced, { あ: 1, い: 1 });
    assert.equal(tracedCount(p), 2);
  });

  it("keeps stars and other records untouched", () => {
    const before = sanitizeProgress({ band: "big", rows: { a: { stars: 3, plays: 2 } }, kana: { あ: { hit: 1, miss: 0 } } }, ja);
    const after = recordTrace(before, "う", ja);
    assert.deepEqual(after.rows, before.rows);
    assert.deepEqual(after.kana, before.kana);
    assert.equal(after.band, "big");
  });

  it("only accepts letters of the course and sane numbers (tampered storage)", () => {
    const p = sanitizeProgress({ traced: { あ: 3, x: 1, "<img>": 1, う: -2, え: "9", お: 1e12, か: "x" } }, ja);
    assert.deepEqual(p.traced, { あ: 1, え: 1, お: 1 });
    // A real JSON "__proto__" key is an own property: it must be dropped and
    // must not pollute objects.
    const evil = sanitizeProgress(JSON.parse('{"traced":{"__proto__":{"い":1},"constructor":5,"う":1}}'), ja);
    assert.deepEqual(Object.keys(evil.traced), ["う"]);
    assert.equal({}.い, undefined);
    assert.equal(recordTrace(emptyProgress(), "가", ja).traced["가"], undefined);
    assert.deepEqual(sanitizeProgress({ traced: "oops" }, ja).traced, {});
    assert.deepEqual(sanitizeProgress({ traced: [1, 2] }, ja).traced, {});
  });

  it("old saved progress without stickers still loads", () => {
    const s = memoryStorage();
    s.setItem(ja.storageKey, JSON.stringify({ v: 1, band: "little", rows: { a: { stars: 2, plays: 1 } }, kana: {} }));
    const p = loadProgress(s, ja);
    assert.deepEqual(p.traced, {});
    assert.equal(p.rows.a.stars, 2);
  });

  it("is saved on the device with the course and removed by both clear buttons", () => {
    const s = memoryStorage();
    saveProgress(recordTrace(emptyProgress(), "あ", ja), s, ja);
    assert.equal(tracedCount(loadProgress(s, ja)), 1);
    assert.match(s.getItem(ja.storageKey), /"traced":\{"あ":1\}/);
    clearProgress(s, ja);
    assert.equal(tracedCount(loadProgress(s, ja)), 0);
    saveProgress(recordTrace(emptyProgress(), "あ", ja), s, ja);
    saveProgress(recordTrace(emptyProgress(), "가", ko), s, ko);
    clearAllKids(s);
    assert.equal(s.map.size, 0);
  });

  it("is listed in the privacy note for parents (both languages)", () => {
    assert.match(t("zh", "kidsPrivacy"), /描過/);
    assert.match(t("en", "kidsPrivacy"), /traced/);
  });
});
