// LOOP-003: the words of today's adventure. Every line a child sees or hears there (the
// server's words, the page's English defaults, the pending translations' English) is at
// most eight words a sentence, and none of them talks about losing, missing, streaks or
// anything broken. Plus: the camera games it names exist in the camera games' catalogue,
// and the pure rules (warm-up, main stop, tomorrow's pick, the week) hold with a fixed seed.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const cfg = require('../config/learning')
const adv = require('../services/learning/adventure')

const ROOT = path.join(__dirname, '..', '..')
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const BANNED = /\b(lose|loses|losing|lost|loser|miss|missed|misses|missing|streaks?|broke|broken|break)\b/i

// A placeholder ({{skillName}}) counts as one word; sentences end at . ! ? (or 。！？).
function longestSentence(text) {
  const plain = String(text).replace(/\{\{\w+\}\}/g, 'X')
  return Math.max(...plain.split(/[.!?。！？]+/).map((s) => s.trim().split(/\s+/).filter(Boolean).length))
}

function flatten(obj, prefix = '') {
  return Object.entries(obj).flatMap(([k, v]) => (v && typeof v === 'object' ? flatten(v, `${prefix}${k}.`) : [[`${prefix}${k}`, v]]))
}

// The page's own English: ADVENTURE_WORDS in components/adventure/words.js and the guide lines.
function clientWords() {
  const words = read('client/src/components/adventure/words.js')
  const block = words.slice(words.indexOf('ADVENTURE_WORDS = {'), words.indexOf('};', words.indexOf('ADVENTURE_WORDS = {')))
  const out = [...block.matchAll(/"([\w.]+)":\s*"([^"]*)"/g)].map((m) => [m[1], m[2]])
  for (const f of ['client/src/components/adventure/AdventureCard.jsx', 'client/src/components/RoundComplete/RoundComplete.jsx']) {
    for (const m of read(f).matchAll(/guide\("(home\.adventure|round\.adventure)",\s*"([^"]+)"/g)) out.push([`guide.${m[1]}`, m[2]])
  }
  for (const m of read('client/src/components/RoundComplete/RoundComplete.jsx').matchAll(/t\("(adventure\.[\w.]+)",\s*"([^"]+)"\)/g)) out.push([m[1], m[2]])
  return out
}

// The adventure's translations, now in the locale files (they were first written to
// client/i18n-pending/LOOP-003.json): every key under these roots, in all 14 languages.
const ADVENTURE_KEYS = ['learn.adventure.', 'adventure.', 'guide.home.adventure', 'guide.round.adventure']
const LOCALES = ['en', 'de', 'es', 'fr', 'id', 'it', 'ja', 'ko', 'nl', 'pt', 'ru', 'tr', 'vi', 'zh']
function nest(entries) {
  const out = {}
  for (const [k, v] of entries) {
    const parts = k.split('.')
    let node = out
    for (const part of parts.slice(0, -1)) node = node[part] ||= {}
    node[parts.at(-1)] = v
  }
  return out
}
const pending = () => Object.fromEntries(LOCALES.map((lang) => {
  const all = flatten(JSON.parse(read(`client/public/locales/${lang}/translation.json`)))
  return [lang, nest(all.filter(([k]) => ADVENTURE_KEYS.some((p) => k === p || k.startsWith(p))))]
}))

test('every word of the adventure is short and kind', () => {
  const all = [
    ...Object.entries(adv.WORDS).map(([k, v]) => [`server learn.adventure.${k}`, v]),
    ...clientWords().map(([k, v]) => [`client ${k}`, v]),
    ...flatten(pending().en).map(([k, v]) => [`pending ${k}`, v]),
  ]
  assert.ok(all.length > 60, `found ${all.length} lines`)
  assert.ok(clientWords().some(([k]) => k === 'guide.home.adventure'), 'the guide line is read')
  for (const [where, text] of all) {
    assert.ok(typeof text === 'string' && text.trim(), `${where} is empty`)
    assert.doesNotMatch(text, BANNED, `${where}: "${text}"`)
    assert.ok(longestSentence(text) <= 8, `${where} has a sentence over eight words: "${text}"`)
  }
})

test('no language talks about streaks or days missed', () => {
  // The translations too: no "streak" word in the languages a test can read simply.
  const words = { de: /serie|verpasst|verloren/i, es: /racha|perdid|falt/i, fr: /série|manqu|perdu/i, it: /serie|perso|mancat/i, nl: /reeks|gemist|verloren/i, pt: /sequência|perdid|falt/i }
  const p = pending()
  for (const [lang, re] of Object.entries(words)) {
    for (const [k, v] of flatten(p[lang])) assert.doesNotMatch(v, re, `${lang} ${k}: "${v}"`)
  }
})

test('the pending translations cover every key in all fourteen languages, placeholders kept', () => {
  const p = pending()
  const langs = ['en', 'de', 'es', 'fr', 'id', 'it', 'ja', 'ko', 'nl', 'pt', 'ru', 'tr', 'vi', 'zh']
  assert.deepEqual(Object.keys(p).sort(), [...langs].sort())
  const en = new Map(flatten(p.en))
  // The server's English is the pending English, word for word.
  for (const [k, v] of Object.entries(adv.WORDS)) assert.equal(en.get(`learn.adventure.${k}`), v, k)
  for (const [k, v] of clientWords()) assert.equal(en.get(k), v, k)
  for (const lang of langs) {
    const m = new Map(flatten(p[lang]))
    for (const [k, v] of en) {
      assert.ok(m.has(k), `${lang} has ${k}`)
      const holes = (s) => [...String(s).matchAll(/\{\{(\w+)\}\}/g)].map((x) => x[1]).sort()
      assert.deepEqual(holes(m.get(k)), holes(v), `${lang} ${k} keeps its placeholders`)
    }
  }
})

test('every camera game the adventure can offer is in the camera games catalogue', () => {
  const catalogue = read('client/src/ar/catalog/games.js')
  const ids = new Set([...catalogue.matchAll(/id: '([a-z0-9-]+)',\s*\n\s*group:/g)].map((m) => m[1]))
  assert.ok(ids.size > 30)
  const offered = new Set([...cfg.adventure.camera.flatMap(([, list]) => list), ...Object.values(cfg.adventure.cameraBySubject).flat()])
  for (const id of offered) {
    assert.ok(ids.has(id), `${id} is a camera game`)
    assert.ok(cfg.adventure.gameNames[id], `${id} has a name`)
  }
})

// ── the pure rules, with a fixed seed ──
const DAY = 86400000
const now = new Date('2026-12-02T10:00:00Z')
const index = {
  skills: new Map([
    ['maths.counting', { skill: 'maths.counting', subject: 'maths', modules: { read: 4 } }],
    ['maths.money', { skill: 'maths.money', subject: 'maths', modules: { read: 2 } }],
    ['english.rhyme', { skill: 'english.rhyme', subject: 'english', modules: { listen: 3 } }],
  ]),
  everyday: [],
}
const catalog = { name: (id) => ({ 'maths.counting': 'Counting', 'maths.money': 'Money', 'english.rhyme': 'Rhyme' }[id] || id) }

test('build: the due review warms up, the engine\'s first pick is the main stop, the camera game fits it', () => {
  const skills = [
    { skill: 'maths.counting', subject: 'maths', attempts: 5, mastery: 0.6, box: 2, due: new Date(now.getTime() - DAY) },
    { skill: 'english.rhyme', subject: 'english', attempts: 2, mastery: 0.2, box: 0, due: new Date(now.getTime() + DAY) },
  ]
  const nextItems = [
    { kind: 'review', action: { subject: 'maths', module: 'read', skill: 'maths.counting' } },
    { kind: 'next', action: { subject: 'maths', module: 'read', skill: 'maths.money' } },
    { kind: 'discovery', action: { mode: 'discovery' } },
  ]
  const a = adv.buildAdventure({ skills, index, catalog, nextItems, discovery: { available: true, answered: false }, now, today: '2026-12-02', seed: 's', id: 'aaaaaaaaaaaa' })
  const [w, m, c] = a.stops
  assert.deepEqual([w.kind, w.skill, w.size], ['review', 'maths.counting', cfg.adventure.warmupSize])
  assert.deepEqual([m.kind, m.skill], ['next', 'maths.money'], 'not the warm-up again')
  assert.deepEqual(c.options, [{ kind: 'camera', game: 'money-shop' }, { kind: 'discovery' }].map((o, i) => (i === 0 ? { ...o, game: c.options[0].game } : o)))
  assert.ok(['money-shop', 'coin-names'].includes(c.options[0].game))
  // The same seed: the same adventure.
  const again = adv.buildAdventure({ skills, index, catalog, nextItems, discovery: { available: true, answered: false }, now, today: '2026-12-02', seed: 's', id: 'aaaaaaaaaaaa' })
  assert.deepEqual(again, a)
  // The discovery done already today: one more round instead.
  const done = adv.buildAdventure({ skills, index, catalog, nextItems, discovery: { available: true, answered: true }, now, today: '2026-12-02', seed: 's' })
  assert.equal(done.stops[2].options[1].kind, 'round')
})

test('the end, tomorrow\'s two quests and the pick carried over', () => {
  const a = adv.buildAdventure({ index, catalog, nextItems: [], now, today: '2026-12-02', seed: 's', id: 'bbbbbbbbbbbb' })
  assert.equal(adv.markStop(a, 'warmup', null, now), false)
  assert.equal(adv.markStop(a, 'choice', 'tv', now), false)
  assert.equal(a.stops[2].chosen, null, 'only a known choice is kept')
  assert.equal(adv.markStop(a, 'main', null, now), true, 'the third stop finishes it')
  assert.equal(adv.markStop(a, 'main', null, now), false, 'once')
  const options = adv.tomorrowOptions({ nextItems: [], index, adventure: a })
  assert.deepEqual(options.map((o) => o.id), ['a', 'b'])
  a.tomorrow = { options, picked: 'b' }
  const quest = adv.pickedQuest(a)
  assert.equal(quest.id, undefined)
  const next = adv.buildAdventure({ index, catalog, nextItems: [], picked: quest, now: new Date(now.getTime() + DAY), today: '2026-12-03', seed: 's' })
  const m = next.stops[1]
  assert.deepEqual([m.kind, m.was, m.subject, m.module], ['picked', options[1].kind, options[1].subject, options[1].module])
  const v = adv.adventureView(a, { catalog, today: '2026-12-02' })
  assert.equal(v.say.text, 'Lovely choice. See you next time.')
  assert.equal(v.end.title.text, "That's a great place to stop.")
})

test('the week: Monday to Sunday, only days learned, a cheer from three', () => {
  const w = adv.weekView(new Set(['2026-11-30', '2026-12-02']), '2026-12-02')
  assert.deepEqual(w.days.map((d) => d.date), ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'])
  assert.deepEqual(w.days.map((d) => d.learned), [true, false, true, false, false, false, false])
  assert.equal(w.celebrate, false)
  const w3 = adv.weekView(new Set(['2026-11-30', '2026-12-01', '2026-12-02']), '2026-12-02')
  assert.deepEqual([w3.celebrate, w3.line.text], [true, 'Three learning days. Wonderful!'])
  const w5 = adv.weekView(new Set(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-04', '2026-12-05']), '2026-12-05')
  assert.equal(w5.line.text, '5 learning days this week!')
  // Last week's days are never shown or counted against this week.
  assert.equal(adv.weekView(new Set(['2026-11-24']), '2026-12-02').learned, 0)
})
