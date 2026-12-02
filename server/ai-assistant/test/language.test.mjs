// The AI Teacher in the site's language. The lessons are English; a child on
// the site in another language who asks in that language, and whom the
// lessons cannot answer, gets one kind line in their language (the lessons
// are in English for now: ask in English, or tap a topic), not "Sorry, I
// didn't catch that." It is a fixed line from the frame's strings table,
// checked on the way out like every answer, and no model or outside source
// is asked for it. The frame's own words (public/i18n/en.json) cover every
// string the page uses.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPacks, findTopic } from '../lib/packs.mjs';
import { loadScope, withinScope, answerSafely } from '../lib/child.mjs';
import { createSafety, NOT_A_PERSON } from '../lib/safety.mjs';
import { buildCards, createIndex } from '../lib/knowledge.mjs';
import { STRINGS_DIR, langCode, looksEnglish, replyWords, languagePlan, topicsToTap } from '../lib/language.mjs';
import { GREETING, NOT_HEARD, GO_AHEAD, STOPPED } from '../shared/lines.js';
import * as i18n from '../public/i18n.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(here, '..', 'public');
const packs = withinScope(loadPacks(path.join(here, '..', 'packs'), { drafts: true }), loadScope());
const safety = createSafety();
const EN = JSON.parse(fs.readFileSync(path.join(STRINGS_DIR, 'en.json'), 'utf8'));

// A translator's German for the reply (a test table: only English ships in public/i18n).
const DE = {
  'language.title': 'Meine Lektionen sind auf Englisch',
  'language.say': 'Meine Lektionen gibt es im Moment nur auf Englisch. Du kannst mich auf Englisch fragen oder auf eines dieser Themen tippen.',
  'language.hint': 'Frag auf Englisch oder tippe auf ein Thema:',
};
const strings = fs.mkdtempSync(path.join(os.tmpdir(), 'lt-i18n-'));
fs.writeFileSync(path.join(strings, 'en.json'), JSON.stringify(EN));
fs.writeFileSync(path.join(strings, 'de.json'), JSON.stringify(DE));
// Half done: the reply stays English rather than mixing the two.
fs.writeFileSync(path.join(strings, 'fr.json'), JSON.stringify({ 'language.title': 'Mes leçons sont en anglais' }));
test.after(() => fs.rmSync(strings, { recursive: true, force: true }));

// Sources a child's session must never ask: any use fails the test.
const trap = (name) => new Proxy({}, { get: (_, k) => (k === 'then' ? undefined : () => { throw new Error(`${name}.${String(k)} was asked`); }) });
const outside = () => ({ wiki: trap('wiki'), opendata: trap('opendata'), llm: trap('llm'), fast: trap('fast'), videos: trap('videos') });

async function ask(text, { lang, kb = null, context = {}, child = true, ...sources } = {}) {
  const events = [];
  const todo = [];
  const result = await answerSafely(text, {
    safety, child, packs, kb, lang, strings, context, seed: 1, ...outside(), ...sources,
    emit: (e) => events.push(e), onTodo: (q) => todo.push(q),
  });
  return { result, events, plans: events.filter((e) => e.type === 'plan'), todo };
}

test('a German question gets the kind line in German, with topics to tap (QA: "erkläre mir Kreise")', async () => {
  for (const q of ['erkläre mir Kreise', 'Was ist Photosynthese?', 'wie funktioniert ein Vulkan', 'warum ist der Himmel blau']) {
    const { result, events, plans, todo } = await ask(q, { lang: 'de' });
    assert.equal(plans.length, 1, q);
    const [plan] = plans;
    assert.equal(result.tier, 'talk', q);
    assert.equal(plan.lang, 'de', q);
    assert.equal(plan.title, DE['language.title']);
    assert.equal(plan.steps.length, 1);
    assert.equal(plan.steps[0].say, DE['language.say']);
    assert.ok(plan.steps[0].draw.some((d) => d.op === 'text' && d.text === DE['language.hint']));
    assert.doesNotMatch(JSON.stringify(plan), /didn't catch that|Sorry/, q);
    const chips = plan.steps[0].draw.find((d) => d.op === 'chips')?.items || [];
    assert.ok(chips.length >= 3 && chips.length <= 5, `${q}: ${chips.length} topics`);
    // Each topic opens its lesson when tapped (plan.open), and its title names that lesson.
    for (const title of chips) {
      assert.equal(packs.get(plan.open[title])?.title, title);
      assert.equal(findTopic(title.toLowerCase(), packs)?.title, title, `"${title}" does not name its lesson`);
    }
    // Not a missing lesson: nothing for the team's list, and no English "let me think" first.
    assert.deepEqual(todo, [], q);
    assert.deepEqual(events.map((e) => e.type), ['plan'], q);
  }
});

test('the line passes the safety check on the way out, in every language it is written in', async () => {
  // Through guardOutput: not replaced by the fixed safety line.
  const { result, plans } = await ask('erkläre mir Kreise', { lang: 'de' });
  assert.notEqual(result.tier, 'safety');
  assert.notEqual(plans[0].kind, 'safety');
  // And each language's words on their own (the shipped tables and the test's German).
  const tables = [EN, DE, ...fs.readdirSync(STRINGS_DIR).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(STRINGS_DIR, f), 'utf8')))];
  for (const words of tables)
    for (const k of ['language.title', 'language.say', 'language.hint'])
      if (words[k]) assert.equal(await safety.check(words[k], 'out'), null, `${k}: ${words[k]}`);
});

test('no model and no outside source is asked, in a child\'s session and out of one', async () => {
  // The child's session: the traps above would throw. Out of one, the line
  // still comes without asking (the language is told, not guessed).
  for (const child of [true, false]) {
    const events = [];
    const tier = await answerSafely('erkläre mir Kreise', { safety, child, packs, kb: null, lang: 'de', strings, emit: (e) => events.push(e), seed: 1 });
    assert.equal(tier.tier, 'talk');
    assert.equal(events.filter((e) => e.type === 'plan')[0].lang, 'de');
  }
  // With the knowledge base (word search, as on a small server): the same line, before any English "Do you mean…?".
  const kb = createIndex(buildCards(packs));
  const { plans } = await ask('Was ist ein Kreis und wie berechnet man die Fläche?', { lang: 'de', kb });
  assert.equal(plans.length, 1);
  assert.equal(plans[0].lang, 'de');
  assert.doesNotMatch(plans[0].title, /Do you mean/);
});

test('English until the line is translated, and never half and half', () => {
  // public/i18n has English only: German falls back to it.
  const shipped = replyWords('de');
  assert.equal(shipped.lang, 'en');
  assert.equal(shipped.say, EN['language.say']);
  assert.equal(replyWords('fr', strings).lang, 'en');
  assert.equal(replyWords('fr', strings).title, EN['language.title']);
  assert.equal(replyWords('de-AT', strings).lang, 'de');
  const plan = languagePlan('de', { packs });
  assert.equal(plan.lang, 'en');
  assert.equal(plan.steps[0].say, EN['language.say']);
});

test('only when the site is in another language and the question is not English', async () => {
  // The English site: as before.
  const en = await ask('erkläre mir Kreise', { lang: 'en' });
  assert.equal(en.plans[0].steps[0].say, NOT_HEARD);
  // An English question on the German site: its lesson.
  const lesson = await ask('tell me about volcanoes', { lang: 'de' });
  assert.equal(lesson.result.tier, 'packs');
  assert.equal(lesson.plans[0].lang, undefined);
  // A question in English with no lesson is still a missing lesson for the team.
  const miss = await ask('what is the history of the paperclip factory in my town', { lang: 'de', videos: null });
  assert.equal(miss.result.tier, 'miss');
  assert.equal(miss.todo.length, 1);
  for (const q of ['what is photosynthesis?', "why don't penguins fly", '12 x 7', 'Tell me about the Moon']) assert.ok(looksEnglish(q), q);
  for (const q of ['erkläre mir Kreise', 'was ist ein Vulkan', 'wie funktioniert ein vulkan', '¿qué es un volcán?', 'pourquoi le ciel est bleu', '为什么天空是蓝色的', 'почему небо голубое']) assert.ok(!looksEnglish(q), q);
});

test("the topics come from the child's subject when a lesson is open", () => {
  const open = [...packs.values()].find((p) => p.id.startsWith('SPACE-') && p.group);
  const topics = topicsToTap(packs, { context: { topic: open.id } });
  assert.ok(topics.length >= 3);
  assert.ok(topics.every((p) => p.id.split('-')[0] === 'SPACE' && p.id !== open.id), topics.map((p) => p.id).join());
  // The lesson the question came closest to comes first.
  const near = [...packs.values()].find((p) => p.id.startsWith('MATH-'));
  assert.equal(topicsToTap(packs, { near: [near.id] })[0].id, near.id);
});

test('the language is two or three letters, never a path', () => {
  assert.equal(langCode('de-DE'), 'de');
  assert.equal(langCode('pt_BR'), 'pt');
  assert.equal(langCode(' ZH '), 'zh');
  for (const bad of ['../en', 'de/../../x', '', null, 'english', 'd e']) assert.equal(langCode(bad), null, String(bad));
  assert.equal(replyWords('../../package').lang, 'en');
});

// ── The frame's own words (public/i18n/en.json, public/i18n.js) ────────────
const read = (f) => fs.readFileSync(path.join(PUBLIC, f), 'utf8');

test('every word the page uses has an English string, and every string is used', () => {
  const html = read('index.html');
  const used = new Set([
    ...[...html.matchAll(/data-i18n="([^"]+)"/g)].map((m) => m[1]),
    ...[...html.matchAll(/data-i18n-attr="([^"]+)"/g)].flatMap((m) => m[1].split(';').map((p) => p.split(':')[1].trim())),
  ]);
  for (const f of ['app.js', 'topic-picker.js', 'notes-panel.js']) {
    const src = read(f);
    for (const m of src.matchAll(/\b(?:t|setText\([^,]+,|langOf|sayLine|uiRows\([^)]*?)\(?\s*"((?:[a-z]+)\.[a-zA-Z0-9.]+)"/g)) used.add(m[1]);
    for (const m of src.matchAll(/"((?:status|sticky|thinking|off|greet|line|menu|controls|board|notes|picker|hero|subject|source|ask|page)\.[a-zA-Z0-9]+)"/g)) used.add(m[1]);
    for (const m of src.matchAll(/plural\("([^"]+)"/g)) {
      used.delete(m[1]); // a count's key is its forms
      for (const form of ['one', 'other']) used.add(`${m[1]}_${form}`);
    }
  }
  for (const k of ['language.title', 'language.say', 'language.hint']) used.add(k);
  const missing = [...used].filter((k) => !(k in EN));
  assert.deepEqual(missing, []);
  const unused = Object.keys(EN).filter((k) => !used.has(k));
  assert.deepEqual(unused, []);
  assert.ok(Object.keys(EN).length > 150, `${Object.keys(EN).length} strings`);
});

test("the teacher's spoken lines say what the server's do, and the other tables have only known keys", () => {
  assert.equal(EN['greet.say'], GREETING);
  assert.equal(EN['line.notHeard'], NOT_HEARD);
  assert.equal(EN['line.goAhead'], GO_AHEAD);
  assert.equal(EN['line.stopped'], STOPPED);
  assert.equal(EN['hero.notPerson'], NOT_A_PERSON);
  for (const f of fs.readdirSync(STRINGS_DIR).filter((x) => x.endsWith('.json') && x !== 'en.json')) {
    const words = JSON.parse(fs.readFileSync(path.join(STRINGS_DIR, f), 'utf8'));
    for (const [k, v] of Object.entries(words)) {
      assert.ok(k in EN, `${f}: ${k} is not in en.json`);
      const holes = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
      assert.equal(holes(v), holes(EN[k]), `${f}: ${k} has other {names} than English`);
    }
  }
});

test('the page falls back to the site\'s words, then English, and says which language it is in', () => {
  const site = { aiTeacher: { notPerson: 'Ich bin ein Computerprogramm, kein Mensch.', title: 'KI-Lehrerin' }, subjectPage: { maths: { label: 'Mathematik' } } };
  i18n.useTables('de-DE', { en: EN, own: { 'menu.notes': 'Notizen', 'picker.count_one': '{n} Thema', 'picker.count_other': '{n} Themen' }, site });
  assert.equal(i18n.currentLang(), 'de');
  assert.equal(i18n.t('menu.notes'), 'Notizen');
  assert.equal(i18n.langOf('menu.notes'), 'de');
  assert.equal(i18n.t('hero.notPerson'), site.aiTeacher.notPerson); // the site already says it
  assert.equal(i18n.t('page.tag'), 'KI-Lehrerin');
  assert.equal(i18n.t('menu.board'), 'Lesson Board'); // not translated yet
  assert.equal(i18n.langOf('menu.board'), 'en');
  assert.equal(i18n.t('board.pos', { n: 2, total: 5 }), 'Board 2 of 5');
  assert.equal(i18n.plural('picker.count', 1), '1 Thema');
  assert.equal(i18n.plural('picker.count', 139), '139 Themen');
  assert.equal(i18n.subjectName('Mathematics'), 'Mathematik');
  assert.equal(i18n.subjectName('School Explainers'), 'School Explainers');
  i18n.useTables('en', { en: EN, site });
  assert.equal(i18n.t('hero.notPerson'), EN['hero.notPerson']);
  assert.equal(i18n.subjectName('Mathematics'), 'Mathematics');
  assert.equal(i18n.detectLang({ search: '?lang=de' }), 'de');
  assert.equal(i18n.detectLang({ search: '', stored: 'fr-FR' }), 'fr');
  assert.equal(i18n.detectLang({ search: '?lang=../x', stored: null }), 'en');
});

test("the site's keys the page borrows exist in the site's English", () => {
  const site = JSON.parse(fs.readFileSync(path.join(here, '..', '..', '..', 'client', 'public', 'locales', 'en', 'translation.json'), 'utf8'));
  const get = (o, p) => p.split('.').reduce((a, k) => a?.[k], o);
  for (const [k, siteKey] of Object.entries(i18n.SITE_KEYS)) assert.equal(typeof get(site, siteKey), 'string', `${k} -> ${siteKey}`);
  for (const [name, siteKey] of Object.entries(i18n.SUBJECT_KEYS)) assert.equal(get(site, siteKey), name, `${name} -> ${siteKey}`);
});
