// The puppy's story (PUP-001, docs/learning/PUPPY-STORY.md).
//
// The puppy grows through five stages, gains a power in each skill area and opens story
// chapters, all from skills mastered (mastery.isMastered). Rules that never change:
//   - nothing here reads dates, days in a row or minutes (a test checks the source);
//   - what the puppy reached is kept: stage, powers and opened chapters only go up;
//   - time away changes nothing.
//
//   reached(skills)            pure: what the skills alone earn now
//   view(email)                the learner's puppy (merges and saves what was reached)
//   setName(email, name)       one of config.puppy.names
//   markSeen(email, { stage, chapter })
//   noteTaught(email, skill)   the child taught the puppy a skill (LOOP-007, teach.js)
//
// Teaching (LOOP-007) is kept apart from growth: stage, powers and chapters come only
// from skills mastered. Teaching different skills adds up to a story beat instead: after
// config.puppy.teachBeat skills the puppy becomes a "little teacher" (`taught.helper`).
const cfg = require('../../config/learning')
const PuppyState = require('../../models/learning/PuppyState')
const store = require('./store')
const { isMastered } = require('./mastery')

const P = cfg.puppy
const AREAS = cfg.MODULES // listen, read, write, speak
const CHAPTERS = cfg.SUBJECTS.flatMap((world) => AREAS.flatMap((area) => [1, 2, 3].map((n) => ({ id: `${world}-${area}-${n}`, world, area, n }))))

class PuppyError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code }
}

// What the mastered skills earn, without any memory. A skill counts towards each skill
// area it was practised in (SkillMastery.modules).
function reached(skills) {
  const mastered = (skills || []).filter(isMastered)
  const perArea = Object.fromEntries(AREAS.map((a) => [a, 0]))
  const perWorldArea = {}
  for (const s of mastered) {
    for (const a of new Set(s.modules || [])) {
      if (!(a in perArea)) continue
      perArea[a]++
      const k = `${s.subject}-${a}`
      perWorldArea[k] = (perWorldArea[k] || 0) + 1
    }
  }
  const areas = AREAS.filter((a) => perArea[a] > 0).length
  const wholeWorld = cfg.SUBJECTS.some((w) => AREAS.every((a) => (perWorldArea[`${w}-${a}`] || 0) > 0))
  let stage = 0
  P.stages.forEach((st, i) => {
    if (mastered.length >= st.mastered && areas >= st.areas && (!st.wholeWorld || wholeWorld)) stage = Math.max(stage, i)
  })
  const powers = Object.fromEntries(AREAS.map((a) => [a, P.powerLevels.filter((need) => perArea[a] >= need).length]))
  const open = CHAPTERS.filter((c) => (perWorldArea[`${c.world}-${c.area}`] || 0) >= P.chapterNeeds[c.n]).map((c) => c.id)
  return { mastered: mastered.length, areas, wholeWorld, stage, powers, open, perArea, perWorldArea }
}

// What the next stage still needs, in numbers the page turns into words.
function nextStep(r, stage) {
  const next = P.stages[stage + 1]
  if (!next) return null
  return {
    stage: next.id,
    name: next.name,
    moreSkills: Math.max(0, next.mastered - r.mastered),
    moreAreas: Math.max(0, next.areas - r.areas),
    wholeWorld: Boolean(next.wholeWorld && !r.wholeWorld),
  }
}

// Keep the highest of everything (pure, so it can be tested on its own).
function merge(state, r) {
  const s = { ...state, powers: { ...(state.powers || {}) } }
  s.stage = Math.max(state.stage || 0, r.stage)
  for (const a of AREAS) s.powers[a] = Math.max(s.powers[a] || 0, r.powers[a] || 0)
  s.opened = [...new Set([...(state.opened || []), ...r.open])]
  return s
}

function shape(state, r) {
  const stage = state.stage || 0
  const seenStage = Math.min(state.seenStage || 0, stage)
  return {
    name: state.name || '',
    names: P.names,
    stage: { index: stage, id: P.stages[stage].id, name: P.stages[stage].name },
    // A growth moment the child has not watched yet: from the stage they last saw to now.
    grew: seenStage < stage ? { from: P.stages[seenStage].id, to: P.stages[stage].id } : null,
    powers: Object.fromEntries(AREAS.map((a) => [a, state.powers?.[a] || 0])),
    mastered: r.mastered,
    next: nextStep(r, stage),
    chapters: CHAPTERS.map((c) => ({ ...c, open: (state.opened || []).includes(c.id), seen: (state.seen || []).includes(c.id), needs: P.chapterNeeds[c.n], have: r.perWorldArea[`${c.world}-${c.area}`] || 0 })),
    taught: taughtView(state),
  }
}

// How many different skills the child taught the puppy, and whether that made it a little teacher.
function taughtView(state) {
  const count = (state.taught || []).length
  return { count, need: P.teachBeat, helper: count >= P.teachBeat }
}

async function load(email) {
  return (await PuppyState.findOne({ email }).lean()) || { email, stage: 0, seenStage: 0, powers: {}, opened: [], seen: [], name: '', taught: [], lessons: 0 }
}

async function view(email) {
  const e = String(email || '').toLowerCase()
  if (!e) throw new PuppyError(401, 'Not signed in')
  const r = reached(await store.getSkills(e))
  const before = await load(e)
  const after = merge(before, r)
  const changed = after.stage !== (before.stage || 0) || after.opened.length !== (before.opened || []).length
    || AREAS.some((a) => after.powers[a] !== (before.powers?.[a] || 0))
  if (changed || !before._id) {
    await PuppyState.updateOne({ email: e }, { $set: { stage: after.stage, powers: after.powers, opened: after.opened } }, { upsert: true })
  }
  return shape(after, r)
}

async function setName(email, name) {
  const n = String(name || '').trim()
  if (!P.names.includes(n)) throw new PuppyError(400, `Pick one of: ${P.names.join(', ')}`, 'BAD_NAME')
  await PuppyState.updateOne({ email: String(email).toLowerCase() }, { $set: { name: n } }, { upsert: true })
  return view(email)
}

// The child watched the growth moment (stage) or a chapter to the end (chapter).
async function markSeen(email, { stage, chapter } = {}) {
  const e = String(email).toLowerCase()
  if (stage !== undefined) {
    const i = P.stages.findIndex((s) => s.id === stage)
    if (i < 0) throw new PuppyError(400, 'Unknown stage', 'BAD_STAGE')
    const cur = await load(e)
    await PuppyState.updateOne({ email: e }, { $set: { seenStage: Math.min(Math.max(cur.seenStage || 0, i), cur.stage || 0) } }, { upsert: true })
  }
  if (chapter !== undefined) {
    if (!CHAPTERS.some((c) => c.id === chapter)) throw new PuppyError(400, 'Unknown chapter', 'BAD_CHAPTER')
    const cur = await load(e)
    if (!(cur.opened || []).includes(chapter)) throw new PuppyError(403, 'That chapter has not opened yet', 'NOT_OPEN')
    await PuppyState.updateOne({ email: e }, { $addToSet: { seen: chapter } }, { upsert: true })
  }
  return view(e)
}

// The child taught the puppy `skill` with every mark right. Each different skill counts
// once; nothing here is ever taken away. -> { count, need, helper, newlyHelper, lessons }
async function noteTaught(email, skill) {
  const e = String(email).toLowerCase()
  const before = taughtView(await load(e))
  const after = await PuppyState.findOneAndUpdate({ email: e }, { $addToSet: { taught: String(skill).slice(0, 80) }, $inc: { lessons: 1 } }, { upsert: true, new: true }).lean()
  const got = taughtView(after)
  return { ...got, newlyHelper: got.helper && !before.helper, lessons: after.lessons || 0 }
}

// Stages of several learners at once, for contests (buddy races). Unknown -> s1.
async function stagesOf(emails) {
  const rows = await PuppyState.find({ email: { $in: emails.map((x) => String(x).toLowerCase()) } }).select('email stage name').lean()
  const by = new Map(rows.map((r) => [r.email, r]))
  return Object.fromEntries(emails.map((x) => {
    const r = by.get(String(x).toLowerCase())
    return [String(x).toLowerCase(), { stage: P.stages[r?.stage || 0].id, name: r?.name || '' }]
  }))
}

module.exports = { reached, merge, shape, nextStep, view, setName, markSeen, noteTaught, load, taughtView, stagesOf, CHAPTERS, AREAS, PuppyError }
