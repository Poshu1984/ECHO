import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ABC_LOOKALIKES, ABC_ROWS, ABC_TIPS } from "./kidsEnglish.js";
import { COURSES, COURSE_IDS, DEFAULT_COURSE, courseById, faceOf, itemByChar, loadCoursePick, lookalikesIn, saveCoursePick, showsAnswerHint } from "./kidsCourses.js";
import { buildQuiz, isUnlocked, learnedPool, optionsFor, startRound } from "./kidsQuiz.js";
import { KIDS_KEY, clearAllKids, clearProgress, loadProgress, recordRound, sanitizeProgress, saveProgress } from "./kidsProgress.js";
import { audioPlan, fileFor, pickVoice } from "./kidsVoice.js";
import { t } from "./i18n.js";

const EN = COURSES["en-letters"];
const JA = COURSES["ja-hiragana"];
const KO = COURSES["ko-hangul"];

function seeded(seed = 7) {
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

describe("kids English letters curriculum", () => {
  const all = EN.all;

  it("covers the 26 letters once, in alphabet order, five per lesson (U–Z six)", () => {
    assert.deepEqual(all.map((k) => k.k).join(""), "ABCDEFGHIJKLMNOPQRSTUVWXYZ");
    assert.deepEqual(ABC_ROWS.map((r) => r.kana.length), [5, 5, 5, 5, 6]);
    for (const row of ABC_ROWS) assert.equal(row.label, row.kana.map((k) => k.k).join(""), `${row.id} label lists its letters`);
    assert.deepEqual(ABC_ROWS.map((r) => r.id), ["a", "f", "k", "p", "u"]);
  });

  it("pairs every capital with its own lowercase letter", () => {
    for (const k of all) assert.equal(k.r, k.k.toLowerCase(), k.k);
  });

  it("every picture word contains the letter where the screen highlights it", () => {
    for (const k of all) {
      assert.equal(k.word, k.word.toLowerCase(), `${k.word} is written in lowercase`);
      assert.equal([...k.word][k.at], k.r, `${k.word}[${k.at}]`);
      assert.ok(k.pic && k.zh && k.en, `${k.k} has a picture and glosses`);
    }
    assert.equal(itemByChar(EN, "X").word, "fox", "x is taught at the end of a word");
    assert.equal(itemByChar(EN, "X").at, 2);
  });

  it("phonics words start with the letter's common first sound (hard c and g, qu, short vowels)", () => {
    assert.equal(itemByChar(EN, "C").word, "cat");
    assert.equal(itemByChar(EN, "G").word, "goat", "hard g, not giraffe, no consonant cluster");
    assert.equal(itemByChar(EN, "Q").word.slice(0, 2), "qu");
    // Every vowel shows its short sound, not its letter name (no "ice cream").
    for (const [letter, word] of [["A", "apple"], ["E", "elephant"], ["I", "insect"], ["O", "octopus"], ["U", "umbrella"]]) {
      assert.equal(itemByChar(EN, letter).word, word, `${letter}: short vowel`);
      assert.match(ABC_TIPS[letter].zh, /短音/, `${letter} tip names the short sound`);
    }
  });

  it("has a parent tip for every letter, giving the letter name in IPA", () => {
    assert.deepEqual(Object.keys(ABC_TIPS).sort().join(""), "ABCDEFGHIJKLMNOPQRSTUVWXYZ");
    for (const [k, tip] of Object.entries(ABC_TIPS)) {
      assert.match(tip.zh, /字母名/, `${k} zh names the letter`);
      assert.match(tip.zh, /\/[^/]+\//, `${k} zh has IPA`);
      assert.match(tip.en, /^Name:/, `${k} en names the letter`);
    }
    assert.match(ABC_TIPS.Z.zh, /zee/);
    assert.match(ABC_TIPS.Z.zh, /zed/);
    assert.match(ABC_TIPS.C.zh, /不要念成「ㄒㄧ」/);
    assert.match(ABC_TIPS.G.zh, /J/);
    assert.match(ABC_TIPS.J.zh, /G/);
    assert.match(ABC_TIPS.L.zh, /ㄋ／ㄌ/);
    // Word-initial b/d/g are (nearly) unaspirated: compare with p/t, don't demand voicing.
    for (const k of ["B", "D", "G"]) assert.match(ABC_TIPS[k].zh, /不送氣/, k);
  });

  it("look-alikes only name letters in the course and cover the classic mix-ups", () => {
    const set = new Set(all.map((k) => k.k));
    for (const [a, b] of ABC_LOOKALIKES) assert.ok(set.has(a) && set.has(b) && a !== b, `${a}/${b}`);
    const keys = ABC_LOOKALIKES.map((p) => p.slice().sort().join(""));
    assert.equal(new Set(keys).size, keys.length, "no duplicate pairs");
    // L/N: the classic mix-up for Taiwanese Mandarin speakers (ㄋ/ㄌ).
    for (const [a, b] of [["G", "J"], ["B", "D"], ["P", "Q"], ["M", "N"], ["B", "V"], ["E", "I"], ["L", "N"], ["S", "X"], ["B", "Q"], ["M", "W"]]) {
      assert.ok(lookalikesIn(EN, a).includes(b), `${a} vs ${b}`);
    }
  });
});

describe("kids English quiz", () => {
  it("only asks about letters already met, and always offers the answer", () => {
    const rng = seeded();
    for (const row of ABC_ROWS) {
      const pool = learnedPool(row.id, EN);
      for (const band of ["little", "big"]) {
        const quiz = buildQuiz(row.id, { rows: {}, kana: {} }, band, rng, EN);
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

  it("G is tested against J once J has been met", () => {
    const pool = learnedPool("f", EN);
    for (let seed = 1; seed < 20; seed += 1) {
      assert.ok(optionsFor("G", pool, 2, seeded(seed), EN).includes("J"), `seed ${seed}`);
    }
  });

  it("3–6 see capital letters; 7–12 pick the lowercase letter they hear", () => {
    assert.equal(faceOf(EN, "B", "little"), "B");
    assert.equal(faceOf(EN, "B", "big"), "b");
    assert.equal(faceOf(EN, "Q", "big"), "q");
    // Other courses are unchanged.
    assert.equal(faceOf(JA, "あ", "big"), "あ");
    assert.equal(faceOf(KO, "가", "big"), "가");
    // Unknown characters fall back to themselves.
    assert.equal(faceOf(EN, "?", "big"), "?");
  });

  it("skips the 'C = c' hint when both forms look the same", () => {
    assert.equal(showsAnswerHint(EN, itemByChar(EN, "B")), true);
    assert.equal(showsAnswerHint(EN, itemByChar(EN, "C")), false);
    assert.equal(showsAnswerHint(JA, itemByChar(JA, "か")), true);
  });

  it("lowercase faces of every quiz stay distinct", () => {
    const rng = seeded(3);
    for (const row of ABC_ROWS) {
      for (const q of buildQuiz(row.id, {}, "big", rng, EN)) {
        const faces = q.options.map((o) => faceOf(EN, o, "big"));
        assert.equal(new Set(faces).size, faces.length);
      }
    }
  });

  it("unlocks lessons in order and never mixes in other courses' rows", () => {
    const progress = { rows: { a: { stars: 1 } }, kana: {} };
    assert.ok(isUnlocked("a", {}, EN));
    assert.ok(isUnlocked("f", progress, EN));
    assert.ok(!isUnlocked("k", progress, EN));
    assert.ok(!isUnlocked("v1", progress, EN), "hangul rows are not English rows");
  });
});

describe("kids English progress (device only)", () => {
  it("is a course of its own with its own key, same data shape", () => {
    assert.ok(COURSE_IDS.includes("en-letters"));
    assert.equal(EN.storageKey, "echo-kids-en-letters-v1");
    assert.equal(new Set(COURSE_IDS.map((id) => COURSES[id].storageKey)).size, COURSE_IDS.length);
    assert.equal(JA.storageKey, KIDS_KEY, "hiragana key unchanged");
    assert.equal(courseById("en-letters").id, "en-letters");
    assert.equal(COURSE_IDS[0], "en-letters", "English is the first course button");
    assert.equal(DEFAULT_COURSE, "ja-hiragana", "families without a saved pick stay where they were");
  });

  it("keeps English stars apart; hiragana 'a' row is not English 'a' row", () => {
    const store = memoryStorage();
    store.setItem(KIDS_KEY, JSON.stringify({ band: "big", rows: { a: { stars: 3, plays: 1 } }, kana: { "あ": { hit: 1, miss: 0 } } }));
    const round = startRound([{ target: "B", options: ["B", "D"] }, { target: "D", options: ["D", "B"] }]);
    round.missed = ["D"];
    const next = recordRound({ band: "little", rows: {}, kana: {} }, "a", round, 2, EN);
    assert.deepEqual(next.kana, { B: { hit: 1, miss: 0 }, D: { hit: 0, miss: 1 } });
    saveProgress(next, store, EN);
    assert.deepEqual(loadProgress(store, EN).rows, { a: { stars: 2, plays: 1 } });
    assert.equal(loadProgress(store).rows.a.stars, 3, "hiragana untouched");
    assert.deepEqual(sanitizeProgress({ kana: { "あ": { hit: 1 }, b: { hit: 2 } } }, EN).kana, {}, "only capital letter keys");
    clearProgress(store, EN);
    assert.equal(store.getItem(EN.storageKey), null);
    assert.ok(store.getItem(KIDS_KEY), "clearing English keeps hiragana");
    saveProgress(next, store, EN);
    saveCoursePick("en-letters", store);
    assert.equal(loadCoursePick(store), "en-letters");
    clearAllKids(store);
    assert.equal(store.map.size, 0, "clear all also removes English");
  });
});

describe("kids English audio (no server TTS)", () => {
  it("plans one file per letter and per word with plain names", () => {
    const plan = audioPlan(EN);
    assert.equal(plan.length, 52);
    assert.equal(new Set(plan.map((x) => x.file)).size, 52);
    for (const row of plan) assert.match(row.file, /^[a-z-]+\.mp3$/);
    // Letters are recorded "spelled" (SSML say-as characters), so A is "ay", not "uh".
    assert.ok(plan.some((x) => x.text === "A" && x.file === "a.mp3" && x.spell === true));
    assert.ok(plan.some((x) => x.text === "apple" && x.file === "w-a.mp3" && !x.spell));
    assert.ok(audioPlan(JA).every((x) => !x.spell), "other courses unchanged");
    assert.equal(fileFor("A", { files: { A: "a.mp3" } }, EN), "/kids/audio/en/a.mp3");
    assert.equal(fileFor("A", { files: { A: "../a.mp3" } }, EN), "");
  });

  it("uses an English device voice (American first)", () => {
    const voices = [{ name: "Kyoko", lang: "ja-JP" }, { name: "Daniel", lang: "en-GB" }, { name: "Samantha", lang: "en-US" }];
    assert.equal(pickVoice(voices, EN).name, "Samantha");
    assert.equal(pickVoice([{ name: "Daniel", lang: "en-GB" }], EN).name, "Daniel", "any English voice beats none");
    assert.equal(pickVoice([{ name: "Kyoko", lang: "ja-JP" }], EN), null);
    // Android names voices by locale, not by person: American must still win.
    const android = [{ name: "English (United Kingdom)", lang: "en-GB" }, { name: "English (India)", lang: "en_IN" }, { name: "English (United States)", lang: "en_US" }];
    assert.equal(pickVoice(android, EN).name, "English (United States)");
    assert.equal(pickVoice([{ name: "Aria", lang: "en-GB" }, { name: "Plain", lang: "en-US" }], EN).name, "Plain", "American beats a liked name in another locale");
  });
});

describe("kids English UI text", () => {
  it("has Chinese and English labels for the English course", () => {
    for (const key of Object.values(EN.text)) {
      assert.notEqual(t("zh", key), key, `zh ${key}`);
      assert.notEqual(t("en", key), key, `en ${key}`);
      assert.notEqual(t("en", key), t("zh", key), `en ${key} translated`);
    }
  });

  it("exit button says where it goes, and the IPA note exists", () => {
    assert.equal(t("zh", "kidsExitHold"), "回一般版");
    assert.match(t("zh", "kidsExitHoldSub"), /家長/);
    assert.match(t("zh", "kidsTipIpa"), /IPA/);
    assert.doesNotMatch(t("en", "kidsLockedEn"), /before to/);
  });

  it("the privacy note still lists only what is stored", () => {
    assert.match(t("zh", "kidsPrivacy"), /只存在這台裝置/);
  });
});
