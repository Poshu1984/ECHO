import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { answer, currentOf, shownOf, startRound } from "./kidsQuiz.js";

// ---- the question on screen while "太棒了" is showing ----
describe("shownOf: which question is on screen", () => {
  const qs = [
    { target: "a", options: ["a", "b", "c"] },
    { target: "d", options: ["d", "e", "f"] },
    { target: "g", options: ["g", "h", "i"] },
  ];

  it("during the 'great' moment it is still the question just answered, never the next one", () => {
    const round = startRound(qs);
    const { state } = answer(round, "a");
    assert.equal(currentOf(state).target, "d", "the round itself has moved on");
    assert.equal(shownOf(state, "ok").target, "a", "but the screen must not reveal the next question");
    assert.equal(shownOf(state, "ok").target !== currentOf(state).target, true);
  });

  it("once the moment is over the next question is shown", () => {
    const { state } = answer(startRound(qs), "a");
    assert.equal(shownOf(state, "").target, "d");
    assert.equal(shownOf(state, "again").target, "d");
  });

  it("after the last question it keeps showing that question", () => {
    let state = startRound(qs.slice(0, 1));
    ({ state } = answer(state, "a"));
    assert.equal(state.done, true);
    assert.equal(shownOf(state, "ok").target, "a");
    assert.equal(shownOf(state, "").target, "a");
  });

  it("a wrong pick does not change which question is shown", () => {
    const round = startRound(qs);
    const { state } = answer(round, "b");
    assert.equal(shownOf(state, "again").target, "a");
  });
});
