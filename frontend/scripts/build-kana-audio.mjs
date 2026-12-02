#!/usr/bin/env node
// One-time recording of a kids course's sounds (letters + picture words)
// into public/kids/audio/<lang>/, plus manifest.json. Run by the owner on a
// machine that has the Google TTS key in the environment; the app never
// calls TTS for this content afterwards, and works without these files
// (it falls back to the device's voice for that language).
//
//   GOOGLE_TTS_API_KEY=... node scripts/build-kana-audio.mjs                       # hiragana
//   KIDS_COURSE=ko-hangul GOOGLE_TTS_API_KEY=... node scripts/build-kana-audio.mjs # hangul
//   KIDS_COURSE=en-letters GOOGLE_TTS_API_KEY=... node scripts/build-kana-audio.mjs # English ABC
//   KANA_VOICE=ja-JP-Neural2-B node scripts/build-kana-audio.mjs                   # other voice
//
// The key is read from the environment only and is never printed or written.
import { mkdirSync, writeFileSync } from "node:fs";
import { audioPlan } from "../src/kidsVoice.js";
import { COURSES, DEFAULT_COURSE, isCourseId } from "../src/kidsCourses.js";

const pickedId = process.env.KIDS_COURSE || DEFAULT_COURSE;
const course = isCourseId(pickedId) ? COURSES[pickedId] : null;
if (!course) {
  console.error(`Unknown KIDS_COURSE. Use one of: ${Object.keys(COURSES).join(", ")}`);
  process.exit(1);
}
const DEFAULT_VOICES = {
  ja: ["ja-JP-Chirp3-HD-Aoede", "ja-JP-Neural2-B"],
  ko: ["ko-KR-Chirp3-HD-Aoede", "ko-KR-Neural2-A"],
  en: ["en-US-Chirp3-HD-Aoede", "en-US-Neural2-F"],
};

const key = process.env.GOOGLE_TTS_API_KEY || "";
// KANA_VOICE only applies when it is a voice for this course's language.
const custom = (process.env.KANA_VOICE || "").startsWith(`${course.speechLang}-`) ? process.env.KANA_VOICE : "";
if (process.env.KANA_VOICE && !custom) console.warn(`KANA_VOICE is not a ${course.speechLang} voice; using the default voices.`);
const voices = [custom, ...(DEFAULT_VOICES[course.lang] || [])].filter(Boolean);
const out = new URL(`../public${course.audioBase}`, import.meta.url);

if (!key) {
  console.error("GOOGLE_TTS_API_KEY is not set. Nothing was recorded (the app keeps using the device voice).");
  process.exit(1);
}

// A single letter is sent as SSML "spell this" so it is read as its name.
// Chirp 3 HD voices do not take SSML, so letters use the other voices.
async function synth(text, spell = false) {
  let lastStatus = 0;
  const list = spell ? voices.filter((name) => !/Chirp3/.test(name)) : voices;
  for (const name of list) {
    const res = await fetch("https://texttospeech.googleapis.com/v1/text:synthesize", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key },
      body: JSON.stringify({
        input: spell ? { ssml: `<speak><say-as interpret-as="characters">${text}</say-as></speak>` } : { text },
        voice: { languageCode: course.speechLang, name },
        audioConfig: { audioEncoding: "MP3", speakingRate: 0.9 },
      }),
    });
    if (res.ok) {
      const data = await res.json();
      return { audio: Buffer.from(data.audioContent, "base64"), voice: name };
    }
    lastStatus = res.status;
  }
  throw new Error(`TTS failed for "${text}" (HTTP ${lastStatus})`);
}

mkdirSync(out, { recursive: true });
const files = {};
let voiceUsed = "";
for (const row of audioPlan(course)) {
  const { audio, voice } = await synth(row.text, row.spell === true);
  if (!row.spell) voiceUsed = voiceUsed || voice;
  writeFileSync(new URL(row.file, out), audio);
  files[row.text] = row.file;
  process.stdout.write(".");
}
writeFileSync(new URL("manifest.json", out), `${JSON.stringify({ voice: voiceUsed, files }, null, 2)}\n`);
console.log(`\nRecorded ${Object.keys(files).length} clips with ${voiceUsed}.`);
