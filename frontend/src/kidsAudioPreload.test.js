import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { preloadKidsAudio, sayIn } from "./kidsVoice.js";

// Each test gets its own folder: the module keeps preloaded clips by URL.
let n = 0;
let course;
const makeCourse = () => ({ id: "test-preload", audioBase: `/kids/audio/t${n += 1}/`, lang: "en", speechLang: "en-US", voicePrefer: /x/ });
const made = [];
class FakeAudio {
  constructor(src) { this.src = src || ""; this.plays = 0; this.currentTime = 0; made.push(this); }
  load() { this.loaded = true; }
  async play() { this.plays += 1; }
  pause() {}
}

describe("kids audio preload", () => {
  beforeEach(() => {
    made.length = 0;
    course = makeCourse();
    globalThis.Audio = FakeAudio;
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ files: { A: "a.mp3", apple: "w-a.mp3" } }) });
  });
  afterEach(() => { delete globalThis.Audio; });

  it("queues only clips that exist in the manifest, once each", async () => {
    assert.equal(await preloadKidsAudio(course, ["A", "apple", "Z"]), 2);
    assert.deepEqual(made.map((a) => a.src).sort(), [`${course.audioBase}a.mp3`, `${course.audioBase}w-a.mp3`]);
    assert.equal(await preloadKidsAudio(course, ["A", "apple"]), 0);
    assert.equal(made.length, 2);
  });

  it("playing a preloaded clip reuses it instead of downloading again", async () => {
    await preloadKidsAudio(course, ["A"]);
    const before = made.length;
    const how = await sayIn(course, "A");
    assert.equal(how, "file");
    assert.equal(made.length, before);
    assert.equal(made.find((a) => a.src.endsWith("a.mp3")).plays, 1);
  });

  it("does nothing when the browser has no Audio", async () => {
    delete globalThis.Audio;
    assert.equal(await preloadKidsAudio(course, ["A"]), 0);
  });
});
