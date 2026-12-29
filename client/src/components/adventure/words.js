// Words for today's adventure (LOOP-003). The server sends English `text` with a `key`
// (learn.adventure.*) and `params`; these are the page's own words. The text diet: at most
// eight words a line, every line can be heard, and nothing about losing, missing days,
// streaks or anything broken (server/test/adventure-words.test.js reads this file).
import { msgText, langOfKey } from "../journey/words";

/** The page's own words: key -> English default (t(key, default)). */
export const ADVENTURE_WORDS = {
  "adventure.title": "Today's adventure",
  "adventure.listen": "Listen",
  "adventure.backTo": "Back to my adventure",
  "adventure.play": "Play today's adventure",
  "adventure.stopsLabel": "Three stops",
  "adventure.option.camera": "Camera game",
  "adventure.option.discovery": "Discovery",
  "adventure.option.round": "A round",
  "adventure.warmupSubject": "Choose your warm-up",
  "adventure.week.label": "Days you learned this week",
  "adventure.week.learned": "Learned",
  "adventure.week.today": "Today",
};

/** One of the page's own words in the learner's language. */
export const word = (t, key) => t(key, ADVENTURE_WORDS[key] || "");

/** A server line ({ key, params, text }) in the learner's language (a camera game's name too). */
export function line(t, msg) {
  if (!msg) return "";
  const p = { ...(msg.params || {}) };
  if (p.game && p.gameName) p.gameName = t(`ar.games.${p.game}.title`, { defaultValue: p.gameName });
  return msgText(t, { ...msg, params: p });
}

/** The language a server line is really said in (its key may not be translated yet). */
export const lineLang = (i18n, msg) => langOfKey(i18n, msg?.key);
