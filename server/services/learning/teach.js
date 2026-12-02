// Teach the puppy (LOOP-007, docs/learning/PUPPY-STORY.md "Teaching the puppy").
//
// After a skill is mastered the child can teach it to their puppy. The puppy tries three
// questions of that skill and gets some wrong the way children do: it picks a wrong option
// whose distractor_insight (in the content) explains the mix-up. The child marks each of
// its answers right or wrong and, for a wrong one, picks why from two or three reasons.
// Rules:
//   - only mastered skills can be taught (mastery.isMastered);
//   - every mark right = review evidence: a review that was due counts as remembered (the
//     skill moves up one Leitner box, spacing.schedule, as after a right answer on a due
//     skill), and the skill counts as taught to the puppy (puppy.noteTaught);
//   - a mistake in marking changes nothing at all: it never counts against the child;
//   - mastery, levels, the target band and the answer history are never touched: marking
//     the puppy's answers is not answering a question.
//
//   buildLesson(list, seed)       pure: the three items for one skill, or null
//   judge(truths, marks)          pure: which marks were right
//   offers(email, { lang })       GET /api/learn/teach
//   teach(email, skill, marks)    POST /api/learn/teach/:skill
const { reasonIn } = require('./reasons')
const cfg = require('../../config/learning')
const store = require('./store')
const puppy = require('./puppy')
const { loadCatalog } = require('./catalog')
const { isMastered } = require('./mastery')
const { isGraded, isServable, deriveSkill } = require('./questionMeta')
const { schedule, isReviewDue } = require('./spacing')
const { createRng } = require('./rng')
const { applyQuestionTranslation } = require('../../utils/applyQuestionTranslation')
const { localDate, weekOf, bumpJournal, growthOf } = require('./engine')

const T = cfg.teach

class TeachError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code }
}

const norm = (x) => String(x ?? '').trim().toLowerCase()
const textOf = (v) => (typeof v === 'string' ? v.trim() : '')
const optionsOf = (q) => (Array.isArray(q?.options) ? q.options.map((o) => (typeof o === 'number' ? String(o) : o)) : [])
const correctIndex = (q) => optionsOf(q).findIndex((o) => norm(o) === norm(q.correct_answer))

// A question the puppy can try: single choice, counted for mastery, its right answer one of
// its options, and words to show (every bank item has a prompt or a spoken text; checking
// marks needs no words, so `text: false` skips that).
function canTry(q, { text = true } = {}) {
  if (!q || !T.interactions.includes(q.interaction) || !isGraded(q) || !isServable(q)) return false
  const opts = optionsOf(q)
  if (opts.length < 2 || opts.some((o) => typeof o !== 'string' || !o.trim())) return false
  return correctIndex(q) >= 0 && (!text || Boolean(textOf(q.prompt) || textOf(q.audio_text)))
}

// The wrong options whose insight explains the mix-up: [{ index, option, insight }].
function explainedWrongs(q) {
  const di = q?.distractor_insight && typeof q.distractor_insight === 'object' ? q.distractor_insight : {}
  const keys = Object.keys(di)
  const right = correctIndex(q)
  return optionsOf(q).map((option, index) => {
    if (index === right) return null
    const k = keys.find((x) => norm(x) === norm(option))
    const insight = k ? textOf(di[k]) : ''
    return insight ? { index, option, insight: insight.slice(0, 200) } : null
  }).filter(Boolean)
}

// "a random guess" or "an unrelated number" is not a mix-up a child can explain: the puppy
// makes those only when a question has nothing better.
const GUESS = /\b(guess\w*|random\w*|unrelated)\b/i

// Two reasons that say the same thing ("off-by-one error" / "off-by-one error, other
// direction") would leave the child two right choices: one of them is dropped.
const SMALL = new Set(['the', 'and', 'for', 'not', 'with', 'too', 'was', 'its', 'are', 'but', 'one', 'than', 'that', 'this'])
const wordsOf = (t) => new Set(norm(t).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !SMALL.has(w)))
function sameIdea(a, b) {
  if (norm(a) === norm(b)) return true
  const x = wordsOf(a)
  const y = wordsOf(b)
  if (!x.size || !y.size) return false
  let both = 0
  for (const w of x) if (y.has(w)) both += 1
  return both / Math.min(x.size, y.size) >= 0.6
}

// The reasons to choose from: the true one and up to `reasons - 1` that say something else,
// taken in the order given (the question's other insights first: they explain its other wrong
// answers, so they are plausible here and still wrong). null when there is no other reason.
function reasonChoices(truth, candidates, rng, max = T.reasons) {
  const others = []
  for (const c of candidates) {
    if (others.length >= max - 1) break
    const text = textOf(c)
    if (!text || sameIdea(text, truth) || others.some((o) => sameIdea(o, text))) continue
    others.push(text)
  }
  return others.length ? rng.shuffle([truth, ...others]) : null
}

// One item as the child sees it. `shown` is the question in the reader's language: its options
// line up with the English ones (translations keep the order), else the English ones are shown.
// A listening question's prompt is often only the question ("Tap yes or no."): what was heard
// (`audio_text`) is shown with it, so the child can judge the puppy's answer.
function itemOf(x, answer, wrong, reasons) {
  const shown = x.shown || x.q
  const base = optionsOf(x.q)
  const tr = optionsOf(shown)
  const options = tr.length === base.length && tr.every((o) => typeof o === 'string' && o.trim()) ? tr : base
  const prompt = textOf(shown.prompt)
  const heard = textOf(shown.audio_text)
  return {
    q: String(x.q.id),
    module: x.module,
    instruction: textOf(shown.instruction),
    prompt: prompt || heard,
    heard: prompt && heard && norm(heard) !== norm(prompt) ? heard : '',
    lang: shown.lang || 'en',
    audioLang: shown.audio_lang || shown.lang || 'en',
    options,
    answer, // the index of the puppy's answer
    puppyAnswer: options[answer],
    right: !wrong, // the puppy's answer is right
    correct: correctIndex(x.q),
    // Reasons on every item, so a right answer cannot be told from a wrong one by having none.
    reasons,
    reason: wrong ? wrong.insight : null, // the true reason (from the content), wrong answers only
  }
}

// Reasons for an answer that is right (none of them is true): mix-ups from the skill.
function decoyReasons(pool, max = T.reasons) {
  const out = []
  for (const r of pool) {
    if (out.length >= max) break
    if (!out.some((o) => sameIdea(o, r))) out.push(r)
  }
  return out
}

/**
 * The lesson for one skill (pure): `items` of its questions in a mixed order, the puppy wrong
 * on up to `wrong` of them (always at least one, never all) and right on the rest.
 *   list: [{ q (English doc), module, shown? (the same question in the reader's language) }]
 * -> [item] or null when the skill has too few questions the puppy can try, or no wrong
 *    answer explained in its content.
 */
function buildLesson(list, seed, { items = T.items, wrong = T.wrong } = {}) {
  const rng = createRng(seed)
  const usable = rng.shuffle((list || []).filter((x) => canTry(x.q)))
  if (usable.length < items) return null
  const allInsights = rng.shuffle(usable.flatMap((x) => explainedWrongs(x.q).map((w) => w.insight)))
  // Questions with a real mix-up (not just a guess) go first.
  const mixUp = (x) => explainedWrongs(x.q).some((w) => !GUESS.test(w.insight))
  const order = [...usable.filter(mixUp), ...usable.filter((x) => !mixUp(x))]
  const wrongs = []
  for (const x of order) {
    if (wrongs.length >= Math.min(wrong, items - 1)) break
    const ws = explainedWrongs(x.q)
    const real = ws.filter((w) => !GUESS.test(w.insight))
    const w = rng.pick(real.length ? real : ws)
    if (!w) continue
    const sameQuestion = rng.shuffle(ws.filter((o) => o.index !== w.index).map((o) => o.insight))
    const reasons = reasonChoices(w.insight, [...sameQuestion, ...allInsights], rng)
    if (reasons) wrongs.push({ x, index: w.index, insight: w.insight, reasons })
  }
  if (!wrongs.length) return null
  const rights = usable.filter((x) => !wrongs.some((w) => w.x === x)).slice(0, items - wrongs.length)
  const out = [
    ...wrongs.map((w) => itemOf(w.x, w.index, w, w.reasons)),
    ...rights.map((x) => itemOf(x, correctIndex(x.q), null, decoyReasons(rng.shuffle(allInsights)))),
  ]
  return rng.shuffle(out)
}

// Was one mark right? A right answer must be marked right; a wrong one marked wrong, with
// its true reason. (The client has the same rule in puppy/teach.js for its kind replies.)
// The reason may come in the reader's language or as the bank's English note (`note`).
function markOk(truth, mark) {
  if (truth.right) return mark?.mark === 'right'
  return mark?.mark === 'wrong' && [truth.reason, truth.note].some((r) => r && norm(mark.reason) === norm(r))
}

// A lesson's reasons in the reader's language. Two notes that read the same once translated
// would give two identical buttons, so the repeat is dropped (never the true reason).
function inLanguage(item, lang) {
  const reason = item.reason ? reasonIn(item.reason, lang) : null
  const seen = new Set(reason ? [norm(reason)] : [])
  const reasons = item.reasons.map((r) => reasonIn(r, lang)).filter((r) => (reason && norm(r) === norm(reason)) || (!seen.has(norm(r)) && seen.add(norm(r))))
  return { ...item, reason, reasons }
}

// Pure: [{ q, right, reason, correct }] + [{ mark, reason }] -> { allRight, results }.
function judge(truths, marks) {
  const results = truths.map((t, i) => ({ q: t.q, ok: markOk(t, marks[i]), right: t.right, correct: t.correct, reason: t.reason }))
  return { allRight: results.length > 0 && results.every((r) => r.ok), results }
}

// The lesson's questions, from one pool per module x subject (several skills share a pool).
function poolLoader(email, lang) {
  const pools = new Map()
  const vis = store.visibilityFor(email)
  return (subject, module) => {
    const k = `${subject}|${module}`
    if (!pools.has(k)) pools.set(k, store.teachPool(email, subject, module, lang, vis))
    return pools.get(k)
  }
}

// GET /api/learn/teach: the mastered skills the child can teach (not yet taught first), each
// with its lesson. -> { mastered, skills: [{ skill, name, subject, taught, items }], taught }
async function offers(email, { lang = 'en' } = {}) {
  const e = String(email || '').toLowerCase()
  if (!e) throw new TeachError(401, 'Not signed in')
  const [rows, state, index] = await Promise.all([store.getSkills(e), puppy.load(e), store.skillIndex(e)])
  const catalog = loadCatalog()
  const taught = new Set(state.taught || [])
  const mastered = rows.filter(isMastered).sort((a, b) => (taught.has(a.skill) - taught.has(b.skill)) || (a.skill < b.skill ? -1 : 1))
  const pool = poolLoader(e, lang)
  const skills = []
  for (const row of mastered) {
    if (skills.length >= T.maxSkills) break
    const info = index.skills.get(row.skill)
    if (!info) continue
    const list = []
    for (const module of Object.keys(info.modules)) {
      for (const x of await pool(row.subject, module)) {
        if (x.skill !== row.skill) continue
        const useLang = row.subject === 'english' ? 'en' : lang
        list.push({ ...x, shown: applyQuestionTranslation({ ...x.q }, useLang) })
      }
    }
    const built = buildLesson(list, `${e}|${row.skill}|${state.lessons || 0}`)
    const items = built && built.map((item) => inLanguage(item, lang))
    if (items) skills.push({ skill: row.skill, name: catalog.name(row.skill, row.name), subject: row.subject, taught: taught.has(row.skill), items })
  }
  return { mastered: mastered.length, skills, taught: puppy.taughtView(state) }
}

// A review that was due counts as remembered: up one Leitner box, as after a right answer on
// a due skill. Not due: nothing moves (five right answers in one sitting never jump five
// boxes; spacing is the point). The weekly journal and the growth counters count it as a
// review remembered, like a review answered in a round (player XP reads growth.reviewsRight).
async function recordReview(e, skill, { now, tz }) {
  return store.serial(e, async () => {
    const row = await store.getSkill(e, skill)
    if (!row || !isReviewDue(row, now)) return false
    const next = schedule({ box: row.box, due: row.due }, 'independent', now)
    await store.saveSkill(e, { skill, box: next.box, due: next.due })
    const profile = await store.getProfile(e)
    const week = weekOf(localDate(now, tz))
    // outcome null: a review, but no answer of the child's (the "right alone" count stays).
    profile.journal = bumpJournal(profile.journal, { week, subject: row.subject, outcome: null, stage: null, review: true, discovery: false })
    const j = profile.journal.find((x) => x.w === week && x.s === row.subject)
    if (j) j.rvc += 1
    const g = growthOf(profile)
    profile.growth = { ...g, reviews: g.reviews + 1, reviewsRight: g.reviewsRight + 1 }
    await store.saveProfile(e, profile)
    return true
  })
}

/**
 * POST /api/learn/teach/:skill: the child's marks on the puppy's answers.
 *   marks: [{ q, module, answer (the puppy's option index), mark: 'right' | 'wrong', reason? }]
 * The truth is worked out again from the questions, so a mark can never be made right by
 * what the client sends. -> { skill, allRight, results, reviewed, taught }
 */
async function teach(email, skill, marks, { now = new Date(), tz = 'UTC', lang = 'en' } = {}) {
  const e = String(email || '').toLowerCase()
  if (!e) throw new TeachError(401, 'Not signed in')
  const row = await store.getSkill(e, skill)
  if (!row || !isMastered(row)) throw new TeachError(403, 'Master this skill first, then you can teach it.', 'NOT_MASTERED')
  const truths = []
  for (const m of marks) {
    const q = await store.findQuestion(e, m.module, row.subject, m.q)
    if (!q || deriveSkill(q, row.subject) !== skill || !canTry(q, { text: false })) throw new TeachError(400, 'That question is not in this lesson.', 'NOT_IN_LESSON')
    if (m.answer >= optionsOf(q).length) throw new TeachError(400, 'The puppy never gave that answer.', 'NOT_IN_LESSON')
    const right = m.answer === correctIndex(q)
    const w = right ? null : explainedWrongs(q).find((x) => x.index === m.answer)
    if (!right && !w) throw new TeachError(400, 'The puppy never gave that answer.', 'NOT_IN_LESSON')
    truths.push({ q: String(q.id), right, reason: w ? reasonIn(w.insight, lang) : null, note: w?.insight || null, correct: correctIndex(q) })
  }
  const { allRight, results } = judge(truths, marks)
  if (!allRight) {
    // A mistake marking the puppy changes nothing.
    return { skill, allRight, results, reviewed: false, taught: { ...puppy.taughtView(await puppy.load(e)), newlyHelper: false } }
  }
  const reviewed = await recordReview(e, skill, { now, tz })
  const taught = await puppy.noteTaught(e, skill)
  delete taught.lessons
  return { skill, allRight, results, reviewed, taught }
}

module.exports = { buildLesson, judge, markOk, canTry, explainedWrongs, reasonChoices, sameIdea, offers, teach, TeachError }
