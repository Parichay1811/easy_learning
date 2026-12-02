// A question in another language. The lessons are in English (4,308 packs,
// not translated); the site is in fourteen languages. A child who asks in
// German ("erkläre mir Kreise") used to hear "Sorry, I didn't catch that.",
// in English. Now, when the site is in another language and the router
// found nothing for the question, the child gets one kind line in the site's
// language: the lessons are in English for now, so ask in English, or tap
// one of these topics, with a few topics to tap from the child's subject.
//
// Cheap on purpose: no model, no network. The request says which language
// the site is in (lang); the question is taken to be in that language when it
// does not look English (letters English has no use for, or mostly words not
// in the English word list). A question in English that the lessons do not
// cover is still a missing lesson, and goes on the team's list as before.
//
// The words are the frame's own strings table (public/i18n/<lang>.json, the
// same files the page uses), "language.*" keys, falling back to English
// (en.json) until a translator has done all of them. The plan goes out
// through the router's emit, so lib/safety.mjs guardOutput checks it like
// any other answer.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dictionary } from './converse.mjs';
import { findTopic } from './packs.mjs';

export const STRINGS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'i18n');
const KEYS = ['language.title', 'language.say', 'language.hint'];

/** "de-DE", "pt_BR" -> "de"; anything that is not a language code -> null (never a path). */
export function langCode(value) {
  const m = /^\s*([a-z]{2,3})(?:[-_][a-z0-9-]+)?\s*$/i.exec(String(value ?? ''));
  return m ? m[1].toLowerCase() : null;
}

// One language's table, read again only when its file changes (a translator added it).
const tables = new Map();
function table(dir, code) {
  const file = path.join(dir, `${code}.json`);
  let stamp = 0;
  try { stamp = fs.statSync(file).mtimeMs; } catch { return {}; }
  const had = tables.get(file);
  if (had?.stamp === stamp) return had.data;
  let data = {};
  try { data = JSON.parse(fs.readFileSync(file, 'utf8')) || {}; } catch (e) { console.warn(`ai-assistant strings ${file}: ${e.message}`); }
  tables.set(file, { stamp, data });
  return data;
}

/**
 * The reply's words in `lang` when every one of them is translated, else in
 * English (never half and half): { lang, title, say, hint }.
 */
export function replyWords(lang, dir = STRINGS_DIR) {
  const code = langCode(lang) || 'en';
  const own = code === 'en' ? {} : table(dir, code);
  const whole = code !== 'en' && KEYS.every((k) => typeof own[k] === 'string' && own[k].trim());
  const words = whole ? own : table(dir, 'en');
  return { lang: whole ? code : 'en', title: words['language.title'], say: words['language.say'], hint: words['language.hint'] };
}

// The little English words almost every English question has.
const COMMON = new Set("a an the of to in on at and or is are was were be do does did how what why when where who which can could i me my you your it its about tell teach learn explain show please for with from this that there their they them we us our he she his her not no yes don't doesn't isn't can't won't i'm it's what's how's let's".split(' '));

/**
 * Whether a question reads as English: no letters English does not use, and
 * most of its words in the English word list (or, without one, enough of
 * the little words every English question has).
 */
export function looksEnglish(text) {
  const raw = String(text || '').replace(/[’‘]/g, "'");
  const letters = raw.match(/\p{L}/gu) || [];
  if (letters.some((c) => !/[a-z]/i.test(c))) return false;
  const words = (raw.toLowerCase().match(/[a-z']+/g) || []).map((w) => w.replace(/^'+|'+$/g, '')).filter((w) => w.length > 1 || w === 'a' || w === 'i');
  if (!words.length) return true; // numbers and signs: for the sums, not a language
  const dict = dictionary();
  if (!dict.size) return words.filter((w) => COMMON.has(w)).length / words.length >= 0.34;
  const known = words.filter((w) => COMMON.has(w) || dict.has(w) || dict.has(w.replace(/'s$/, '')) || dict.has(w.replace(/(e?s|ed|ing)$/, ''))).length;
  return known / words.length >= 0.75;
}

/** The site is in another language and the question is not English. */
export const isOtherLanguage = (lang, text) => (langCode(lang) || 'en') !== 'en' && !looksEnglish(text);

// A topic to tap: a lesson whose title, asked as a question, opens that lesson.
const opens = (pack, packs) => findTopic(String(pack.title).toLowerCase(), packs)?.title?.toLowerCase() === String(pack.title).toLowerCase();
const domainOf = (p) => p.id.split('-')[0];
// With no lesson open: the subjects for young children first (For Kids, How
// Nature Works, Space, Body and Animals, Mathematics), primary-school
// lessons (factory/build-packs.mjs LEVELS) and reviewed ones before the rest.
const START = ['KIDS', 'HOWN', 'SPACE', 'BODA', 'MATH'];
const PRIMARY = new Set(['EY', 'P1', 'P2']);
const startRank = (p) => {
  const i = START.indexOf(domainOf(p));
  return (i < 0 ? START.length : i) * 4 + ((p.levels || []).some((l) => PRIMARY.has(l)) ? 0 : 2) + (p.status === 'reviewed' ? 0 : 1);
};

/**
 * A few lessons to tap: the one the question came closest to (near: pack
 * ids), then the child's subject (the lesson on the board: its group, else
 * its subject area), else one from each of several subjects, those for young
 * children first.
 */
export function topicsToTap(packs, { context = {}, near = [], n = 5 } = {}) {
  const out = [];
  const seen = new Set();
  const add = (p) => {
    if (!p?.title || out.length >= n) return;
    const key = p.title.toLowerCase();
    if (seen.has(key) || !opens(p, packs)) return;
    seen.add(key);
    out.push(p);
  };
  for (const id of near) add(packs.get(id));
  const here = context.topic ? packs.get(context.topic) : null;
  if (here) {
    const mine = [...packs.values()].filter((p) => p.id !== here.id && domainOf(p) === domainOf(here)).sort((a, b) => (a.status === 'reviewed' ? 0 : 1) - (b.status === 'reviewed' ? 0 : 1));
    for (const p of mine) if (here.group && p.group === here.group) add(p);
    for (const p of mine) add(p);
  }
  const domains = new Set(out.map(domainOf));
  for (const p of [...packs.values()].sort((a, b) => startRank(a) - startRank(b))) {
    if (out.length >= n) break;
    const d = domainOf(p);
    if (domains.has(d) || !p.examples?.length) continue;
    const before = out.length;
    add(p);
    if (out.length > before) domains.add(d);
  }
  return out;
}

/**
 * The reply: said and written in the site's language when translated,
 * with lesson topics to tap. open: each topic's label -> its lesson, so a
 * tap opens it straight away (app.js), whatever language the page is in.
 */
export function languagePlan(lang, { packs, context = {}, near = [], dir } = {}) {
  const words = replyWords(lang, dir);
  const topics = topicsToTap(packs, { context, near });
  return {
    kind: 'talk', lang: words.lang, title: words.title, context: { offer: null },
    open: Object.fromEntries(topics.map((p) => [p.title, p.id])),
    steps: [{
      say: words.say,
      draw: [{ op: 'clear' }, { op: 'title', text: words.title }, { op: 'text', text: words.hint, color: 'muted' }, ...(topics.length ? [{ op: 'chips', items: topics.map((p) => p.title) }] : [])],
    }],
  };
}
