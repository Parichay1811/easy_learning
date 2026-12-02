// The frame's own words in the site's language. The lessons stay in English
// (4,308 packs); everything around them, the buttons, labels, hints, the
// teacher's fixed lines, follows the language the site is shown in.
//
// Where the language comes from, first found wins:
//   1. ?lang=de on the frame's address (client/src/pages/AITeacher.jsx sets it),
//   2. a { type: "learnigo:lang", lang } message from the page around the frame
//      when the site's language changes while it is open (app.js listens),
//   3. the site's own choice, i18nextLng in this origin's localStorage,
//   4. English.
//
// The words: public/i18n/<lang>.json, flat { "key": "words" }, {name} for a
// value put in. en.json has every key and is the source for translators; a
// language file may have only some of them. A key missing there is looked
// for in the site's own translation (/locales/<lang>/translation.json, read,
// never copied) when the site already says the same thing (SITE_KEYS), and
// otherwise shown in English, marked lang="en" so a screen reader says it in
// English. Subject names from the lesson packs use the site's names for the
// same subjects (SUBJECT_KEYS) and stay as they are otherwise.
//
// Pure functions and module state only: nothing runs on import, so the
// picker's helpers can be checked in Node (useTables).

const BASE = "/ai-assistant/i18n/";

// The site already has these words, translated into every language it offers.
export const SITE_KEYS = {
  "page.tag": "aiTeacher.title",
  "hero.notPerson": "aiTeacher.notPerson",
  "off.signIn": "aiTeacher.off.signIn",
  "off.noGrownUp": "aiTeacher.off.noGrownUp",
  "off.grownUp": "aiTeacher.off.grownUp",
  "menu.games": "navbar.games",
};

// A lesson pack's subject -> the site's name for the same subject.
export const SUBJECT_KEYS = {
  Mathematics: "subjectPage.maths.label",
  Space: "shorts.theme.space",
  Nature: "shorts.theme.nature",
  "Learning Support": "footer.learningSupport",
  Writing: "journey.module.write",
};

/** "de-DE", "pt_BR", " DE " -> "de"; anything that is not a language code -> null. */
export function langCode(value) {
  const m = /^\s*([a-z]{2,3})(?:[-_][a-z0-9-]+)?\s*$/i.exec(String(value ?? ""));
  return m ? m[1].toLowerCase() : null;
}

/** The language to start in: ?lang=, else the site's stored choice, else English. */
export function detectLang({ search = "", stored = null } = {}) {
  let fromUrl = null;
  try {
    fromUrl = new URLSearchParams(search).get("lang");
  } catch {
    /* no address to read */
  }
  return langCode(fromUrl) || langCode(stored) || "en";
}

// What is loaded: the language asked for, its own words, English, the site's words.
let lang = "en";
let own = {};
let english = {};
let site = {};
const listeners = new Set();

const get = (o, path) => path.split(".").reduce((a, k) => (a && typeof a === "object" ? a[k] : undefined), o);
const fill = (text, vars) =>
  vars ? text.replace(/\{(\w+)\}/g, (m, k) => (vars[k] == null ? m : String(vars[k]))) : text;

// The words for a key and the language they are in.
function lookup(key) {
  if (lang !== "en") {
    if (typeof own[key] === "string" && own[key].trim()) return [own[key], lang];
    const s = SITE_KEYS[key] && get(site, SITE_KEYS[key]);
    if (typeof s === "string" && s.trim()) return [s, lang];
  }
  if (typeof english[key] === "string") return [english[key], "en"];
  return [key, "en"];
}

/** The words for `key` in the current language (English when it has none), with {name}s filled. */
export function t(key, vars) {
  return fill(lookup(key)[0], vars);
}
/** The language `t(key)` is in: the current one, or "en" when it fell back. */
export function langOf(key) {
  return lookup(key)[1];
}
/** The current language (what the site is shown in, not always what every word is in). */
export function currentLang() {
  return lang;
}

/** A count: key_one / key_other (and key_few, key_many... where the language has them), {n} filled. */
export function plural(key, n, vars = {}) {
  let form = "other";
  try {
    form = new Intl.PluralRules(lang).select(n);
  } catch {
    /* an unknown language: "other" */
  }
  const k = lookup(`${key}_${form}`)[0] !== `${key}_${form}` ? `${key}_${form}` : `${key}_${n === 1 ? "one" : "other"}`;
  return t(k, { n, ...vars });
}

/** A lesson pack's subject name in the current language, when the site has a name for it. */
export function subjectName(name) {
  const key = SUBJECT_KEYS[String(name || "").trim()];
  const s = key && lang !== "en" ? get(site, key) : null;
  return typeof s === "string" && s.trim() ? s : name;
}

/** Tables in hand (tests, or after loading): { en, own, site }. */
export function useTables(code, { en = english, own: mine = {}, site: theirs = {} } = {}) {
  lang = langCode(code) || "en";
  english = en || {};
  own = lang === "en" ? {} : mine || {};
  site = lang === "en" ? {} : theirs || {};
  for (const fn of listeners) fn(lang);
}

/** Called after the words change (a language loaded, the site's words arrived). */
export function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// A JSON file of this origin, or null (a missing file may come back as the
// site's HTML page: that is not words either).
async function json(url, ms = 4000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal });
    if (!r.ok || !/json/i.test(r.headers.get("content-type") || "")) return null;
    const data = await r.json();
    return data && typeof data === "object" ? data : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

let loading = 0;
/**
 * Loads a language: English and its own file first (the page waits for
 * these, they are small), then the site's words in the background (large,
 * and the browser has them already from the site), redrawing when they come.
 */
export async function loadLang(code) {
  const want = langCode(code) || "en";
  const mine = ++loading;
  const [en, ownTable] = await Promise.all([
    Object.keys(english).length ? english : json(`${BASE}en.json`),
    want === "en" ? {} : json(`${BASE}${want}.json`),
  ]);
  if (mine !== loading) return lang;
  useTables(want, { en: en || english, own: ownTable || {} });
  if (want !== "en")
    json(`/locales/${want}/translation.json`, 10000).then((s) => {
      if (s && mine === loading) useTables(want, { en: english, own: ownTable || {}, site: s });
    });
  return want;
}

/**
 * The page's own words in index.html: data-i18n="key" is the element's text,
 * data-i18n-attr="placeholder:key; aria-label:key2" its attributes. An
 * element whose words fell back to English says so (lang="en").
 */
export function applyDom(root = document) {
  if (root.documentElement) root.documentElement.lang = lang;
  for (const node of root.querySelectorAll("[data-i18n]")) setText(node, node.dataset.i18n);
  for (const node of root.querySelectorAll("[data-i18n-attr]"))
    for (const pair of node.dataset.i18nAttr.split(";")) {
      const [attr, key] = pair.split(":").map((s) => s.trim());
      if (attr && key) node.setAttribute(attr, t(key));
    }
}

/** An element's text from a key, marked lang="en" when it is the English fallback. */
export function setText(node, key, vars) {
  if (!node) return;
  node.textContent = t(key, vars);
  markLang(node, langOf(key));
}
/** Marks an element as being in `code` when that is not the page's language. */
export function markLang(node, code) {
  if (!node) return;
  if (code && code !== lang) node.setAttribute("lang", code);
  else node.removeAttribute("lang");
}
