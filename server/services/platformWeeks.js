// Return and learning by week (OPS-008): is Learnigo bringing learners back, and are they
// learning? Computed from Learnigo's own records only (the LearnerDay rollups, learner
// profiles, skill rows, finished rounds and the family's quiet hours), never a
// third-party tool. The daily `platform.weeks` job (services/consoleJobs.js) recomputes
// the recent weeks and stores one PlatformWeek per Monday, so the console page reads a
// few small documents.
//
// Every rule here is written out for staff in utils/metrics.js (PLATFORM_WEEK_METRICS):
// change both together.
const q = require('../analytics/queries')
const { localParts } = require('../analytics/record')
const { PLATFORM_WEEK, PLATFORM_WEEK_METRICS } = require('../utils/metrics')

const lazy = (p) => require(p)
const M = {
  LearnerDay: () => lazy('../models/analytics/LearnerDay'),
  LearnerProfile: () => lazy('../models/learning/LearnerProfile'),
  SkillMastery: () => lazy('../models/learning/SkillMastery'),
  StudentRound: () => lazy('../models/StudentRound'),
  Child: () => lazy('../models/Child'),
  Staff: () => lazy('../models/superadmin/Staff'),
  PlatformWeek: () => lazy('../models/superadmin/PlatformWeek'),
}

const WEEKS = 13 // recomputed every day: a cohort's day-30 return settles within 6 weeks
const BACKFILL_WEEKS = 52 // the first run, when nothing is stored yet
const BANDS = ['all', 'child', 'teen', 'adult', 'unknown'] // LearnerProfile.ageBand, or not given
const ACTIVE = { $or: [{ answered: { $gt: 0 } }, { minutes: { $gte: 3 } }] }

// The same "learning day" as every dashboard (metrics.activeDays).
const isLearningDay = (d) => (d.answered || 0) > 0 || (d.minutes || 0) >= 3
const weekOf = (iso) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10) }

// Demo and test accounts use reserved domains (RFC 2606 / 6761): the demo scripts
// (scripts/seed-demo.js: @demo.test, @home.test; staff @learnigo.test) and the tests
// (@example.com, *.test). NOT *.invalid: a managed learner (made by a parent, no email of
// their own) is a real child keyed ml-<id>@managed.learnigo.invalid.
const DEMO = /@(?:[^@\s]+\.)?(?:test|example|localhost)$|@(?:[^@\s]+\.)?example\.(?:com|net|org)$/i
const isDemoEmail = (email) => DEMO.test(String(email || '').trim())

const toMin = (hhmm) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || ''))
  return m && Number(m[1]) < 24 && Number(m[2]) < 60 ? Number(m[1]) * 60 + Number(m[2]) : null
}
// The whole hours (0-23) that start inside [start, end), across midnight when start > end.
// LearnerDay keeps learning per local hour only, so an hour is the finest we can judge.
function quietHourSet(start, end) {
  const s = toMin(start)
  const e = toMin(end)
  const out = new Set()
  if (s == null || e == null || s === e) return out
  for (let h = 0; h < 24; h++) {
    const m = h * 60
    if (s < e ? m >= s && m < e : m >= s || m < e) out.add(h)
  }
  return out
}
const DEFAULT_QUIET = quietHourSet(PLATFORM_WEEK.QUIET_DEFAULT.start, PLATFORM_WEEK.QUIET_DEFAULT.end)

function median(values) {
  if (!values.length) return null
  const v = [...values].sort((a, b) => a - b)
  const mid = Math.floor(v.length / 2)
  const m = v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2
  return Math.round(m * 10) / 10
}

const blankWeek = (week, today) => ({
  week,
  partial: q.addDays(week, 6) >= today,
  newLearners: 0,
  returned: PLATFORM_WEEK.RETURN_DAYS.map((day) => ({ day, eligible: 0, back: 0, pending: 0 })),
  rounds: { started: 0, finished: 0, completed: 0 },
  reviews: { due: 0, firstTry: 0 },
  quietHours: { visits: 0, inQuiet: 0, familyVisits: 0, familyInQuiet: 0 },
  // working sets, turned into counts at the end
  _active: new Map(), // email -> learning days this week
  _minutes: Object.fromEntries(BANDS.map((b) => [b, []])),
  _excluded: { demo: new Set(), staff: new Set() },
})

/**
 * Pure: the figures of each week from loaded records.
 *   weeks: Mondays (YYYY-MM-DD), oldest first; today: YYYY-MM-DD (UTC)
 *   days: LearnerDay rows from the first Monday on, sorted by date
 *   firsts: [{ email, first }] first ever learning day of learners new since the first Monday
 *   profiles: Map email -> { ageBand, journal }
 *   mastered: [{ email, masteredAt }]; rounds: [{ email, completedAt }]
 *   familyQuiet: Map email -> Set of quiet hours; excludedAs(email) -> 'demo' | 'staff' | null
 */
function summarise({ weeks, today, days, firsts, profiles, mastered, rounds, familyQuiet, excludedAs }) {
  const W = new Map(weeks.map((w) => [w, blankWeek(w, today)]))
  const tzOf = new Map() // the timezone of each learner's latest day
  const learnt = new Map() // email -> Set of learning dates

  for (const d of days) {
    const email = String(d.email).toLowerCase()
    tzOf.set(email, d.tz || 'UTC')
    const wk = W.get(weekOf(d.date))
    if (!wk) continue
    const why = excludedAs(email)
    if (why) { if (isLearningDay(d)) wk._excluded[why].add(email); continue }
    wk.rounds.started += d.roundsStarted || 0
    wk.rounds.finished += d.roundsFinished || 0
    wk.reviews.due += d.reviewsDue || 0
    wk.reviews.firstTry += d.reviewsFirstTry || 0
    if (!isLearningDay(d)) continue
    if (!learnt.has(email)) learnt.set(email, new Set())
    learnt.get(email).add(d.date)
    wk._active.set(email, (wk._active.get(email) || 0) + 1)
    // A visit is one learner's learning on one day.
    if ((d.minutes || 0) > 0) {
      wk._minutes.all.push(d.minutes)
      wk._minutes[profiles.get(email)?.ageBand || 'unknown']?.push(d.minutes)
    }
    const family = familyQuiet.get(email)
    const quiet = family || DEFAULT_QUIET
    const inQuiet = Object.entries(d.byHour || {}).some(([h, n]) => n > 0 && quiet.has(Number(h)))
    wk.quietHours.visits += 1
    if (inQuiet) wk.quietHours.inQuiet += 1
    if (family) { wk.quietHours.familyVisits += 1; if (inQuiet) wk.quietHours.familyInQuiet += 1 }
  }

  // New learners and their return on day 1, 7 and 30 (exact days, the learner's own calendar).
  for (const { email: raw, first } of firsts) {
    const email = String(raw).toLowerCase()
    const wk = W.get(weekOf(first))
    if (!wk || excludedAs(email)) continue
    wk.newLearners += 1
    for (const r of wk.returned) {
      const target = q.addDays(first, r.day)
      if (target >= today) { r.pending += 1; continue }
      r.eligible += 1
      if (learnt.get(email)?.has(target)) r.back += 1
    }
  }

  // Skills moved forward: a right answer first try without a hint in the profile's weekly
  // journal, or a skill mastered that week (on the learner's own calendar).
  const moved = new Set()
  for (const [email, p] of profiles) for (const j of p.journal || []) if ((j.ind || 0) > 0) moved.add(`${email}|${j.w}`)
  for (const s of mastered) {
    const email = String(s.email).toLowerCase()
    moved.add(`${email}|${weekOf(localParts(new Date(s.masteredAt), tzOf.get(email) || 'UTC').date)}`)
  }

  for (const r of rounds) {
    const email = String(r.email).toLowerCase()
    if (excludedAs(email)) continue
    const wk = W.get(weekOf(localParts(new Date(r.completedAt), tzOf.get(email) || 'UTC').date))
    if (wk) wk.rounds.completed += 1
  }

  return [...W.values()].map(({ _active, _minutes, _excluded, ...wk }) => {
    const counts = [..._active.values()]
    const hist = Array.from({ length: 7 }, (_, i) => counts.filter((n) => n === i + 1).length)
    const threePlus = [..._active].filter(([, n]) => n >= PLATFORM_WEEK.LEARNING_WEEK_MIN_DAYS).map(([e]) => e)
    const movedForward = [..._active.keys()].filter((e) => moved.has(`${e}|${wk.week}`))
    return {
      ...wk,
      active: _active.size,
      learningDays: { learners: _active.size, days: counts.reduce((a, n) => a + n, 0), hist },
      learningWeeks: { active: _active.size, threePlus: threePlus.length, movedForward: movedForward.length, both: threePlus.filter((e) => moved.has(`${e}|${wk.week}`)).length },
      minutesPerVisit: BANDS.map((band) => ({ band, visits: _minutes[band].length, median: median(_minutes[band]) })),
      excluded: { demo: _excluded.demo.size, staff: _excluded.staff.size },
    }
  })
}

// $in lists in slices, so a big platform never sends one huge query.
async function inChunks(list, fn, size = 1000) {
  const out = []
  for (let i = 0; i < list.length; i += size) out.push(...(await fn(list.slice(i, i + size))))
  return out
}

// Reads what `summarise` needs for the `weeks` weeks up to the one holding `now`.
async function load({ now = new Date(), weeks = WEEKS } = {}) {
  const today = now.toISOString().slice(0, 10)
  const last = weekOf(today)
  const list = Array.from({ length: weeks }, (_, i) => q.addDays(last, -7 * (weeks - 1 - i)))
  const from = list[0]
  // A local Monday starts up to 14 hours before UTC's: read instants from the day before.
  const since = new Date(`${q.addDays(from, -1)}T00:00:00Z`)

  const staff = new Set((await M.Staff().find().select('email').lean()).map((s) => String(s.email).toLowerCase()))
  const excludedAs = (email) => (staff.has(email) ? 'staff' : isDemoEmail(email) ? 'demo' : null)

  const LearnerDay = M.LearnerDay()
  const [days, firsts] = await Promise.all([
    LearnerDay.find({ date: { $gte: from } }).select('email date tz minutes answered byHour roundsStarted roundsFinished reviewsDue reviewsFirstTry').sort({ date: 1 }).lean(),
    LearnerDay.aggregate([{ $match: ACTIVE }, { $group: { _id: '$email', first: { $min: '$date' } } }, { $match: { first: { $gte: from } } }]).allowDiskUse(true),
  ])
  const emails = [...new Set(days.filter((d) => isLearningDay(d) && !excludedAs(d.email)).map((d) => d.email))]
  const [profiles, mastered, rounds, kids] = await Promise.all([
    inChunks(emails, (part) => M.LearnerProfile().find({ email: { $in: part } }).select('email ageBand journal').lean()),
    M.SkillMastery().find({ masteredAt: { $gte: since } }).select('email masteredAt').lean(),
    M.StudentRound().find({ completedAt: { $gte: since } }).select('email completedAt').lean(),
    M.Child().find({ linkStatus: 'verified', 'healthyUse.quietStart': { $nin: ['', null] } }).select('email healthyUse createdAt').sort({ createdAt: 1 }).lean(),
  ])
  // The first verified guardian's quiet hours that are complete (as parentFamily's strictestHealthy).
  const familyQuiet = new Map()
  for (const k of kids) {
    const email = String(k.email).toLowerCase()
    const hours = quietHourSet(k.healthyUse?.quietStart, k.healthyUse?.quietEnd)
    if (!familyQuiet.has(email) && hours.size) familyQuiet.set(email, hours)
  }
  return {
    weeks: list, today, days, excludedAs, mastered, rounds, familyQuiet,
    firsts: firsts.map((f) => ({ email: f._id, first: f.first })),
    profiles: new Map(profiles.map((p) => [p.email, p])),
    learners: emails.length,
  }
}

// The job: recompute and store the recent weeks. -> a short summary for the job's run log.
async function run({ now = new Date(), weeks, progress = () => {} } = {}) {
  const PlatformWeek = M.PlatformWeek()
  const n = weeks || ((await PlatformWeek.estimatedDocumentCount()) ? WEEKS : BACKFILL_WEEKS)
  progress(10, 'reading the rollups')
  const input = await load({ now, weeks: n })
  progress(70, 'adding up the weeks')
  const rows = summarise(input)
  const computedAt = new Date()
  await PlatformWeek.bulkWrite(rows.map((r) => ({ updateOne: { filter: { week: r.week }, update: { $set: { ...r, computedAt } }, upsert: true } })))
  return { weeks: rows.length, from: rows[0]?.week, to: rows[rows.length - 1]?.week, learners: input.learners }
}

// For the console page: the stored weeks, newest first, with their definitions.
async function list({ weeks = 12 } = {}) {
  const n = Math.min(52, Math.max(1, Number(weeks) || 12))
  const rows = await M.PlatformWeek().find().sort({ week: -1 }).limit(n).lean()
  const computedAt = rows.reduce((a, r) => (!a || r.computedAt > a ? r.computedAt : a), null)
  return { weeks: rows.map(({ _id, ...r }) => r), computedAt, job: 'platform.weeks', definitions: PLATFORM_WEEK_METRICS }
}

module.exports = { run, list, load, summarise, isDemoEmail, quietHourSet, median, weekOf, WEEKS, BACKFILL_WEEKS }
