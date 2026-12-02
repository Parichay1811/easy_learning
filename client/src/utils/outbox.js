// Never lose an answer (SPD-006).
//
// Answers, sessions and round results go through here. Each gets a unique `clientId`
// and is sent at once; if it cannot arrive (offline, the server busy or restarting) it
// waits on this device and is sent again: every 30 seconds while anything waits, when
// the browser is back online, when the app comes back to the front, and when it starts.
// The server counts a clientId once (server/middleware/idempotent.js), so sending again
// is always safe. Each learner on a shared device has their own outbox, sent only while
// they are signed in. A child never sees an error for this; a small note says the
// answers are saved on this device (OutboxNote).
//
//   post(path, body)   -> the server's JSON, or { success: true, queued: true }
//   pending()          -> how many are waiting for the signed-in learner
//   onChange(fn)       -> fn(pending) whenever that changes; returns an unsubscribe
//   flush()            -> try to send everything now
const BASE = import.meta.env?.VITE_API_BASE_URL || "/api";
const PREFIX = "learnigo_outbox_";
const MAX = 2000; // beyond this the oldest wait is dropped (weeks of answers, offline)
const RETRY_MS = 30_000;

function token() {
  try { return localStorage.getItem("jwt_token") || localStorage.getItem("firebase_jwt") || ""; } catch { return ""; }
}

// A short tag for the signed-in learner (from the token's id or email), never the email itself.
function learner() {
  try {
    const p = JSON.parse(atob(token().split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    const s = String(p.email || p.id || p.uid || "");
    if (!s) return "";
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  } catch { return ""; }
}

const keyFor = (who) => `${PREFIX}${who}`;
function read(who) {
  try { return JSON.parse(localStorage.getItem(keyFor(who)) || "[]"); } catch { return []; }
}
function write(who, list) {
  try {
    if (list.length) localStorage.setItem(keyFor(who), JSON.stringify(list.slice(-MAX)));
    else localStorage.removeItem(keyFor(who));
  } catch { /* storage full or blocked: the request was still tried once */ }
  emit();
}

const listeners = new Set();
function emit() { const n = pending(); listeners.forEach((fn) => { try { fn(n); } catch { /* ignore */ } }); }
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function pending() { const who = learner(); return who ? read(who).length : 0; }

export function newId() {
  try { if (crypto?.randomUUID) return crypto.randomUUID(); } catch { /* older browser */ }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}-${Math.random().toString(36).slice(2, 12)}`;
}

function headers() {
  let tz = "UTC";
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch { /* keep UTC */ }
  const tok = token();
  return { "Content-Type": "application/json", "X-Timezone": tz, ...(tok ? { Authorization: `Bearer ${tok}` } : {}) };
}

// "sent" (json), "retry" (keep it), or "drop" (the server refused it for good).
async function send(item) {
  let res;
  try {
    res = await fetch(`${BASE}${item.path}`, { method: "POST", credentials: "include", headers: headers(), body: JSON.stringify(item.body) });
  } catch {
    return { result: "retry" };
  }
  if (res.ok) return { result: "sent", json: await res.json().catch(() => ({ success: true })) };
  // Signed out, too many at once, or the server not ready: try again later.
  if (res.status === 401 || res.status === 408 || res.status === 429 || res.status >= 500) return { result: "retry" };
  return { result: "drop", json: await res.json().catch(() => null) };
}

async function sendWaiting() {
  const who = learner();
  if (!who) return;
  for (;;) {
    const list = read(who);
    if (!list.length) break;
    const { result } = await send(list[0]);
    if (result === "retry") break;
    // Sent, or refused for good: either way it leaves the outbox.
    write(who, read(who).filter((x) => x.body.clientId !== list[0].body.clientId));
  }
}

// One pass at a time. A call during a pass (say, the network just came back) asks for
// one more pass after it, so it is never answered by a pass that already gave up.
let flushing = null;
let again = false;
export function flush() {
  if (flushing) { again = true; return flushing; }
  flushing = (async () => {
    do { again = false; await sendWaiting(); } while (again);
  })().finally(() => { flushing = null; });
  return flushing;
}

/** Send one request that must arrive exactly once. Never rejects. */
export async function post(path, body) {
  const item = { path, body: { ...body, clientId: body?.clientId || newId() }, at: Date.now() };
  const who = learner();
  // Older answers still waiting go first, so the server sees them in order.
  if (who && read(who).length) {
    write(who, [...read(who), item]);
    flush();
    return { success: true, queued: true };
  }
  const { result, json } = await send(item);
  if (result === "sent") return json;
  if (result === "drop") return { success: false, ...(json || {}) };
  if (who) write(who, [...read(who), item]);
  return { success: true, queued: true };
}

// Try again on a timer while anything waits, when back online, and when back in front.
if (typeof window !== "undefined") {
  setInterval(() => { if (pending()) flush(); }, RETRY_MS);
  window.addEventListener("online", () => flush());
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && pending()) flush(); });
  window.addEventListener("storage", (e) => { if (e.key?.startsWith(PREFIX)) emit(); });
  setTimeout(() => { if (pending()) flush(); }, 3000);
}
