// Today's adventure (LOOP-003), the learner's side of /api/learn/adventure:
//   GET  /learn/adventure          the three stops, the end card, the week's dots
//   POST /learn/adventure/stop     a stop's round, discovery or camera game finished
//   POST /learn/adventure/pick     tomorrow's quest
//   POST /learn/adventure/warmup   the learner's own subject for the warm-up
// Every stop link carries ?adventure=<id>.<stop>; the page that finishes it (the round's
// end screen, the discovery, a camera game) hands that tag to reportStop(). Never throws.
import { journeyFetch, signedIn } from "../journey/journeyApi";

const TAG = /^([a-f0-9]{12})\.(warmup|main|choice)$/;

/** "<id>.<stop>" from a page's ?adventure= -> { id, stop } or null. */
export function adventureTag(search) {
  try {
    const raw = new URLSearchParams(search || "").get("adventure") || "";
    const m = TAG.exec(raw);
    return m ? { id: m[1], stop: m[2] } : null;
  } catch {
    return null;
  }
}

/** The adventure, or null (signed out, an older server, offline). */
export async function getAdventure() {
  if (!signedIn()) return null;
  const r = await journeyFetch("/learn/adventure");
  return r.ok && r.adventure ? r.adventure : null;
}

// One report per stop and page visit (a round's end screen can mount twice in development).
const sent = new Set();

/** Tells the server a stop is done. `chosen`: camera | discovery | round (stop 3 only). */
export async function reportStop(tag, chosen) {
  if (!tag || !signedIn()) return null;
  const key = `${tag.id}.${tag.stop}`;
  if (sent.has(key)) return null;
  sent.add(key);
  const r = await journeyFetch("/learn/adventure/stop", { method: "POST", body: { id: tag.id, stop: tag.stop, ...(tag.stop === "choice" && chosen ? { chosen } : {}) } });
  if (!r.ok && r.status !== 409) sent.delete(key); // offline: the next finish may try again
  return r.ok ? r.adventure : null;
}

/** Picks tomorrow's quest ("a" | "b"); the adventure as it now is, or null. */
export async function pickTomorrow(id, option) {
  const r = await journeyFetch("/learn/adventure/pick", { method: "POST", body: { id, option } });
  return r.ok && r.adventure ? r.adventure : null;
}

/** The learner's own subject for the warm-up; the adventure as it now is, or null. */
export async function chooseWarmup(id, subject) {
  const r = await journeyFetch("/learn/adventure/warmup", { method: "POST", body: { id, subject } });
  return r.ok && r.adventure ? r.adventure : null;
}
