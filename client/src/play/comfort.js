// The three playful comfort choices before the "Play now" round (LOOP-006):
// big or small words, voice on or off, lots of moving or calm. Each one is a
// few of the learner's comfort settings (utils/learnerPrefs.js), kept on this
// device like every other comfort setting, and changeable later in Comfort
// settings. Nothing is sent: a signed-out visitor's settings stay here.
import { getPrefs, setPrefs, reducedMotion } from "../utils/learnerPrefs.js";

export const COMFORT_KEYS = ["words", "voice", "motion"];

// What each answer sets.
const PATCHES = {
  words: {
    big: { textScale: 1.2, bigTargets: true },
    small: { textScale: 1, bigTargets: false },
  },
  voice: {
    // The teacher reads each question aloud by herself, or only when asked.
    on: { voice: true, autoRead: true },
    off: { voice: false, autoRead: false },
  },
  motion: {
    lots: { motion: "full" },
    calm: { motion: "reduced" },
  },
};

export const COMFORT_OPTIONS = Object.fromEntries(COMFORT_KEYS.map((k) => [k, Object.keys(PATCHES[k])]));

/** The answers that match the settings as they are now. */
export function comfortFrom(prefs = getPrefs()) {
  return {
    words: prefs.textScale > 1 || prefs.bigTargets ? "big" : "small",
    voice: prefs.voice ? "on" : "off",
    motion: reducedMotion(prefs) ? "calm" : "lots",
  };
}

/** The settings for a set of answers (unknown answers are left out). */
export function comfortPatch(choices = {}) {
  return COMFORT_KEYS.reduce((patch, k) => ({ ...patch, ...(PATCHES[k][choices[k]] || {}) }), {});
}

const DONE_KEY = "learnigo_play_comfort";

/** Saves the answers as the learner's settings on this device. */
export function applyComfort(choices) {
  const prefs = setPrefs(comfortPatch(choices));
  try { localStorage.setItem(DONE_KEY, "1"); } catch { /* private mode: asked again next time */ }
  return prefs;
}

/** True once the three choices were made on this device (they are not asked again). */
export function comfortChosen() {
  try { return localStorage.getItem(DONE_KEY) === "1"; } catch { return false; }
}
