// "Pick a topic": the list under the subject card. A child who cannot spell a
// topic yet can browse instead of typing: the subjects as big rows (GET
// /catalog, those for young children first), then the topics of the one
// picked (GET /catalog?area=), with a row back. With a lesson open it shows
// the topics like it, as before, and a row to browse them all.
//
// The search box on top finds a topic from a few letters: every topic the
// lessons cover is loaded once when the list first opens (GET /catalog?all=1),
// so each letter typed narrows the list at once, grouped by subject, without
// asking the server again. Nothing found: one row asks the teacher instead.
//
// It is a button that opens a search box and a list of buttons, so Tab and
// Enter work as on any page; the arrow keys, Home and End move along the rows
// as well, Enter in the box opens the first topic found, and Escape empties
// the box, then closes the list and returns to the button.
//
// Its words are the site's language (i18n.js); the topics' titles are the
// lessons' own (English), and the subjects have the site's names for them
// where it has one (the subject's English name stays its key for the API).
import { t, plural, subjectName, currentLang } from "./i18n.js";

// Who a topic is for, from its levels (factory/build-packs.mjs LEVELS).
const AGES = { EY: [4, 5], P1: [6, 7], P2: [8, 10], L: [11, 14], M: [14, 16], U: [16, 18], E: [16, 18] };
/** ["EY", "P1"] -> "Ages 4–7"; with university or adult levels "Ages 16+". "" when unknown. */
export function ageLabel(levels = []) {
  const spans = levels.map((l) => AGES[l]).filter(Boolean);
  const older = levels.includes("H") || levels.includes("PRO");
  if (!spans.length) return levels.includes("H") ? t("picker.university") : levels.includes("PRO") ? t("picker.adults") : "";
  const from = Math.min(...spans.map((s) => s[0]));
  const to = Math.max(...spans.map((s) => s[1]));
  return older || to >= 18 ? t("picker.agesFrom", { from }) : t("picker.agesRange", { from, to });
}
/** "139 topics · Ages 4–10" under a subject's name. */
export function areaLine(area) {
  const ages = ageLabel(area.levels);
  return `${plural("picker.count", area.count)}${ages ? ` · ${ages}` : ""}`;
}

// ── Finding a topic from what is typed (pure, checked in Node) ─────────────
/** Lower case, no accents, words only: "Earth's Crust!" -> "earth s crust". */
export const foldText = (s) =>
  String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
// "volcanos" finds "volcanoes", "butterflies" finds "butterfly".
const stem = (w) => (w.length > 4 ? w.replace(/ies$/, "y").replace(/e?s$/, "") : w);
// The little words of a question ("how do plants grow"): left out of the search.
const LITTLE = new Set("a an the of to in on at and or is are was were be do does did how what why when where who which can could i me my you your it its about tell teach learn explain show please for with from".split(" "));
// Letters to change, add or drop to turn a into b, giving up past `max`.
function edits(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let low = i;
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      low = Math.min(low, row[j]);
    }
    if (low > max) return max + 1;
    prev = row;
  }
  return prev[b.length];
}

/**
 * The topic list from GET /catalog?all=1, ready to search: [{ id, title,
 * levels, area, rank, words, areaWords }], rank being the subject's place.
 */
export function buildIndex(data) {
  const out = [];
  (data?.areas || []).forEach((a, rank) => {
    const areaWords = foldText(a.name).split(" ");
    for (const [id, title, levels = ""] of a.topics || []) {
      const folded = foldText(title);
      out.push({ id, title, levels: levels ? levels.split(" ") : [], area: a.name, rank, folded, words: folded.split(" "), areaWords });
    }
  });
  return out;
}

// How well one typed word fits a title: 3 a whole word, 2 the start of one
// (or of its stem), 1 inside one; with `fuzzy`, 1 for a word with the same
// first letter and one or two letters off (a child's spelling). 0: it does not fit.
function fit(q, words, fuzzy) {
  const sq = stem(q);
  let best = 0;
  for (const w of words) {
    if (w === q || (sq !== q && w === sq)) return 3;
    if (w.startsWith(q) || (sq !== q && w.startsWith(sq))) best = Math.max(best, 2);
    else if (q.length >= 3 && w.includes(q)) best = Math.max(best, 1);
    else if (fuzzy && q.length >= 4 && best < 1 && w[0] === q[0]) {
      const max = q.length >= 7 ? 2 : 1;
      if (edits(q, w.slice(0, q.length), max) <= max || edits(q, w, max) <= max) best = 1;
    }
  }
  return best;
}

/**
 * The topics that fit what was typed, the best first, grouped by subject:
 * { total, fuzzy, areas: [{ name, topics: [{ id, title, levels }] }] }, at most
 * `limit` topics in all (total counts every one that fits). Every typed word
 * (but the little ones of a question) must fit the title, or more weakly the
 * subject's name. Nothing fits: the same search forgiving a letter or two,
 * then the topics that fit most of the words (`fuzzy` true for both).
 */
export function searchIndex(index, query, { limit = 60 } = {}) {
  const q = foldText(query);
  if (!q) return { total: 0, fuzzy: false, areas: [] };
  const words = q.split(" ");
  const qs = words.filter((w) => !LITTLE.has(w)).length ? words.filter((w) => !LITTLE.has(w)) : words;
  // need: how many of the words must fit (all of them, or for the last try at least one).
  const run = (fuzzy, need = qs.length) => {
    const hits = [];
    for (const t of index) {
      let score = 0;
      let fits = 0;
      for (let k = 0; k < qs.length; k++) {
        const s = fit(qs[k], t.words, fuzzy) || (t.areaWords.some((a) => a.startsWith(qs[k])) ? 0.5 : 0);
        if (s) {
          fits++;
          score += s;
        } else if (fits + qs.length - k - 1 < need) break; // too few words left to reach `need`
      }
      if (fits < need || !score) continue;
      if (t.folded === q) score += 4;
      else if (t.folded.startsWith(q)) score += 2;
      hits.push({ t, score: score + fits * 3 });
    }
    return hits;
  };
  let fuzzy = false;
  let hits = run(false);
  if (!hits.length) {
    fuzzy = true;
    hits = run(true);
    if (!hits.length && qs.length > 1) hits = run(true, 1);
  }
  hits.sort((a, b) => b.score - a.score || a.t.rank - b.t.rank || a.t.title.length - b.t.title.length || a.t.title.localeCompare(b.t.title));
  const areas = [];
  const byName = new Map();
  for (const { t } of hits.slice(0, limit)) {
    let a = byName.get(t.area);
    if (!a) {
      areas.push((a = { name: t.area, topics: [] }));
      byName.set(t.area, a);
    }
    a.topics.push({ id: t.id, title: t.title, levels: t.levels });
  }
  return { total: hits.length, fuzzy, areas };
}

// ── The picker on the page ────────────────────────────────────────────────
const API = "/api/ai-assistant/catalog";
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
};
// A picture or arrow beside a row's words: not read out.
const deco = (className, textContent) => {
  const node = el("span", { className, textContent });
  node.setAttribute("aria-hidden", "true");
  return node;
};
// A title with the start of each word that was typed in bold.
function marked(title, query) {
  const qs = foldText(query).split(" ").filter(Boolean);
  const out = el("span", { className: "pk-title" });
  for (const part of title.split(/(\s+)/)) {
    const lower = part.toLowerCase();
    const n = Math.max(0, ...qs.filter((q) => lower.startsWith(q)).map((q) => q.length));
    if (n) out.append(el("b", { textContent: part.slice(0, n) }), part.slice(n));
    else out.append(part);
  }
  return out;
}
// A finger has no hover and opening a list should not pop up the keyboard.
const COARSE = typeof matchMedia === "function" ? matchMedia("(pointer: coarse)") : { matches: false };

/**
 * button: the subject card. panel: what it opens (the search box and the
 * list). search: the search box. list: the <ul> of rows. status: a polite
 * live region for "12 topics found". iconFor(name): an emoji for a subject.
 * onPick(id, title): open that lesson. onAsk(text): ask the teacher it.
 */
export function createTopicPicker({ button, panel, search, list, status, iconFor = () => "✨", onPick, onAsk = () => {} }) {
  let related = []; // topics like the open lesson
  let view = null; // null: the related topics, or the subjects when there are none; "areas"; { area }
  let areas = null; // a promise of the subjects, asked for once
  const topics = new Map(); // a subject's name -> a promise of its groups
  let index = null; // a promise of every topic, ready to search (buildIndex), asked for once
  let seq = 0; // only the newest view is drawn
  const json = async (url) => {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`catalog ${r.status}`);
    return r.json();
  };
  const loadIndex = () => (index ||= json(`${API}?all=1`).then(buildIndex).catch((e) => {
    index = null;
    throw e;
  }));
  const query = () => search.value.trim();

  const note = (text, cls = "empty") => el("li", { className: cls, textContent: text });
  // The lessons' own words (titles, groups) are English: said so, on a page in another language.
  const english = (node, yes = true) => {
    if (yes && currentLang() !== "en") node.setAttribute("lang", "en");
    return node;
  };
  function rowButton(cls, onClick, ...kids) {
    const b = el("button", { type: "button", className: cls }, ...kids);
    b.addEventListener("click", onClick);
    return el("li", {}, b);
  }
  const pick = (t) => {
    toggle(false);
    search.value = "";
    onPick(t.id, t.title);
  };
  const topicRow = (topic, typed = "") => {
    const title = typed ? marked(topic.title, typed) : el("span", { className: "pk-title", textContent: topic.title });
    english(title);
    const kids = [title];
    const ages = ageLabel(topic.levels);
    if (ages) kids.push(el("span", { className: "pk-ages", textContent: ages }));
    return rowButton("pk-topic", () => pick(topic), ...kids);
  };
  // A subject's name: the site's own when it has one, else the lessons' (English).
  const subject = (tag, name, props = {}) => {
    const shown = subjectName(name);
    const node = el(tag, { ...props, textContent: shown });
    if (shown === name) english(node);
    return node;
  };
  // After a tap on a row the row is gone: the first row of the new list takes the focus.
  function show(label, rows, focus) {
    list.setAttribute("aria-label", label);
    list.replaceChildren(...rows);
    list.scrollTop = 0;
    if (focus) (list.querySelector("button") || search).focus();
  }
  const failed = (again) => [
    note(t("picker.failed")),
    rowButton("pk-back", again, t("picker.tryAgain")),
  ];
  const askRow = (typed) =>
    rowButton("pk-ask", () => {
      toggle(false);
      search.value = "";
      onAsk(typed);
    }, deco("pk-icon", "💬"), el("span", { className: "pk-text" }, el("b", { textContent: t("picker.ask", { typed }) })));

  async function showAreas(focus) {
    view = "areas";
    const mine = ++seq;
    const back = related.length ? [rowButton("pk-back", () => showRelated(true), t("picker.backRelated"))] : [];
    if (!areas) show(t("picker.subjects"), [...back, note(t("picker.finding"))], focus);
    areas ||= json(API);
    let data;
    try {
      data = await areas;
    } catch {
      areas = null;
      if (mine === seq) show(t("picker.subjects"), [...back, ...failed(() => showAreas(true))], focus);
      return;
    }
    if (mine !== seq) return;
    show(t("picker.subjects"), [
      ...back,
      note(t("picker.pickSubject"), "pk-head"),
      ...data.areas.map((a) =>
        rowButton(
          "pk-area",
          () => showArea(a.name, true),
          deco("pk-icon", iconFor(a.name)),
          el("span", { className: "pk-text" }, subject("b", a.name), el("small", { textContent: areaLine(a) })),
          deco("pk-go", "›"),
        ),
      ),
    ], focus);
  }

  async function showArea(name, focus) {
    view = { area: name };
    const mine = ++seq;
    const back = rowButton("pk-back", () => showAreas(true), t("picker.backSubjects"));
    const label = () => t("picker.topicsIn", { name: subjectName(name) });
    const head = () => english(note(subjectName(name), "pk-head"), subjectName(name) === name);
    if (!topics.has(name)) show(label(), [back, head(), note(t("picker.finding"))], focus);
    if (!topics.has(name)) topics.set(name, json(`${API}?area=${encodeURIComponent(name)}`));
    let data;
    try {
      data = await topics.get(name);
    } catch {
      topics.delete(name);
      if (mine === seq) show(label(), [back, ...failed(() => showArea(name, true))], focus);
      return;
    }
    if (mine !== seq) return;
    const many = data.groups.length > 1;
    show(label(), [
      back,
      head(),
      ...data.groups.flatMap((g) => [...(many && g.name ? [english(note(g.name, "pk-group"))] : []), ...g.topics.map((topic) => topicRow(topic))]),
    ], focus);
  }

  function showRelated(focus) {
    view = null;
    seq++;
    show(t("picker.related"), [
      rowButton("pk-browse", () => showAreas(true), deco("pk-icon", "🧭"), el("span", { className: "pk-text" }, el("b", { textContent: t("picker.browse") }))),
      note(t("picker.moreLikeThis"), "pk-head"),
      ...related.map((topic) => topicRow(topic)),
    ], focus);
  }

  // What was typed, as the topics that fit it under their subjects.
  async function showFound(focus = false) {
    const typed = query();
    const mine = ++seq;
    let all = null;
    try {
      const ready = loadIndex();
      if (!(await Promise.race([ready, null]))) show(t("picker.found"), [note(t("picker.finding"))], false);
      all = await ready;
    } catch {
      if (mine === seq) show(t("picker.found"), [...failed(() => showFound(true)), askRow(typed)], focus);
      return;
    }
    if (mine !== seq) return;
    const found = searchIndex(all, typed);
    status.textContent = found.total ? plural("picker.foundCount", found.total) : t("picker.noneFound");
    if (!found.total) {
      show(t("picker.found"), [note(t("picker.noneCalled", { typed })), askRow(typed)], focus);
      return;
    }
    const shown = found.areas.reduce((n, a) => n + a.topics.length, 0);
    show(t("picker.found"), [
      ...(found.fuzzy ? [note(t("picker.didYouMean"), "pk-head")] : []),
      ...found.areas.flatMap((a) => [
        el("li", { className: "pk-subject" }, deco("pk-icon", iconFor(a.name)), subject("span", a.name)),
        ...a.topics.map((topic) => topicRow(topic, found.fuzzy ? "" : typed)),
      ]),
      ...(found.total > shown ? [note(t("picker.shownOf", { shown, total: found.total }))] : []),
    ], focus);
  }

  // Draws the view it is on: the topics found for what is typed, the related
  // topics, the subjects or one subject's topics.
  function draw(focus = false) {
    if (query()) showFound(focus);
    else if (view?.area) showArea(view.area, focus);
    else if (view === "areas" || !related.length) showAreas(focus);
    else showRelated(focus);
  }
  function toggle(open = panel.hidden, { typing = false } = {}) {
    if (open === !panel.hidden) return;
    panel.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    if (!open) return;
    draw();
    // Every topic, ready for the first letter typed.
    loadIndex().catch(() => {});
    if (typing) search.focus();
  }

  // A keyboard, or a mouse: straight into the search box. A finger: the list
  // first, the box one tap away (no keyboard popping up over the list).
  button.addEventListener("click", (e) => toggle(undefined, { typing: e.detail === 0 || !COARSE.matches }));
  search.addEventListener("input", () => {
    if (query()) showFound();
    else {
      status.textContent = "";
      draw();
    }
  });
  document.addEventListener("pointerdown", (e) => {
    if (!panel.hidden && !button.parentElement.contains(e.target)) toggle(false);
  });
  button.parentElement.addEventListener("keydown", (e) => {
    const inBox = e.target === search;
    if (e.key === "Escape" && !panel.hidden) {
      // Empties the box first, then closes the list only: on the page Escape would stop the teacher.
      e.preventDefault();
      e.stopPropagation();
      if (inBox && search.value) {
        search.value = "";
        status.textContent = "";
        return draw();
      }
      toggle(false);
      return button.focus();
    }
    if (inBox && e.key === "Enter") {
      // The first topic found.
      e.preventDefault();
      return list.querySelector(".pk-topic")?.click();
    }
    // A letter typed on a row goes into the search box.
    if (!inBox && !panel.hidden && list.contains(e.target) && e.key.length === 1 && e.key !== " " && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.stopPropagation(); // not a quiz answer (A to D) on the page
      search.focus();
      return;
    }
    // In the box only Down leaves it: the other keys move the caret.
    const move = (inBox ? { ArrowDown: 1 } : { ArrowDown: 1, ArrowUp: -1, Home: "first", End: "last" })[e.key];
    if (!move) return;
    if (panel.hidden) {
      if (e.key !== "ArrowDown" || e.target !== button) return;
      toggle(true);
    }
    const rows = [...list.querySelectorAll("button")];
    e.preventDefault();
    if (!rows.length) return search.focus();
    const at = rows.indexOf(document.activeElement);
    // Up from the first row: back to the search box.
    if (move === -1 && at === 0) return search.focus();
    const next = move === "first" ? 0 : move === "last" ? rows.length - 1 : at < 0 ? (move > 0 ? 0 : rows.length - 1) : (at + move + rows.length) % rows.length;
    rows[next].focus();
  });

  return {
    toggle,
    /** The open lesson's own neighbours ([{ id, title }]); none for an answer from the web. */
    setRelated(next = []) {
      related = next;
      view = null;
      if (!panel.hidden && !query()) draw(list.contains(document.activeElement));
    },
  };
}
