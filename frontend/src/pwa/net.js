// Network-state helpers shared by api.js and the UI. Pure functions so they
// can be tested without a browser.

// fetch() rejects with a TypeError when the device is offline, DNS fails or
// the server is unreachable; api.js turns that into status 0 + code NETWORK.
export const NETWORK = "NETWORK";

export function networkError(cause) {
  const err = new Error("NETWORK");
  err.status = 0;
  err.code = NETWORK;
  err.cause = cause;
  return err;
}

export function isNetworkError(err) {
  return Boolean(err && (err.code === NETWORK || err.status === 0));
}

// Only an explicit "this token is not valid" answer from our own backend may
// sign the learner out. Being offline, a deploy restart (502/503) or a timeout
// must keep the saved session so the app still opens.
export function shouldDropSession(err) {
  return Boolean(err && err.status === 401);
}

export function readOnline(nav = globalThis.navigator) {
  return !nav || nav.onLine !== false;
}

// fetch + JSON with the error shape the app already relies on
// (err.status / err.code), plus NETWORK when the request never got an answer.
export async function fetchJson(fetchImpl, url, options) {
  let res;
  try {
    res = await fetchImpl(url, options);
  } catch (cause) {
    if (cause && cause.name === "AbortError") throw cause;
    throw networkError(cause);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = typeof data.error === "string"
      ? data.error
      : data.error?.message || data.message || res.statusText;
    const err = new Error(message);
    err.status = res.status;
    err.code = data.error;
    throw err;
  }
  return data;
}
