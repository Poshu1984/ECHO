// Keyboard shortcuts for the adult app: Alt + a physical key, usable while typing.
// Matching is by event.code (the physical key), so a Mac Option dead-key character or a different
// keyboard layout never changes which shortcut fires. Shift and Ctrl are not allowed: Alt+Shift
// switches the keyboard layout on Windows and Ctrl+Alt is AltGr on many layouts.
export const TAB_CODES = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Digit0", "Minus"];

const ACTION_CODES = {
  help: "Slash",
  kids: "KeyK",
  logout: "KeyL",
  mic: "KeyM", // hold to talk (also Space when not typing)
  primary: "Enter", // send / start / check / look up / log in
  next: "KeyN",
  fresh: "KeyG", // a new article / a new passage
  listen: "KeyP",
  loop: "KeyR",
  stop: "KeyX",
  reveal: "KeyA",
  zh: "KeyZ",
  save: "KeyW",
  rate: "KeyU",
  score: "KeyC",
  switchAuth: "KeyY",
  install: "KeyI",
};

export const HOTKEY_CODES = {
  ...ACTION_CODES,
  ...Object.fromEntries(TAB_CODES.map((code, i) => [`tab${i + 1}`, code])),
};

// Keys that browsers use for their own menus / navigation with Alt (Chrome, Edge, Firefox, Safari):
// File/Edit/View/Bookmarks/History/Tools/Help menus, address bar, Back/Forward, close window.
export const RESERVED_CODES = ["KeyF", "KeyE", "KeyD", "KeyV", "KeyS", "KeyB", "KeyT", "KeyH", "Space", "ArrowLeft", "ArrowRight", "Home", "F4", "Tab", "Escape"];

const BY_CODE = new Map(Object.entries(HOTKEY_CODES).map(([id, code]) => [code, id]));
BY_CODE.set("NumpadEnter", "primary");

export function matchHotkey(e) {
  if (!e || !e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing) return null;
  return BY_CODE.get(e.code) || null;
}

export function isMacPlatform(nav = typeof navigator === "undefined" ? undefined : navigator) {
  if (!nav) return false;
  if (/iPhone|iPad|iPod/i.test(nav.platform || "")) return false;
  return /Mac/i.test(nav.platform || "") || /Macintosh/i.test(nav.userAgent || "");
}

// Phones and tablets: the primary pointer is a finger and there is no hover. A touch laptop still has a mouse or
// trackpad as its primary pointer, so it keeps the shortcuts. The page decides this itself, no setting needed.
export const TOUCH_QUERY = "(hover: none) and (pointer: coarse)";
export function isTouchDevice(win = typeof window === "undefined" ? undefined : window) {
  try { return !!win?.matchMedia?.(TOUCH_QUERY).matches; } catch { return false; }
}

function codeLabel(code, mac) {
  if (code === "Enter") return mac ? "↵" : "Enter";
  if (code === "Minus") return "-";
  if (code === "Slash") return "/";
  return code.replace(/^Key|^Digit/, "");
}

export function keyLabel(id, mac = isMacPlatform()) {
  const code = HOTKEY_CODES[id];
  if (!code) return "";
  return mac ? `⌥${codeLabel(code, true)}` : `Alt+${codeLabel(code, false)}`;
}

// aria-keyshortcuts uses the Alt modifier spelling on every platform.
export function ariaKeys(id) {
  const code = HOTKEY_CODES[id];
  return code ? `Alt+${codeLabel(code, false)}` : "";
}
