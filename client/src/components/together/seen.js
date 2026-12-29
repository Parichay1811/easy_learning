// What the Together toast (TogetherToast.jsx) has already shown on this device, for each
// learner: "r:<friendship id>" for a friend request, "m:<round id>" for a round a friend
// picked. The Together page marks what it shows too, so nothing is announced twice.
import { learnerTag } from "../journey/journeyApi";

export const SEEN_EVENT = "together:seen";
const seenKey = () => `together_toasts_${learnerTag()}`;

export const readSeen = () => { try { return new Set(JSON.parse(localStorage.getItem(seenKey()) || "[]")); } catch { return new Set(); } };

/** Remember these as shown (the last 150 are kept) and, unless the toast itself is the one
 *  showing them (`announce: false`), tell an open toast to drop them. */
export function markTogetherSeen(keys, { announce = true } = {}) {
  if (!keys?.length) return;
  try { localStorage.setItem(seenKey(), JSON.stringify([...new Set([...readSeen(), ...keys])].slice(-150))); } catch { /* private mode */ }
  if (announce) try { window.dispatchEvent(new CustomEvent(SEEN_EVENT, { detail: keys })); } catch { /* old browser */ }
}

// What is waiting (friend requests, a teacher's message), told to the top bar so it can keep a
// small number on the link after the toast has gone: { together, teacher }, or { refresh: true }
// to ask the toast to look again now.
export const INBOX_EVENT = "together:inbox";
export const tellInbox = (detail) => { try { window.dispatchEvent(new CustomEvent(INBOX_EVENT, { detail })); } catch { /* old browser */ } };
