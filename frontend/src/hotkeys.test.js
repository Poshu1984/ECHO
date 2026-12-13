import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { HOTKEY_CODES, RESERVED_CODES, TAB_CODES, ariaKeys, isMacPlatform, isTouchDevice, keyLabel, matchHotkey } from "./hotkeys.js";

const ev = (code, mods = {}) => ({ code, key: "x", altKey: true, ctrlKey: false, metaKey: false, shiftKey: false, isComposing: false, ...mods });

describe("matchHotkey: Alt + physical key, usable while typing", () => {
  it("matches by physical key, so a Mac Option dead-key character does not matter", () => {
    assert.equal(matchHotkey(ev("KeyK", { key: "˚" })), "kids");
    assert.equal(matchHotkey(ev("KeyN", { key: "Dead" })), "next");
  });

  it("Alt+1…9, Alt+0 and Alt+- are the eleven tabs", () => {
    assert.equal(TAB_CODES.length, 11);
    assert.equal(matchHotkey(ev("Digit1")), "tab1");
    assert.equal(matchHotkey(ev("Digit9")), "tab9");
    assert.equal(matchHotkey(ev("Digit0")), "tab10");
    assert.equal(matchHotkey(ev("Minus")), "tab11");
  });

  it("Alt+Enter (also the numpad one) is the main action; Alt+/ opens the list", () => {
    assert.equal(matchHotkey(ev("Enter")), "primary");
    assert.equal(matchHotkey(ev("NumpadEnter")), "primary");
    assert.equal(matchHotkey(ev("Slash")), "help");
  });

  it("ignores everything that is not exactly Alt + key", () => {
    assert.equal(matchHotkey(ev("KeyK", { altKey: false })), null);
    assert.equal(matchHotkey(ev("KeyK", { ctrlKey: true })), null, "AltGr / Ctrl+Alt");
    assert.equal(matchHotkey(ev("KeyK", { metaKey: true })), null);
    assert.equal(matchHotkey(ev("KeyK", { shiftKey: true })), null, "Alt+Shift switches the keyboard layout on Windows");
    assert.equal(matchHotkey(ev("KeyK", { isComposing: true })), null, "do not interrupt IME composition");
    assert.equal(matchHotkey(ev("KeyQ")), null, "unassigned key");
  });
});

describe("the key map itself", () => {
  it("never gives two actions the same key", () => {
    const codes = Object.values(HOTKEY_CODES);
    assert.equal(new Set(codes).size, codes.length);
  });

  it("never uses a key the browser keeps for itself (menus, address bar, history, tab keys)", () => {
    for (const [id, code] of Object.entries(HOTKEY_CODES)) assert.ok(!RESERVED_CODES.includes(code), `${id} uses ${code}`);
  });

  it("Space stays free for hold-to-talk", () => {
    assert.ok(!Object.values(HOTKEY_CODES).includes("Space"));
  });
});

describe("labels shown on the buttons", () => {
  it("Windows/Linux say Alt+, Mac says ⌥", () => {
    assert.equal(keyLabel("kids", false), "Alt+K");
    assert.equal(keyLabel("kids", true), "⌥K");
    assert.equal(keyLabel("tab1", false), "Alt+1");
    assert.equal(keyLabel("tab11", false), "Alt+-");
    assert.equal(keyLabel("primary", false), "Alt+Enter");
    assert.equal(keyLabel("primary", true), "⌥↵");
    assert.equal(keyLabel("help", false), "Alt+/");
    assert.equal(ariaKeys("next"), "Alt+N");
  });

  it("detects a Mac from the platform string", () => {
    assert.equal(isMacPlatform({ platform: "MacIntel", userAgent: "" }), true);
    assert.equal(isMacPlatform({ platform: "Win32", userAgent: "" }), false);
    assert.equal(isMacPlatform({ platform: "", userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X)" }), true);
    assert.equal(isMacPlatform({ platform: "iPhone", userAgent: "" }), false);
    assert.equal(isMacPlatform(undefined), false);
  });
});

describe("App.jsx only registers keys that exist", () => {
  it("every hk(\"id\") call names a real hotkey, and every action has a button", () => {
    const src = readFileSync(new URL("./App.jsx", import.meta.url), "utf8");
    const used = new Set([...src.matchAll(/\bhk\("([a-zA-Z0-9]+)"/g)].map((m) => m[1]));
    assert.ok(used.size >= 14, `only ${used.size} ids wired`);
    for (const id of used) assert.ok(id in HOTKEY_CODES, `unknown hotkey id ${id}`);
    const nonTab = Object.keys(HOTKEY_CODES).filter((id) => !id.startsWith("tab") && id !== "help");
    for (const id of nonTab) assert.ok(used.has(id), `${id} is in the key map but no button uses it`);
    assert.match(src, /hk\(`tab\$\{i \+ 1\}`/);
  });
});

describe("touch devices (phones and tablets) get no hotkey UI", () => {
  const win = (map) => ({ matchMedia: (q) => ({ matches: !!map[q] }) });
  it("coarse primary pointer without hover is touch", () => {
    assert.equal(isTouchDevice(win({ "(hover: none) and (pointer: coarse)": true })), true);
  });
  it("a laptop or desktop (fine pointer, hover) is not touch", () => {
    assert.equal(isTouchDevice(win({})), false);
  });
  it("no window (server/test) is not touch", () => {
    assert.equal(isTouchDevice(undefined), false);
  });
  it("App hides the key caps, the keyboard button and the help sheet on touch", () => {
    const src = readFileSync(new URL("./App.jsx", import.meta.url), "utf8");
    assert.match(src, /if \(touch \|\| disabled \|\| hotkeys\[id\]\) return null;|if \(disabled \|\| hotkeys\[id\]\) return null;\s*hotkeys\[id\] = fn;\s*return touch \? null/);
    assert.match(src, /\{!touch && \(?\s*<button[^>]*hk-open/);
    assert.match(src, /helpOpen && !touch/);
  });
});
