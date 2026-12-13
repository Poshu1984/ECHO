import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { COURSES } from "./kidsCourses.js";
import { pickVoice } from "./kidsVoice.js";

const EN = Object.values(COURSES).find((c) => c.lang === "en");
const v = (name, lang, localService) => ({ name, lang, localService });

describe("pickVoice prefers voices stored on the device (no network lag)", () => {
  it("picks the on-device preferred voice over an online preferred one listed first", () => {
    const voices = [
      v("Microsoft Aria Online (Natural) - English (United States)", "en-US", false),
      v("Microsoft Zira - English (United States)", "en-US", true),
    ];
    assert.match(pickVoice(voices, EN).name, /Zira/);
  });

  it("still uses an online voice when it is the only preferred one", () => {
    const voices = [
      v("Microsoft Aria Online (Natural) - English (United States)", "en-US", false),
      v("Microsoft David - English (United States)", "en-US", true),
    ];
    assert.match(pickVoice(voices, EN).name, /Aria/);
  });

  it("keeps the exact locale ahead of a faster voice in another English locale", () => {
    const voices = [v("Google UK English Female", "en-GB", true), v("Samantha", "en-US", false)];
    assert.equal(pickVoice(voices, EN).name, "Samantha");
  });

  it("falls back as before when the browser does not say where a voice lives", () => {
    const voices = [{ name: "Alex", lang: "en-US" }, { name: "Samantha", lang: "en-US" }];
    assert.equal(pickVoice(voices, EN).name, "Alex");
  });
});
