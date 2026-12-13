import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SFX_NAMES, createSfx, sfxNotes } from "./sfx.js";

function fakeEnv({ busy = false, stored = null } = {}) {
  const made = [];
  const store = new Map(stored ? [["echo-sfx", JSON.stringify(stored)]] : []);
  const ctx = {
    state: "running", currentTime: 0, destination: {},
    resume() { this.state = "running"; },
    createOscillator() { const o = { type: "", frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: (n) => n, start() {}, stop() {} }; made.push(o); return o; },
    createGain() { return { gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: (n) => n }; },
  };
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  let created = 0;
  const sfx = createSfx({ ctxFactory: () => { created += 1; return ctx; }, storage, busy: () => busy, now: () => 1000 });
  return { sfx, made, store, created: () => created };
}

describe("sound design", () => {
  it("every named effect is a short, non-empty sequence of audible notes", () => {
    for (const name of ["right", "wrong", "done", "send", "start", "tap", "tab", "save", "error"]) {
      assert.ok(SFX_NAMES.includes(name), name);
      const notes = sfxNotes(name);
      assert.ok(notes.length >= 1, name);
      for (const n of notes) {
        assert.ok(n.f >= 100 && n.f <= 2500, `${name} freq`);
        assert.ok(n.gain > 0 && n.gain <= 0.4, `${name} gain`);
      }
      const end = Math.max(...notes.map((n) => n.at + n.dur));
      assert.ok(end <= 1.0, `${name} lasts ${end}s`);
    }
  });

  it("right rises and wrong falls, so they can be told apart without looking", () => {
    const r = sfxNotes("right").map((n) => n.f);
    const w = sfxNotes("wrong").map((n) => n.f);
    assert.ok(r.every((f, i) => i === 0 || f > r[i - 1]));
    assert.ok(w.every((f, i) => i === 0 || f < w[i - 1]));
  });
});

describe("sound player", () => {
  it("plays on by default and creates the audio context lazily", () => {
    const e = fakeEnv();
    assert.equal(e.created(), 0);
    e.sfx.play("right");
    assert.equal(e.created(), 1);
    assert.equal(e.made.length, sfxNotes("right").length);
  });

  it("is silent when switched off or volume is zero, and never opens an audio context", () => {
    const off = fakeEnv({ stored: { on: false, vol: 0.6 } });
    off.sfx.play("right");
    assert.equal(off.created(), 0);
    const mute = fakeEnv({ stored: { on: true, vol: 0 } });
    mute.sfx.play("wrong");
    assert.equal(mute.created(), 0);
  });

  it("remembers the setting and clamps volume to 0..1", () => {
    const e = fakeEnv();
    e.sfx.setVolume(7);
    assert.equal(e.sfx.get().vol, 1);
    e.sfx.setEnabled(false);
    assert.deepEqual(JSON.parse(e.store.get("echo-sfx")), { on: false, vol: 1 });
    assert.equal(createSfx({ ctxFactory: () => null, storage: { getItem: (k) => e.store.get(k) ?? null, setItem() {} } }).get().on, false);
  });

  it("while a voice is speaking only the answer sounds play, so the teacher is not covered up", () => {
    const e = fakeEnv({ busy: true });
    e.sfx.play("tap");
    e.sfx.play("tab");
    assert.equal(e.created(), 0);
    e.sfx.play("wrong");
    assert.equal(e.created(), 1);
  });

  it("an audio failure never throws into the app", () => {
    const sfx = createSfx({ ctxFactory: () => { throw new Error("no audio"); }, storage: { getItem: () => null, setItem() {} } });
    assert.doesNotThrow(() => sfx.play("right"));
  });

  it("the same sound is not stacked within 40ms", () => {
    const e = fakeEnv();
    e.sfx.play("tap");
    const n = e.made.length;
    e.sfx.play("tap");
    assert.equal(e.made.length, n);
  });
});

describe("generic tap", () => {
  it("quietFor is false right after another effect played", () => {
    const e = fakeEnv();
    assert.equal(e.sfx.quietFor(80), true);
    e.sfx.play("right");
    assert.equal(e.sfx.quietFor(80), false);
  });
});

describe("wiring", () => {
  it("the app plays the right sound at each event", async () => {
    const { readFileSync } = await import("node:fs");
    const app = readFileSync(new URL("./App.jsx", import.meta.url), "utf8");
    for (const pat of [/playSfx\(ok \? "right" : "wrong"\)/, /playSfx\("send"\)/, /playSfx\("tab"\)/, /playSfx\("start"\)/, /playSfx\("save"\)/, /playSfx\("error"\)/, /playSfx\("tap"\)/]) assert.match(app, pat);
    const kids = readFileSync(new URL("./kidsVoice.js", import.meta.url), "utf8");
    assert.match(kids, /playSfx\(kind === "ok" \? "right" : "wrong"\)/);
  });
});
