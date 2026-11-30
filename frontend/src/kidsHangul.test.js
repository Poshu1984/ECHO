import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { HANGUL_LOOKALIKES, HANGUL_ROWS, HANGUL_TIPS } from "./kidsHangul.js";
import { COURSES, COURSE_PICK_KEY, courseById, itemByChar, loadCoursePick, lookalikesIn, saveCoursePick } from "./kidsCourses.js";
import { buildQuiz, isUnlocked, learnedPool, optionsFor, reviewPicks } from "./kidsQuiz.js";
import { KIDS_KEY, clearAllKids, loadProgress, recordRound, sanitizeProgress, saveProgress, clearProgress } from "./kidsProgress.js";
import { audioPlan, fileFor, pickVoice } from "./kidsVoice.js";
import { startRound } from "./kidsQuiz.js";
import { t } from "./i18n.js";

const KO = COURSES["ko-hangul"];
const JA = COURSES["ja-hiragana"];

function seeded(seed = 11) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    map,
  };
}

// Unicode hangul composition: syllable = 0xAC00 + (initial * 21 + vowel) * 28.
const INITIALS = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const VOWELS = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ";
function compose(initial, vowel) {
  return String.fromCharCode(0xac00 + (INITIALS.indexOf(initial) * 21 + VOWELS.indexOf(vowel)) * 28);
}

// Revised Romanization of Korean (initial position, before a vowel).
const RR_INITIAL = { "ㄱ": "g", "ㄲ": "kk", "ㄴ": "n", "ㄷ": "d", "ㄸ": "tt", "ㄹ": "r", "ㅁ": "m", "ㅂ": "b", "ㅃ": "pp", "ㅅ": "s", "ㅆ": "ss", "ㅇ": "", "ㅈ": "j", "ㅉ": "jj", "ㅊ": "ch", "ㅋ": "k", "ㅌ": "t", "ㅍ": "p", "ㅎ": "h" };
const RR_VOWEL = { "ㅏ": "a", "ㅑ": "ya", "ㅓ": "eo", "ㅕ": "yeo", "ㅗ": "o", "ㅛ": "yo", "ㅜ": "u", "ㅠ": "yu", "ㅡ": "eu", "ㅣ": "i" };

describe("kids hangul curriculum", () => {
  const all = KO.all;

  it("teaches the 10 basic vowels first, then 14 basic consonants in 가나다 order and 5 tense ones", () => {
    assert.deepEqual(HANGUL_ROWS.map((r) => r.id), ["v1", "v2", "c1", "c2", "c3", "c4"]);
    const vowels = HANGUL_ROWS.slice(0, 2).flatMap((r) => r.kana.map((k) => k.jamo[1]));
    assert.deepEqual(vowels, [..."ㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ"], "vowels in 아야어여 chart order");
    for (const row of HANGUL_ROWS.slice(0, 2)) for (const k of row.kana) assert.equal(k.jamo[0], "ㅇ", `${k.k} uses the silent ㅇ`);
    const consonants = HANGUL_ROWS.slice(2).flatMap((r) => r.kana.map((k) => k.jamo[0]));
    assert.deepEqual(consonants, [..."ㄱㄴㄷㄹㅁㅂㅅㅈㅊㅋㅌㅍㅎㄲㄸㅃㅆㅉ"], "가나다 order; ㅇ already met in the vowel rows");
    for (const row of HANGUL_ROWS.slice(2)) for (const k of row.kana) assert.equal(k.jamo[1], "ㅏ", `${k.k} pairs the consonant with ㅏ`);
    assert.equal(all.length, 28);
    assert.equal(new Set(all.map((k) => k.k)).size, 28);
  });

  it("each block really is its letters, romanized with the official system", () => {
    for (const k of all) {
      assert.equal(compose(k.jamo[0], k.jamo[1]), k.k, `${k.k} = ${k.jamo.join("+")}`);
      assert.equal(k.r, RR_INITIAL[k.jamo[0]] + RR_VOWEL[k.jamo[1]], `${k.k} romanized`);
    }
  });

  it("uses concrete, picturable words for the trickiest syllables", () => {
    assert.equal(itemByChar(KO, "차").zh, "車子", "차 is 'car' to a child, not tea");
    assert.equal(itemByChar(KO, "싸").pic, "🍱");
  });

  it("plain-consonant tips do not tell Mandarin speakers to use unaspirated ㄍ/ㄉ/ㄅ", () => {
    for (const k of ["가", "다", "바", "자"]) assert.match(HANGUL_TIPS[k].zh, /帶一點點氣/, k);
    for (const k of ["까", "따", "빠", "짜"]) assert.match(HANGUL_TIPS[k].zh, /完全不送氣/, k);
    for (const k of ["차", "카", "타", "파"]) {
      assert.match(HANGUL_TIPS[k].zh, /只有一點點氣/, `${k} compares with a lightly aspirated plain sound`);
      assert.doesNotMatch(HANGUL_TIPS[k].en, /has none/, k);
    }
  });

  it("every picture word contains its syllable where the screen highlights it", () => {
    for (const k of all) {
      assert.equal([...k.word][k.at], k.k, `${k.word}[${k.at}]`);
      assert.ok(k.pic && k.zh && k.en, `${k.k} has a picture and glosses`);
    }
  });

  it("tips and look-alikes only name syllables in the course", () => {
    const set = new Set(all.map((k) => k.k));
    for (const key of Object.keys(HANGUL_TIPS)) assert.ok(set.has(key), `tip ${key}`);
    for (const [a, b] of HANGUL_LOOKALIKES) {
      assert.ok(set.has(a) && set.has(b) && a !== b, `${a}/${b}`);
    }
    // The plain / aspirated / tense triplets are all paired up.
    for (const [plain, strong] of [["가", "카"], ["가", "까"], ["다", "타"], ["다", "따"], ["바", "파"], ["바", "빠"], ["자", "차"], ["자", "짜"], ["사", "싸"]]) {
      assert.ok(lookalikesIn(KO, strong).includes(plain), `${strong} vs ${plain}`);
    }
  });
});

describe("kids courses", () => {
  it("keeps hiragana on its original storage key, Korean on its own", () => {
    assert.equal(JA.storageKey, KIDS_KEY);
    assert.equal(KIDS_KEY, "echo-kids-ja-hiragana-v1");
    assert.notEqual(KO.storageKey, JA.storageKey);
    assert.equal(courseById("nope").id, "ja-hiragana");
    assert.equal(itemByChar(KO, "짜").r, "jja");
  });

  it("remembers only a known course id", () => {
    const store = memoryStorage();
    assert.equal(loadCoursePick(store), "ja-hiragana");
    saveCoursePick("ko-hangul", store);
    assert.equal(loadCoursePick(store), "ko-hangul");
    saveCoursePick("<script>", store);
    assert.equal(store.map.get(COURSE_PICK_KEY), "ko-hangul");
    store.setItem(COURSE_PICK_KEY, "evil");
    assert.equal(loadCoursePick(store), "ja-hiragana");
    for (const bad of ["constructor", "__proto__", "toString", "hasOwnProperty"]) {
      store.setItem(COURSE_PICK_KEY, bad);
      assert.equal(loadCoursePick(store), "ja-hiragana", bad);
      assert.equal(courseById(bad).id, "ja-hiragana", bad);
    }
  });
});

describe("kids hangul quiz", () => {
  it("only asks about syllables already met, and always offers the answer", () => {
    const rng = seeded();
    for (const row of HANGUL_ROWS) {
      const pool = learnedPool(row.id, KO);
      for (const band of ["little", "big"]) {
        const quiz = buildQuiz(row.id, { rows: {}, kana: {} }, band, rng, KO);
        assert.ok(quiz.length >= row.kana.length);
        for (const q of quiz) {
          assert.ok(q.options.includes(q.target));
          assert.equal(new Set(q.options).size, q.options.length);
          assert.equal(q.options.length, band === "little" ? 2 : 3);
          for (const o of q.options) assert.ok(pool.includes(o), `${o} learned before ${row.id}`);
        }
      }
    }
  });

  it("tense syllables are tested against their plain partner (the real mistake)", () => {
    const pool = learnedPool("c4", KO);
    for (let seed = 1; seed < 20; seed += 1) {
      const opts = optionsFor("따", pool, 2, seeded(seed), KO);
      assert.ok(opts.includes("다") || opts.includes("타"), opts.join());
    }
  });

  it("reviews the weakest earlier syllables and unlocks rows in order", () => {
    const progress = { rows: { v1: { stars: 1 } }, kana: { "어": { hit: 0, miss: 4 }, "아": { hit: 5, miss: 0 } } };
    assert.deepEqual(reviewPicks("v2", progress, 1, seeded(), KO), ["어"]);
    assert.ok(isUnlocked("v1", {}, KO));
    assert.ok(isUnlocked("v2", progress, KO));
    assert.ok(!isUnlocked("c1", progress, KO));
    assert.ok(!isUnlocked("a", progress, KO), "hiragana rows are not Korean rows");
  });
});

describe("kids hangul progress (device only)", () => {
  it("stores Korean stars apart from hiragana and drops foreign entries", () => {
    const store = memoryStorage();
    store.setItem(KIDS_KEY, JSON.stringify({ band: "big", rows: { a: { stars: 3, plays: 1 } }, kana: { "あ": { hit: 1, miss: 0 } } }));
    const round = startRound([{ target: "아", options: ["아", "어"] }, { target: "어", options: ["어", "아"] }]);
    round.missed = ["어"];
    const next = recordRound({ band: "little", rows: {}, kana: {} }, "v1", round, 2, KO);
    assert.deepEqual(next.rows, { v1: { stars: 2, plays: 1 } });
    assert.deepEqual(next.kana, { "아": { hit: 1, miss: 0 }, "어": { hit: 0, miss: 1 } });
    saveProgress(next, store, KO);
    assert.deepEqual(loadProgress(store, KO).rows, { v1: { stars: 2, plays: 1 } });
    assert.equal(loadProgress(store).rows.a.stars, 3, "hiragana untouched");
    assert.deepEqual(sanitizeProgress({ rows: { a: { stars: 3 } }, kana: { "あ": { hit: 1 } } }, KO).rows, {});
    clearProgress(store, KO);
    assert.equal(store.getItem(KO.storageKey), null);
    assert.ok(store.getItem(KIDS_KEY), "clearing Korean keeps hiragana");
    saveProgress(next, store, KO);
    saveCoursePick("ko-hangul", store);
    clearAllKids(store);
    assert.equal(store.map.size, 0, "clear all leaves nothing behind");
  });
});

describe("kids hangul audio (no server TTS)", () => {
  it("plans one Korean file per syllable and per word, recorded once when they are the same", () => {
    const plan = audioPlan(KO);
    assert.equal(plan.length, 54, "이 and 차 are a syllable and a word at once");
    assert.equal(new Set(plan.map((x) => x.file)).size, 54);
    for (const row of plan) assert.match(row.file, /^[a-z-]+\.mp3$/);
    assert.equal(fileFor("아", { files: { "아": "a.mp3" } }, KO), "/kids/audio/ko/a.mp3");
    assert.equal(fileFor("아", { files: { "아": "../x.mp3" } }, KO), "");
  });

  it("uses a Korean device voice for Korean", () => {
    const voices = [{ name: "Kyoko", lang: "ja-JP" }, { name: "Yuna", lang: "ko-KR" }, { name: "Other", lang: "ko_KR" }];
    assert.equal(pickVoice(voices, KO).name, "Yuna");
    assert.equal(pickVoice(voices, JA).name, "Kyoko");
    assert.equal(pickVoice([{ name: "Kyoko", lang: "ja-JP" }], KO), null);
  });
});

describe("kids hangul UI text", () => {
  it("has Chinese and English labels for the Korean course", () => {
    for (const key of Object.values(KO.text).concat(Object.values(JA.text), ["kidsCoursePick", "kidsJamo", "kidsSilent", "kidsClearAll", "kidsClearAllConfirm", "kidsBandPerCourse", "kidsCrash", "kidsCrashExit"])) {
      assert.notEqual(t("zh", key), key, `zh ${key}`);
      assert.notEqual(t("en", key), key, `en ${key}`);
      assert.notEqual(t("en", key), t("zh", key), `en ${key} translated`);
    }
  });
});
