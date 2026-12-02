// The puppy's story (PUP-001, docs/learning/PUPPY-STORY.md), from the learner's side:
//   GET  /api/learn/puppy           stage, powers, chapters, the growth moment to show
//   PUT  /api/learn/puppy/name      { name } from the list the server gives
//   POST /api/learn/puppy/seen      { stage } after the growth moment, { chapter } after a chapter
//   GET  /api/learn/teach?lang=     the skills the child can teach the puppy (LOOP-007)
//   POST /api/learn/teach/:skill    the child's marks on the puppy's answers
// Every call resolves (journeyFetch never throws). The stage is remembered on this
// device so the companion can come back at the right size before the call answers.
import { useCallback, useEffect, useState } from "react";
import { journeyFetch, signedIn } from "../components/journey/journeyApi";

const KEY = "learnigo_puppy_stage";
export const STAGE_EVENT = "learnigo:puppy-stage";
export const STAGES = ["s1", "s2", "s3", "s4", "s5"];

export function savedStage() {
  try { const s = localStorage.getItem(KEY); return STAGES.includes(s) ? s : "s1"; } catch { return "s1"; }
}

function remember(stage) {
  if (!STAGES.includes(stage)) return;
  let before = null;
  try { before = localStorage.getItem(KEY); localStorage.setItem(KEY, stage); } catch { /* private mode */ }
  if (before !== stage && typeof window !== "undefined") window.dispatchEvent(new CustomEvent(STAGE_EVENT, { detail: stage }));
}

/** The companion's clip folder for a stage (today's set is stage s1). */
export const companionBase = (stage) => (stage && stage !== "s1" ? `/companion/${stage}/` : "/companion/");
/** A still of the puppy at a stage, transparent. */
export const posterOf = (stage) => `${companionBase(stage)}poster.webp`;

async function call(path, opts) {
  const r = await journeyFetch(`/learn/puppy${path}`, opts);
  if (r.ok && r.puppy) remember(r.puppy.stage.id);
  return r;
}

export const fetchPuppy = () => call("");
export const nameThePuppy = (name) => call("/name", { method: "PUT", body: { name } });
export const sawGrowth = (stage) => call("/seen", { method: "POST", body: { stage } });
export const sawChapter = (chapter) => call("/seen", { method: "POST", body: { chapter } });

/** Teach the puppy (LOOP-007): { ok, mastered, skills: [{ skill, name, subject, taught, items }], taught }. */
export const fetchTeach = (lang) => journeyFetch(`/learn/teach?lang=${encodeURIComponent(lang || "en")}`);
/** { ok, allRight, results, reviewed, taught: { count, need, helper, newlyHelper } }. */
export const sendTeach = (skill, body, lang) => journeyFetch(`/learn/teach/${encodeURIComponent(skill)}?lang=${encodeURIComponent(lang || "en")}`, { method: "POST", body });

/** { puppy, loading, error, reload, set } for the signed-in learner. */
export function usePuppy() {
  const on = signedIn();
  const [state, setState] = useState({ puppy: null, loading: on, error: on ? null : 401 });
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    if (!on) return undefined;
    let live = true;
    fetchPuppy().then((r) => {
      if (live) setState({ puppy: r.ok ? r.puppy : null, loading: false, error: r.ok ? null : r.status || "offline" });
    });
    return () => { live = false; };
  }, [on, nonce]);
  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const set = useCallback((puppy) => puppy && setState({ puppy, loading: false, error: null }), []);
  return { ...state, reload, set };
}
