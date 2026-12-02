// When to offer a movement break or the calm corner (MOV-003). Pure, so it is tested.
// Triggered only by the child's answers, never by their face or by time spent; always an
// offer with "Not now"; only between questions; at most one of each per round.
//
//   breakOffer({ answered, total, missRun, offered, lastStretchAt, now })
//     -> "calm" | "stretch" | null
//   answered:  questions answered so far this round (after this one)
//   total:     questions in the round
//   missRun:   wrong answers in a row (graded ones only)
//   offered:   { calm, stretch } already offered this round
//   lastStretchAt: when a stretch was last offered on this device (ms), or 0
export const STRETCH_AFTER = 6; // answers into a round
export const STRETCH_MIN_ROUND = 8; // only in rounds this long
export const STRETCH_GAP_MS = 10 * 60_000; // not again within ten minutes
export const CALM_AFTER_MISSES = 3;

export function breakOffer({ answered = 0, total = 0, missRun = 0, offered = {}, lastStretchAt = 0, now = Date.now() } = {}) {
  // After the last answer there is no next question to come back to: the round ends instead.
  if (total > 0 && answered >= total) return null;
  if (!offered.calm && missRun >= CALM_AFTER_MISSES) return "calm";
  if (!offered.stretch && total >= STRETCH_MIN_ROUND && answered === STRETCH_AFTER && now - (lastStretchAt || 0) >= STRETCH_GAP_MS) return "stretch";
  return null;
}

const KEY = "learnigo_stretch_at";
export function lastStretch() {
  try { return Number(sessionStorage.getItem(KEY)) || 0; } catch { return 0; }
}
export function noteStretch(now = Date.now()) {
  try { sessionStorage.setItem(KEY, String(now)); } catch { /* fine without */ }
}
