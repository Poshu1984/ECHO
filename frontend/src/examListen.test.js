import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { answerSentence } from "./quiz.js";
import { t } from "./i18n.js";

describe("exam review: hear the answer in the original sentence", () => {
  it("fills a Japanese full-width blank with the right option", () => {
    assert.equal(answerSentence({ q: "A ___ B", options: ["x"], a: 0 }).answer, "x");
    const item = {
      q: "来週の出張の件ですが、部長が午後から（　　）予定になっております。",
      options: ["出発される", "出発させる", "出発もらう", "出発いただく"], a: 0,
    };
    assert.deepEqual(answerSentence(item), {
      text: "来週の出張の件ですが、部長が午後から出発される予定になっております。", filled: true, answer: "出発される",
    });
  });

  it("fills English underscores and half-width brackets", () => {
    assert.equal(answerSentence({ q: "The report must be filed _____ Friday.", options: ["until", "by"], a: 1 }).text,
      "The report must be filed by Friday.");
    assert.equal(answerSentence({ q: "She ( ) to work.", options: ["go", "goes"], a: 1 }).text, "She goes to work.");
    assert.equal(answerSentence({ q: "저는 학생＿＿.", options: ["입니다", "이다"], a: 0 }).text, "저는 학생입니다.");
    assert.equal(answerSentence({ q: "Elle ［ ］ partie.", options: ["est", "a"], a: 0 }).text, "Elle est partie.");
  });

  it("gives the answer alone for a stem with no blank or with several blanks", () => {
    assert.deepEqual(answerSentence({ q: "「承知」の意味は？", options: ["わかった", "知らない"], a: 0 }), { text: "わかった", filled: false });
    assert.deepEqual(answerSentence({ q: "A ___ and ___ B", options: ["x"], a: 0 }), { text: "x", filled: false });
  });

  it("keeps $ in model text literally and drops a word hint after the blank", () => {
    assert.equal(answerSentence({ q: "It costs ___ now.", options: ["$&5", "$'x"], a: 0 }).text, "It costs $&5 now.");
    assert.equal(answerSentence({ q: "Q ___ end", options: ["$'x"], a: 0 }).text, "Q $'x end");
    assert.equal(answerSentence({ q: "He ____ (go) home.", options: ["went"], a: 0 }).text, "He went home.");
  });

  it("does not treat empty code brackets or normal parentheses as a blank", () => {
    assert.equal(answerSentence({ q: "f() returns ( ).", options: ["1"], a: 0 }).text, "f() returns 1.");
    assert.deepEqual(answerSentence({ q: "(注意) 意味は？", options: ["ok"], a: 0 }), { text: "ok", filled: false });
  });

  it("built-in exam bank sentences read correctly once filled", async () => {
    const { EXAMS } = await import("./content.js");
    const fill = (lang, pick) => EXAMS[lang].items.map((x) => answerSentence(x).text).find((x) => x.includes(pick));
    assert.equal(fill("en", "used to getting"), "He is used to getting up early.");
    assert.equal(fill("es", "viviendo"), "Llevo dos años viviendo aquí.");
    assert.equal(fill("fr", "étudiant"), "Je suis étudiant.");
    for (const lang of Object.keys(EXAMS)) {
      for (const x of EXAMS[lang].items) assert.ok(answerSentence(x).text, `${lang}: ${x.q}`);
    }
  });

  it("returns nothing when there is no usable answer", () => {
    assert.deepEqual(answerSentence(null), { text: "", filled: false });
    assert.deepEqual(answerSentence({ q: "x ___", options: [], a: 0 }), { text: "", filled: false });
  });

  it("has labels in all six interface languages", () => {
    for (const key of ["answerSentence", "listenAnswer", "answerOnly", "listenAnswerOnly", "answerPick"]) {
      for (const ui of ["zh", "en", "ja", "ko", "fr", "es"]) assert.notEqual(t(ui, key), key, `${ui}.${key}`);
      for (const ui of ["ja", "ko", "fr", "es"]) assert.notEqual(t(ui, key), t("en", key), `${ui}.${key} is translated`);
    }
  });
});

describe("sign-up limit message", () => {
  it("is translated in all six interface languages", () => {
    for (const ui of ["zh", "en", "ja", "ko", "fr", "es"]) assert.notEqual(t(ui, "authTooMany"), "authTooMany", ui);
    for (const ui of ["ja", "ko", "fr", "es"]) assert.notEqual(t(ui, "authTooMany"), t("en", "authTooMany"), ui);
  });
});
