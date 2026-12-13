import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { createRecognizer, joinText } from "./speech.js";

class FakeRecognition {
  static instances = [];
  constructor() { FakeRecognition.instances.push(this); this.started = 0; this.stopped = 0; }
  start() { this.started += 1; }
  stop() { this.stopped += 1; }
  abort() { this.stopped += 1; }
}

const result = (text, isFinal) => Object.assign([{ transcript: text }], { isFinal });
const say = (rec, ...items) => rec.onresult({ results: items });
const last = () => FakeRecognition.instances[FakeRecognition.instances.length - 1];
const tick = (ms = 160) => new Promise((resolve) => setTimeout(resolve, ms));

describe("press-and-hold recognizer", () => {
  beforeEach(() => {
    FakeRecognition.instances = [];
    globalThis.window = { SpeechRecognition: FakeRecognition };
  });
  afterEach(() => { delete globalThis.window; });

  it("returns null when the browser has no speech recognition", () => {
    delete globalThis.window.SpeechRecognition;
    assert.equal(createRecognizer("en-US"), null);
  });

  it("does not duplicate words when the engine replays earlier results", () => {
    const seen = [];
    const rec = createRecognizer("en-US", { continuous: true, onText: (t) => seen.push(t) });
    rec.start();
    say(last(), result("hello", true));
    say(last(), result("hello", true), result("how are you", false));
    say(last(), result("hello", true), result("how are you", true));
    say(last(), result("hello", true), result("how are you", true));
    assert.equal(seen.at(-1), "hello how are you");
    assert.equal(rec.text(), "hello how are you");
  });

  it("stop() returns words that never became final before release", async () => {
    const rec = createRecognizer("en-US", { continuous: true });
    rec.start();
    say(last(), result("I would like a coffee", false));
    const pending = rec.stop(500);
    last().onend();
    assert.equal(await pending, "I would like a coffee");
  });

  it("stop() waits for the engine's late final result", async () => {
    const rec = createRecognizer("en-US", { continuous: true });
    rec.start();
    say(last(), result("I would like", false));
    const pending = rec.stop(1000);
    say(last(), result("I would like a coffee please", true));
    last().onend();
    assert.equal(await pending, "I would like a coffee please");
  });

  it("stop() gives up waiting after the timeout instead of hanging", async () => {
    const rec = createRecognizer("en-US", { continuous: true });
    rec.start();
    say(last(), result("partly heard", false));
    assert.equal(await rec.stop(40), "partly heard");
  });

  it("restarts while the button is held and keeps what was already heard", async () => {
    let holding = true;
    const rec = createRecognizer("en-US", { continuous: true, shouldContinue: () => holding });
    rec.start();
    say(last(), result("first part", true));
    last().onend();
    await tick();
    assert.equal(FakeRecognition.instances.length, 2);
    assert.equal(last().started, 1);
    say(last(), result("second part", true));
    assert.equal(rec.text(), "first part second part");
    holding = false;
    last().onend();
    await tick();
    assert.equal(FakeRecognition.instances.length, 2);
  });

  it("does not restart after stop() is called", async () => {
    const rec = createRecognizer("en-US", { continuous: true, shouldContinue: () => true });
    rec.start();
    const pending = rec.stop(500);
    last().onend();
    await pending;
    await tick();
    assert.equal(FakeRecognition.instances.length, 1);
  });

  it("silence while holding is not an error; a denied mic is", () => {
    const errors = [];
    const rec = createRecognizer("en-US", { continuous: true, shouldContinue: () => true, onError: (e) => errors.push(e.error) });
    rec.start();
    last().onerror({ error: "no-speech" });
    assert.deepEqual(errors, []);
    last().onerror({ error: "not-allowed" });
    assert.deepEqual(errors, ["not-allowed"]);
  });

  it("does not restart after a fatal error", async () => {
    const rec = createRecognizer("en-US", { continuous: true, shouldContinue: () => true, onError: () => {} });
    rec.start();
    last().onerror({ error: "not-allowed" });
    last().onend();
    await tick();
    assert.equal(FakeRecognition.instances.length, 1);
  });
});

describe("joinText", () => {
  it("joins non-empty parts with single spaces", () => {
    assert.equal(joinText(" a ", "", null, "b"), "a b");
  });
});

import { isTalkKey } from "./speech.js";

describe("push-to-talk hotkey", () => {
  const key = (over) => ({ key: " ", code: "Space", target: { tagName: "BODY" }, ...over });
  it("Space on the page body starts talking", () => {
    assert.equal(isTalkKey(key()), true);
  });
  it("Space while typing stays a space", () => {
    for (const tagName of ["TEXTAREA", "INPUT", "SELECT"]) assert.equal(isTalkKey(key({ target: { tagName } })), false);
    assert.equal(isTalkKey(key({ target: { tagName: "DIV", isContentEditable: true } })), false);
  });
  it("Space on a button or link keeps its normal action", () => {
    assert.equal(isTalkKey(key({ target: { tagName: "BUTTON" } })), false);
    assert.equal(isTalkKey(key({ target: { tagName: "A" } })), false);
  });
  it("ignores shortcuts and IME composition", () => {
    for (const mod of ["ctrlKey", "metaKey", "altKey", "isComposing"]) assert.equal(isTalkKey(key({ [mod]: true })), false);
  });
  it("ignores other keys", () => {
    assert.equal(isTalkKey(key({ key: "a", code: "KeyA" })), false);
  });
});
