// Kids mode · the letter courses (one per learning language).
//
// A course is pure data: rows of letters with picture words, pronunciation
// tips, look-alike pairs, where its progress is stored on the device and
// which device voice speaks it. Screens, quiz engine and progress code are
// shared, so each new language is a content file plus one entry here.
// Entry order is the order of the course buttons.
import { KANA_ROWS, KANA_TIPS, LOOKALIKES } from "./kidsHiragana.js";
import { HIRAGANA_STROKES } from "./kidsStrokes.js";
import { HANGUL_LOOKALIKES, HANGUL_ROWS, HANGUL_TIPS, hangulFileId } from "./kidsHangul.js";
import { ABC_LOOKALIKES, ABC_ROWS, ABC_TIPS, abcFileId } from "./kidsEnglish.js";

function withRows(course) {
  const all = course.rows.flatMap((row) => row.kana.map((item) => ({ ...item, row: row.id })));
  return { ...course, all };
}

export const COURSES = {
  "en-letters": withRows({
    id: "en-letters",
    lang: "en",
    speechLang: "en-US",
    rows: ABC_ROWS,
    tips: ABC_TIPS,
    lookalikes: ABC_LOOKALIKES,
    storageKey: "echo-kids-en-letters-v1",
    // Pip is the brand's English partner.
    mascot: "pip",
    hello: "ABC",
    badge: "A",
    audioBase: "/kids/audio/en/",
    fileId: abcFileId,
    // 7–12 year olds pick the lowercase letter (what they need for reading).
    bigFace: "lower",
    // The learning card shows both forms ("A a"); letters are recorded by name.
    pairCase: true,
    spellLetters: true,
    // Capital and lowercase look the same, so "C = c" would add nothing.
    sameShape: "COSUVWXZ",
    voicePrefer: /Samantha|Alex|Allison|Ava|Google US English|Aria|Jenny|Guy|Zira/i,
    text: { title: "kidsTitleEn", noVoice: "kidsNoVoiceEn", noVoiceQuiz: "kidsNoVoiceQuizEn", clearConfirm: "kidsClearConfirmEn", roman: "kidsLowerEn", name: "kidsCourseEn", done: "kidsRoundDoneEn", locked: "kidsLockedEn", clear: "kidsClearEn" },
  }),
  "ja-hiragana": withRows({
    id: "ja-hiragana",
    lang: "ja",
    speechLang: "ja-JP",
    rows: KANA_ROWS,
    tips: KANA_TIPS,
    lookalikes: LOOKALIKES,
    // Finger-tracing stroke order (courses without it simply hide tracing).
    strokes: HIRAGANA_STROKES,
    // Unchanged from the first release, so existing stars are kept.
    storageKey: "echo-kids-ja-hiragana-v1",
    mascot: "nami",
    hello: "あいうえお",
    badge: "あ",
    audioBase: "/kids/audio/ja/",
    // を is "wo" so its file does not collide with お ("o").
    fileId: (item) => (item.k === "を" ? "wo" : item.r),
    voicePrefer: /Kyoko|O-ren|Otoya|Google 日本語|Nanami|Haruka|Ayumi/i,
    text: { title: "kidsTitle", noVoice: "kidsNoVoice", noVoiceQuiz: "kidsNoVoiceQuiz", clearConfirm: "kidsClearConfirm", roman: "kidsRomaji", name: "kidsCourseJa", done: "kidsRoundDone", locked: "kidsLocked", clear: "kidsClearJa" },
  }),
  "ko-hangul": withRows({
    id: "ko-hangul",
    lang: "ko",
    speechLang: "ko-KR",
    rows: HANGUL_ROWS,
    tips: HANGUL_TIPS,
    lookalikes: HANGUL_LOOKALIKES,
    storageKey: "echo-kids-ko-hangul-v1",
    // No Korean partner character yet (see DECISIONS); the brand's main
    // character Koto stands in (Pip is the English partner).
    mascot: "koto",
    hello: "가나다",
    badge: "한",
    audioBase: "/kids/audio/ko/",
    fileId: hangulFileId,
    voicePrefer: /Yuna|Sora|Google 한국의|SunHi|InJoon|Heami/i,
    text: { title: "kidsTitleKo", noVoice: "kidsNoVoiceKo", noVoiceQuiz: "kidsNoVoiceQuizKo", clearConfirm: "kidsClearConfirmKo", roman: "kidsRomanKo", name: "kidsCourseKo", done: "kidsRoundDoneKo", locked: "kidsLockedKo", clear: "kidsClearKo" },
  }),
};

export const COURSE_IDS = Object.keys(COURSES);
export const DEFAULT_COURSE = "ja-hiragana";
export const COURSE_PICK_KEY = "echo-kids-course";

// English is listed first (most families start there); the default course
// for anyone without a saved pick stays hiragana so nobody's place moves.
// Own keys only: "constructor" or "__proto__" from a tampered entry must not
// count as a course.
export function isCourseId(id) {
  return typeof id === "string" && Object.prototype.hasOwnProperty.call(COURSES, id);
}

export function courseById(id) {
  return isCourseId(id) ? COURSES[id] : COURSES[DEFAULT_COURSE];
}

export function itemByChar(course, ch) {
  return course.all.find((x) => x.k === ch) || null;
}

// What a quiz choice shows. Usually the letter itself; the English course
// shows 7–12 year olds the lowercase form of the capital they heard.
export function faceOf(course, ch, bandId) {
  if (course?.bigFace !== "lower" || bandId !== "big") return ch;
  return itemByChar(course, ch)?.r || ch;
}

// After a right answer 7–12 year olds see "か = ka" / "B = b"; skipped when
// both forms look alike.
export function showsAnswerHint(course, item) {
  return !(course?.sameShape && course.sameShape.includes(item?.k));
}

export function rowOf(course, id) {
  return course.rows.find((row) => row.id === id) || null;
}

export function lookalikesIn(course, ch) {
  return course.lookalikes.filter((pair) => pair.includes(ch)).map((pair) => (pair[0] === ch ? pair[1] : pair[0]));
}

// Which course the child was last on (device only; just the course id).
export function loadCoursePick(storage = globalThis.localStorage) {
  try {
    const id = storage?.getItem(COURSE_PICK_KEY);
    return isCourseId(id) ? id : DEFAULT_COURSE;
  } catch {
    return DEFAULT_COURSE;
  }
}

export function saveCoursePick(id, storage = globalThis.localStorage) {
  try { if (isCourseId(id)) storage?.setItem(COURSE_PICK_KEY, id); } catch { /* ignore */ }
}
