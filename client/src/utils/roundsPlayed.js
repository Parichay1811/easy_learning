// How many rounds this device has seen finished (LOOP-002): the Practice / Warrior switch
// waits until a learner knows how a round works. Someone who already plays Warrior
// (a Warrior best is kept on this device, utils/warrior.js) keeps the switch.
const KEY = "learnigo_rounds_done";
export const SWITCH_AFTER = 3;

function get(storage) {
  try { return Number(storage?.getItem(KEY)) || 0; } catch { return 0; }
}

export function roundsDone(storage = typeof localStorage !== "undefined" ? localStorage : null) {
  return get(storage);
}

export function noteRoundDone(storage = typeof localStorage !== "undefined" ? localStorage : null) {
  try { storage?.setItem(KEY, String(get(storage) + 1)); } catch { /* private mode: the switch shows after a reload */ }
}

export function showModeSwitch(mode, storage = typeof localStorage !== "undefined" ? localStorage : null) {
  if (mode === "warrior") return true;
  if (get(storage) >= SWITCH_AFTER) return true;
  try { return Boolean(storage?.getItem("learnigo_warrior_best")); } catch { return true; }
}
