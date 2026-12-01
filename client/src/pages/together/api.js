// The learner's "Together" and Shorts endpoints (/api/social, /api/shorts), with the
// learner's token. Every call resolves (never throws): { ok, status, ...json }.
import { useCallback, useEffect, useRef, useState } from "react";
import { journeyFetch, signedIn } from "../../components/journey/journeyApi";

export { signedIn };
export const tg = (path, opts) => journeyFetch(`/social${path}`, opts);
export const shortsApi = (path, opts) => journeyFetch(`/shorts${path}`, opts);

// What is new for me, as a short signature: friend requests and rounds friends picked.
const newsOf = (requests, rounds) => [...requests.map((r) => `r:${r.id}`), ...rounds.map((m) => `m:${m.id}`)].sort().join(",");

/**
 * Everything the Together page shows, loaded in one call and refreshed on demand and when
 * the tab comes back (a friend may have played meanwhile). While the page is open it asks
 * the small /inbox every 20 s and reloads only when a friend request or a round a friend
 * picked has come or gone, so a friend's new round shows up without a refresh.
 *   { data, loading, error, reload, patch }
 */
export function useTogether() {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const alive = useRef(true);
  const news = useRef(null);
  const load = useCallback(async () => {
    const r = await tg("/home");
    if (!alive.current) return;
    // (the same first five of each as /inbox sends)
    if (r.ok) news.current = newsOf((r.friends?.incoming || []).slice(0, 5), (r.matches?.yourTurn || []).filter((m) => !m.byMe && m.kind !== "mystery").slice(0, 5));
    setState((s) => (r.ok ? { data: r, loading: false, error: null } : { data: s.data, loading: false, error: r.status === 401 ? "signin" : r.message || "offline" }));
  }, []);
  useEffect(() => {
    alive.current = true;
    load();
    let hiddenAt = 0;
    const onVis = () => {
      if (document.hidden) hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > 20000) load();
    };
    const look = async () => {
      if (document.hidden || news.current == null) return;
      const r = await tg("/inbox");
      if (alive.current && r.ok && newsOf(r.requests || [], r.rounds || []) !== news.current) load();
    };
    const iv = setInterval(look, 20000);
    document.addEventListener("visibilitychange", onVis);
    return () => { alive.current = false; clearInterval(iv); document.removeEventListener("visibilitychange", onVis); };
  }, [load]);
  // Put part of a reply straight into the page (e.g. the friends list a POST returned).
  const patch = useCallback((part) => setState((s) => (s.data ? { ...s, data: { ...s.data, ...part } } : s)), []);
  return { ...state, reload: load, patch };
}
