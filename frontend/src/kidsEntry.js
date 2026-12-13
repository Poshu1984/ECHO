// The kids version installs as its own app from /kids/ (own manifest and icon, see kids/index.html).
// Opening that URL starts straight in kids mode; leaving kids mode there moves the URL back to "/"
// so a reload does not drop the child back into kids mode against the parent's choice.
export function isKidsPath(pathname) {
  return pathname === "/kids" || pathname.startsWith("/kids/");
}

export function leaveKidsPath(win = globalThis.window) {
  try {
    if (win && isKidsPath(win.location.pathname)) win.history.replaceState(null, "", "/");
  } catch { /* ignore */ }
}
