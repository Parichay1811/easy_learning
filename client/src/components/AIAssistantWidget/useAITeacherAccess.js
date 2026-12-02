import { useEffect, useState } from "react";

// May this visitor talk to the AI Teacher? (AIX-001) The server decides, from the
// grown-up's switch (off by default under 13): GET /api/ai-assistant/access ->
// { allowed, reason }. Same origin on purpose: the assistant is mounted before the
// API's CORS (Vite proxies /api in development). The answer is kept per session
// token for a minute, so the navbar, the "Ask AI" button and the page ask once.
// While the answer is on its way the hook gives null: nothing is shown yet.
const KEYS = ["jwt_token", "firebase_jwt", "parent_jwt", "teacher_jwt", "admin_jwt"];
const TTL = 60 * 1000;
const cache = new Map(); // token -> { at, promise }

function currentToken() {
  try {
    for (const k of KEYS) {
      const v = localStorage.getItem(k);
      if (v) return v;
    }
  } catch { /* storage off */ }
  return "";
}

function load(token) {
  const hit = cache.get(token);
  if (hit && Date.now() - hit.at < TTL) return hit.promise;
  const promise = fetch("/api/ai-assistant/access", { headers: token ? { Authorization: `Bearer ${token}` } : {}, credentials: "same-origin" })
    .then((r) => (r.ok ? r.json() : null))
    // No clear answer: the careful choice (the button stays hidden).
    .then((a) => (a && typeof a.allowed === "boolean" ? a : { allowed: false, reason: "offline" }))
    .catch(() => ({ allowed: false, reason: "offline" }));
  cache.set(token, { at: Date.now(), promise });
  return promise;
}

/** { allowed, reason } once known, else null. `key` (e.g. the signed-in user's id) asks again when it changes. */
export function useAITeacherAccess(key) {
  const [state, setState] = useState(null);
  useEffect(() => {
    let live = true;
    load(currentToken()).then((a) => { if (live) setState(a); });
    return () => { live = false; };
  }, [key]);
  return state;
}
