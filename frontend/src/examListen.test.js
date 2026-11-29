import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { answerSentence } from "./quiz.js";
import { t } from "./i18n.js";

describe("exam review: hear the answer in the original sentence", () => {
  it("fills a Japanese full-width blank with the right option", () => {
    const item = {
      q: "来週の出張の件ですが、部長が午後から（　　）予定になっております。",
      options: ["出発される", "出発させる", "出発もらう", "出発いただく"], a: 0,
    };
    assert.deepEqual(answerSentence(item), {
      text: "来週の出張の件ですが、部長が午後から出発される予定になっております。", filled: true,
    });
  });

  it("fills English underscores and half-width brackets", () => {
    assert.equal(answerSentence({ q: "The report must be filed _____ Friday.", options: ["until", "by"], a: 1 }).text,
      "The report must be filed by Friday.");
    assert.equal(answerSentence({ q: "She ( ) to work.", options: ["go", "goes"], a: 1 }).text, "She goes to work.");
    assert.equal(answerSentence({ q: "저는 학생＿＿.", options: ["입니다", "이다"], a: 0 }).text, "저는 학생입니다.");
    assert.equal(answerSentence({ q: "Elle ［ ］ partie.", options: ["est", "a"], a: 0 }).text, "Elle est partie.");
  });

  it("only fills the first blank and leaves a stem without a blank to the answer alone", () => {
    assert.deepEqual(answerSentence({ q: "「承知」の意味は？", options: ["わかった", "知らない"], a: 0 }), { text: "わかった", filled: false });
    assert.equal(answerSentence({ q: "A ___ and ___ B", options: ["x"], a: 0 }).text, "A x and ___ B");
  });

  it("returns nothing when there is no usable answer", () => {
    assert.deepEqual(answerSentence(null), { text: "", filled: false });
    assert.deepEqual(answerSentence({ q: "x ___", options: [], a: 0 }), { text: "", filled: false });
  });

  it("has labels in Chinese and English", () => {
    for (const key of ["answerSentence", "listenAnswer"]) {
      assert.notEqual(t("zh", key), key);
      assert.notEqual(t("en", key), key);
    }
  });
});
