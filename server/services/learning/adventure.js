// Today's adventure (LOOP-003), pure; the operations are in actions.js. Home is the one place a learner starts. Three stops:
//
//   warmup  a short round of reviews that are due (spacing.js), else something they know
//           (the learner may choose its subject; the choice is kept: warmupSubject)
//   main    the engine's top recommendation (journey.nextFor), or the quest picked last time
//   choice  a camera game tied to that skill, or today's discovery
//
// Stored on LearnerProfile.adventure (store.saveAdventure). An unfinished adventure waits,
// however long; it never expires. When all three are done the learner hears "That's a great
// place to stop" and picks tomorrow's quest from two; it becomes the next main stop.
// The client reports a finished stop (POST /api/learn/adventure/stop): every stop link carries
// ?adventure=<id>.<stop>, and the end of a round, a discovery or a camera game sends it back.
//
// "Days you learned this week": seven dots, Monday to Sunday, that only ever fill. The view
// sends days learned and nothing else: no day is ever called missed, and nothing counts days in a row.
//
// Words: English here, keys learn.adventure.* (the client says them with
// t(key, { defaultValue: text, ...params }) and reads each one aloud). At most eight words a
// line, and never about losing, missing, streaks or anything broken (test/adventure-words.test.js).
const crypto = require('crypto')
const cfg = require('../../config/learning')
const { moduleOfSkill, MODULE_NAMES } = require('./journey')
const { isReviewDue } = require('./spacing')
const { isParked } = require('./support')
const { render } = require('./feedback')
const { createRng } = require('./rng')
const { SUBJECT_NAMES } = require('./decisions')

const A = cfg.adventure
const STOPS = ['warmup', 'main', 'choice']
const CHOSEN = ['camera', 'discovery', 'round']
const OPTION_IDS = ['a', 'b']
const DAY = 86400000

// Monday of the week of a YYYY-MM-DD date (as engine.weekOf; kept here so this file stays pure).
function weekOf(date) {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}

// learn.adventure.<key>
const WORDS = {
  'greet.new': 'Hi {{name}}. Here is your adventure.',
  'greet.anon': 'Hi. Here is your adventure.',
  'greet.going': 'Your next stop is ready.',
  'greet.waiting': 'Your adventure waited for you.',
  'greet.done': "That's a great place to stop.",
  'greet.picked': 'Lovely choice. See you next time.',
  'stop.warmup': 'Warm up',
  'stop.main': 'Main quest',
  'stop.choice': 'You choose',
  'warmup.review': 'Warm up with {{skillName}}.',
  'warmup.known': 'Start with something you know.',
  'warmup.first': 'A gentle start.',
  'main.continue': 'Finish your saved round.',
  'main.review': 'Practise {{skillName}} again.',
  'main.support': 'Build up {{skillName}}.',
  'main.next': 'Something new: {{skillName}}.',
  'main.challenge': 'A mini challenge: {{skillName}}.',
  'main.explore': 'Explore {{subjectName}} {{moduleName}}.',
  'main.picked': 'Your pick: {{skillName}}.',
  'main.pickedPlace': 'Your pick: {{subjectName}} {{moduleName}}.',
  'choice.ask': 'Pick one: a camera game or a discovery.',
  'choice.askRound': 'Pick one: a camera game or a round.',
  'choice.camera': 'Camera game: {{gameName}}.',
  'choice.discovery': "Today's discovery.",
  'stop.done': 'Done!',
  'end.title': "That's a great place to stop.",
  'end.pick': "Pick tomorrow's quest.",
  'end.picked': 'Lovely choice. See you next time.',
  'week.title': 'Days you learned this week',
  'week.three': 'Three learning days. Wonderful!',
  'week.more': '{{count}} learning days this week!',
}

const msg = (key, params = {}) => ({ key: `learn.adventure.${key}`, params, text: render(WORDS[key], params) })
const firstName = (name) => String(name || '').trim().split(/\s+/)[0]?.slice(0, 40) || ''
const newId = () => crypto.randomBytes(6).toString('hex')
const placeKey = (q) => `${q.subject}|${q.module}`
// Stored as plain data: no undefined fields (MongoDB would keep them as null).
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined))
const sameQuest = (a, b) => !!a && !!b && (a.skill || b.skill ? a.skill === b.skill : placeKey(a) === placeKey(b))

// ── Building an adventure (pure) ────────────────────────────────────────────

// Every subject + module this learner has questions in, in the usual order.
function places(index) {
  const all = [...(index?.skills?.values() || [])]
  return cfg.SUBJECTS.flatMap((subject) => cfg.MODULES.map((module) => ({ subject, module })))
    .filter(({ subject, module }) => all.some((s) => s.subject === subject && s.modules?.[module]))
}

const skipSet = (profile) => new Set((profile.overrides || []).filter((o) => o.type === 'skip_skill').map((o) => o.skill))

/** The warm-up: the most overdue review, else their strongest skill, else a gentle first round. */
// `subject`: the learner's own choice for the warm-up, or null (any). `avoid`: the main stop.
function warmupQuest({ rows: all, index, catalog, now, here: anywhere, subject = null, avoid = null }) {
  const here = subject ? anywhere.filter((p) => p.subject === subject) : anywhere
  const rows = all.filter((r) => (!subject || r.subject === subject) && !(avoid?.skill && avoid.skill === r.skill))
  const quest = (kind, r, extra = {}) => ({ kind, subject: r.subject, module: moduleOfSkill(r.skill, index, r, catalog), skill: r.skill, size: A.warmupSize, ...extra })
  const due = rows.filter((r) => isReviewDue(r, now) && !isParked(r, now)).sort((a, b) => new Date(a.due) - new Date(b.due))
  if (due.length) return quest('review', due[0], { count: due.length })
  const known = rows.filter((r) => (r.mastery || 0) > 0 && !isParked(r, now)).sort((a, b) => (b.mastery || 0) - (a.mastery || 0))[0]
  if (known) return quest('known', known)
  const first = here[0] || { subject: 'english', module: 'listen' }
  return { kind: 'first', subject: first.subject, module: first.module, skill: null, size: A.warmupSize }
}

// A "What next?" item as a quest (a subject without a module gets its first module with questions).
function questOf(item, here) {
  const a = item.action || {}
  let module = a.module
  if (!module) module = here.find((p) => p.subject === a.subject)?.module || null
  if (!a.subject || !module) return null
  return {
    kind: item.kind, subject: a.subject, module, skill: a.skill || null,
    ...(item.kind === 'continue' ? { resume: true } : {}),
    ...(a.mode === 'challenge' ? { mode: 'challenge' } : {}),
  }
}

// The engine's recommendations as quests, without the discovery (stop 3 has it).
const engineQuests = (items, here) => (items || []).filter((it) => it.kind !== 'discovery').map((it) => questOf(it, here)).filter(Boolean)

/** The main stop: the quest picked last time, else the engine's first recommendation not the warm-up. */
function mainQuest({ quests, warmup, here, picked }) {
  if (picked) return clean({ ...picked, kind: 'picked', was: picked.kind, resume: undefined })
  const q = quests.find((x) => !sameQuest(x, warmup))
  if (q) return q
  const other = here.find((p) => placeKey(p) !== placeKey(warmup)) || here[0] || warmup
  return { kind: 'explore', subject: other.subject, module: other.module, skill: null }
}

/** A camera game tied to the skill (config.adventure.camera), else one for the subject. */
function cameraFor(skill, subject, rng) {
  const rule = A.camera.find(([re]) => re.test(String(skill || '')))
  const list = rule ? rule[1] : A.cameraBySubject[subject] || A.cameraBySubject.english
  return list.length > 1 ? rng.pick(list) : list[0]
}

/** Stop 3: a camera game, and today's discovery (else one more round when there is none to do). */
function choiceOptions({ main, discovery, quests, warmup, rng, here }) {
  const options = [{ kind: 'camera', game: cameraFor(main.skill, main.subject, rng) }]
  if (discovery?.available && !discovery.answered) {
    options.push({ kind: 'discovery' })
    return options
  }
  let alt = quests.find((x) => !sameQuest(x, warmup) && !sameQuest(x, main) && !x.resume)
  if (!alt) {
    // Somewhere neither of the other two stops goes, else anywhere but the main stop.
    const p = here.find((x) => placeKey(x) !== placeKey(main) && placeKey(x) !== placeKey(warmup)) || here.find((x) => placeKey(x) !== placeKey(main))
    if (p) alt = { kind: 'explore', subject: p.subject, module: p.module, skill: null }
  }
  if (alt) options.push({ kind: 'round', quest: clean(alt) })
  return options
}

/**
 * A new adventure.
 *   in: { profile, skills (rows), index, catalog, nextItems (journey.nextFor items), discovery: { available, answered },
 *         picked (last time's quest or null), now, today (local date), seed, id }
 *   -> { id, date, createdAt, doneAt: null, stops: [warmup, main, choice], tomorrow: null }
 */
function buildAdventure({ profile = {}, skills = [], index = null, catalog = null, nextItems = [], discovery = null, picked = null, warmupSubject = null, now = new Date(), today, seed = 'x', id = newId() }) {
  const skip = skipSet(profile)
  const rows = skills.filter((r) => (r.attempts || 0) > 0 && !skip.has(r.skill))
  const here = places(index)
  const rng = createRng(`${seed}|adventure`)
  const quests = engineQuests(nextItems, here)
  const subject = here.some((p) => p.subject === warmupSubject) ? warmupSubject : null
  const warmup = clean(warmupQuest({ rows, index, catalog, now, here, subject }))
  const main = clean(mainQuest({ quests, warmup, here, picked }))
  const options = choiceOptions({ main, discovery, quests, warmup, rng, here })
  const stop = (sid, body) => ({ id: sid, done: false, doneAt: null, ...body })
  return {
    id,
    date: today || now.toISOString().slice(0, 10),
    createdAt: now,
    doneAt: null,
    stops: [stop('warmup', warmup), stop('main', main), stop('choice', { kind: 'choice', options, chosen: null })],
    tomorrow: null,
    ...(subject ? { warmupSubject: subject } : {}),
    // The subjects the warm-up can be about, for the buttons under it.
    subjects: cfg.SUBJECTS.filter((x) => here.some((p) => p.subject === x)),
  }
}

/** The learner's own subject for the warm-up: a new warm-up when it is not done yet, and kept for the
 *  next adventures. Mutates; false when there is nothing to play in that subject. */
function chooseWarmup(adventure, subject, { profile = {}, skills = [], index = null, catalog = null, now = new Date() }) {
  const here = places(index)
  if (!here.some((p) => p.subject === subject)) return false
  adventure.warmupSubject = subject
  adventure.subjects = cfg.SUBJECTS.filter((x) => here.some((p) => p.subject === x))
  const i = adventure.stops.findIndex((s) => s.id === 'warmup')
  if (i < 0 || adventure.stops[i].done) return true
  const skip = skipSet(profile)
  const rows = skills.filter((r) => (r.attempts || 0) > 0 && !skip.has(r.skill))
  const quest = clean(warmupQuest({ rows, index, catalog, now, here, subject, avoid: adventure.stops.find((s) => s.id === 'main') }))
  adventure.stops[i] = { id: 'warmup', done: false, doneAt: null, ...quest }
  return true
}

/** Two quests for tomorrow (never today's main quest again), each with an id the learner picks by. */
function tomorrowOptions({ nextItems = [], index = null, catalog = null, adventure }) {
  const here = places(index)
  const today = adventure.stops.find((s) => s.id === 'main')
  const out = []
  const add = (q) => { if (q && out.length < 2 && !sameQuest(q, today) && !out.some((o) => sameQuest(o, q))) out.push(q) }
  for (const q of engineQuests(nextItems, here)) if (q.kind !== 'continue') add(q)
  for (const p of here) add({ kind: 'explore', subject: p.subject, module: p.module, skill: null })
  // Few places to go yet: a skill with questions there, said as "Something new".
  // (Only skills the catalogue names, so the child hears a real name, never an id.)
  const skills = [...(index?.skills?.values() || [])].filter((x) => x.subject && Object.keys(x.modules || {}).length && (!catalog?.size || catalog.has(x.skill)))
    .sort((a, b) => (a.skill < b.skill ? -1 : 1))
  for (const x of skills) add({ kind: 'next', subject: x.subject, module: Object.keys(x.modules)[0], skill: x.skill })
  return out.map((q, i) => ({ ...clean(q), id: OPTION_IDS[i] }))
}

/** Marks a stop done (once). Returns true when this finished the whole adventure. Mutates. */
function markStop(adventure, stopId, chosen, now) {
  const s = adventure.stops.find((x) => x.id === stopId)
  if (!s) return false
  if (!s.done) {
    s.done = true
    s.doneAt = now
    if (stopId === 'choice') s.chosen = CHOSEN.includes(chosen) ? chosen : null
  }
  if (adventure.doneAt || !adventure.stops.every((x) => x.done)) return false
  adventure.doneAt = now
  return true
}

// The quest the learner picked at the end of a finished adventure, or null.
function pickedQuest(adventure) {
  if (!adventure?.doneAt || !adventure.tomorrow?.picked) return null
  const q = (adventure.tomorrow.options || []).find((o) => o.id === adventure.tomorrow.picked)
  if (!q) return null
  const quest = { ...q }
  delete quest.id
  return quest
}

// ── The view (pure) ─────────────────────────────────────────────────────────

const subjParams = (q) => ({
  subject: q.subject, subjectName: SUBJECT_NAMES[q.subject] || q.subject,
  module: q.module, moduleName: MODULE_NAMES[q.module] || q.module,
})
// A skill the catalogue does not name is said from its id ("english.word-groups" -> "Word groups").
const plainName = (id) => { const w = String(id).split('.').pop().replace(/[-_]+/g, ' ').trim(); return w.charAt(0).toUpperCase() + w.slice(1) }
// "<subject>.general" (questions with no skill of their own) is said as the subject.
const skillParams = (q, catalog) => (q.skill && /\.general$/.test(q.skill) ? { skill: q.skill, skillName: SUBJECT_NAMES[q.subject] || q.subject } : q.skill ? { skill: q.skill, skillName: catalog?.name(q.skill, plainName(q.skill)) || plainName(q.skill) } : {})

// The line that names a quest.
function questLine(q, catalog, stopId = 'main') {
  const p = { ...subjParams(q), ...skillParams(q, catalog) }
  if (stopId === 'warmup') return msg(`warmup.${q.kind === 'review' && q.skill ? 'review' : q.kind === 'known' ? 'known' : 'first'}`, p)
  if (q.kind === 'picked') return msg(q.skill ? 'main.picked' : 'main.pickedPlace', p)
  if (q.kind === 'continue') return msg('main.continue', p)
  if (q.skill && ['review', 'support', 'next', 'challenge'].includes(q.kind)) return msg(`main.${q.kind}`, p)
  return msg('main.explore', p)
}

// Where a quest's round is played: the module page, with the adventure's tag on it.
function questHref(q, tag) {
  const qs = new URLSearchParams()
  if (q.skill) qs.set('skill', q.skill)
  if (q.mode === 'challenge') qs.set('challenge', '1')
  if (q.resume) qs.set('resume', '1')
  if (q.size) qs.set('size', String(q.size))
  qs.set('source', 'adventure')
  qs.set('adventure', tag)
  return `/module/${q.module}/${q.subject}?${qs}`
}

const questAction = (q, tag) => ({ href: questHref(q, tag), subject: q.subject, module: q.module, ...(q.skill ? { skill: q.skill } : {}) })

function optionView(o, tag, catalog) {
  if (o.kind === 'camera') {
    return { kind: 'camera', game: o.game, line: msg('choice.camera', { game: o.game, gameName: A.gameNames[o.game] || o.game }), action: { href: `/games/ar/${o.game}?adventure=${tag}` } }
  }
  if (o.kind === 'discovery') return { kind: 'discovery', line: msg('choice.discovery'), action: { href: `/discovery?source=adventure&adventure=${tag}` } }
  return { kind: 'round', line: questLine(o.quest, catalog), action: questAction(o.quest, tag) }
}

function stopView(s, adventure, catalog) {
  const tag = `${adventure.id}.${s.id}`
  const base = { id: s.id, done: !!s.done, label: msg(`stop.${s.id}`) }
  if (s.id === 'choice') {
    const ask = s.options.some((o) => o.kind === 'discovery') ? 'choice.ask' : 'choice.askRound'
    return { ...base, kind: 'choice', chosen: s.chosen || null, line: msg(ask), options: s.options.map((o) => optionView(o, tag, catalog)) }
  }
  // The warm-up names its subject, and says which others the learner can choose.
  const choose = s.id === 'warmup' ? { subject: s.subject, subjects: adventure.subjects || cfg.SUBJECTS } : {}
  return { ...base, kind: s.kind, line: questLine(s, catalog, s.id), action: questAction(s, tag), ...choose }
}

/** The seven dots of this week (Monday first): { days: [{ date, learned, today }], learned, celebrate, title, line }. */
function weekView(learned, today) {
  const monday = new Date(`${weekOf(today)}T12:00:00Z`).getTime()
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(monday + i * DAY).toISOString().slice(0, 10)
    return { date, learned: learned.has(date), today: date === today }
  })
  const count = days.filter((d) => d.learned).length
  const celebrate = count >= A.celebrateDays
  const line = !celebrate ? null : count === A.celebrateDays ? msg('week.three') : msg('week.more', { count })
  return { days, learned: count, celebrate, title: msg('week.title'), line }
}

/**
 * GET /api/learn/adventure
 * -> { id, date, done, next (the first stop not done, or null), say, stops: [{ id, kind, done, label, line,
 *      action? , options? }], end: { title, pick, picked, options } | null, week }
 */
function adventureView(adventure, { name = '', catalog = null, today, learned = new Set() }) {
  const done = !!adventure.doneAt
  const anyDone = adventure.stops.some((s) => s.done)
  const picked = done ? adventure.tomorrow?.picked || null : null
  const first = firstName(name)
  let say
  if (picked) say = msg('greet.picked')
  else if (done) say = msg('greet.done')
  else if (anyDone) say = msg('greet.going')
  else if (adventure.date < today) say = msg('greet.waiting')
  else say = first ? msg('greet.new', { name: first }) : msg('greet.anon')
  const end = done ? {
    title: msg('end.title'),
    pick: msg('end.pick'),
    picked,
    pickedLine: picked ? msg('end.picked') : null,
    options: (adventure.tomorrow?.options || []).map((o) => ({ id: o.id, subject: o.subject, module: o.module, ...(o.skill ? { skill: o.skill } : {}), line: questLine(o, catalog) })),
  } : null
  return {
    id: adventure.id,
    date: adventure.date,
    done,
    next: adventure.stops.find((s) => !s.done)?.id || null,
    say,
    doneLine: msg('stop.done'),
    stops: adventure.stops.map((s) => stopView(s, adventure, catalog)),
    end,
    week: weekView(learned, today),
  }
}

module.exports = {
  WORDS, STOPS, CHOSEN, OPTION_IDS,
  buildAdventure, chooseWarmup, tomorrowOptions, markStop, pickedQuest, adventureView, weekView, cameraFor, places,
}
