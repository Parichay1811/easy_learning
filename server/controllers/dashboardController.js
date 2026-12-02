const { moduleStars } = require('../utils/moduleStars')
const { recordAnswer, recordSession, recordRound, contextFrom, localParts } = require('../analytics/record')
const StudentActivity   = require('../models/StudentActivity')
const StudentAchievement = require('../models/StudentAchievement')
const StudentAnswer      = require('../models/StudentAnswer')
const StudentRound       = require('../models/StudentRound')
const { processAnswer }  = require('../services/learning/engine')
const growth = require('../services/learning/achievements')
const { markLoggedAnswer, sessionAnswerPoints } = require('../services/learning/serverCheck')

// ── Achievement definitions ────────────────────────────────────────────────────
const ACHIEVEMENTS = [
  { id: 'first_step',      name: 'First Step',      icon: '🌟', description: 'Complete your first lesson', category: 'learning', xp: 10 },
  { id: 'bookworm',        name: 'Bookworm',         icon: '📚', description: 'Complete 5 reading lessons', category: 'learning', xp: 25 },
  { id: 'sharp_ears',      name: 'Sharp Ears',       icon: '👂', description: 'Complete 5 listening lessons', category: 'learning', xp: 25 },
  { id: 'penpal',          name: 'Penpal',           icon: '✍️', description: 'Complete 5 writing lessons', category: 'learning', xp: 25 },
  { id: 'public_speaker',  name: 'Public Speaker',   icon: '🎤', description: 'Complete 5 speaking lessons', category: 'learning', xp: 25 },
  { id: 'all_rounder',     name: 'All-Rounder',      icon: '🌈', description: 'Try all 3 subjects', category: 'learning', xp: 40 },
  // Retired: no longer awarded; badges already earned stay visible. Streak badges punish a missed day and
  // XP badges reward time spent, and learning is not rewarded for the hour of the day (docs/learning/GAME-ROADMAP.md G-006).
  { id: 'three_day_streak', name: 'On Fire',         icon: '🔥', description: 'Active 3 days in a row', category: 'streak', xp: 50, retired: true },
  { id: 'week_warrior',    name: 'Week Warrior',     icon: '⚔️', description: 'Active 7 days in a row', category: 'streak', xp: 100, retired: true },
  { id: 'century',         name: 'Century',          icon: '💯', description: 'Earn 100 XP', category: 'xp', xp: 0, retired: true },
  { id: 'champion',        name: 'Champion',         icon: '🏆', description: 'Earn 500 XP', category: 'xp', xp: 0, retired: true },
  { id: 'early_bird',      name: 'Early Bird',       icon: '🐦', description: 'Study before 8 AM', category: 'special', xp: 20, retired: true },
  { id: 'night_owl',       name: 'Night Owl',        icon: '🦉', description: 'Study after 9 PM', category: 'special', xp: 20, retired: true },
  // Growth badges (services/learning/achievements.js): awarded from log-answer with their evidence.
  ...growth.listEntries(),
]

// ── Helpers ────────────────────────────────────────────────────────────────────
// A day is the LEARNER's calendar day (the X-Timezone header, validated by contextFrom), stored
// as UTC midnight of that date (StudentActivity.dayKey). West of UTC a UTC day starts in the
// afternoon and east of it early-morning play belongs to "yesterday" in UTC: keyed by the UTC
// day, the calendar showed play one day off, and "today" and the week turned over at the wrong hour.
const DAY_MS = 86400000
const dayKey = (now, tz) => StudentActivity.dayKey(now, tz)
const tzOf = (req) => contextFrom(req).tz
// A stored day as its time value (always a UTC midnight; older rows too).
const dayMs = (date) => { const d = new Date(date); d.setUTCHours(0, 0, 0, 0); return d.getTime() }

const clampNum = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo }
const round1 = (n) => Math.round((Number(n) || 0) * 10) / 10
// Most minutes one answered question can add (a learner who walks away does not keep counting).
const ANSWER_MAX_MINUTES = 3
// Most minutes one round can show as its length.
const ROUND_MAX_MINUTES = 60
// Most minutes one session from an older client can add (it sent its whole length).
const SESSION_MAX_MINUTES = 60
// XP is worked out here, never taken from the body (SEC-006): 10 per right answer
// (the question's points), and a round's stars at 10 each.
const XP_PER_STAR = 10
const XP_PER_BONUS_STAR = 2
// Most questions in a round from an older client (it sent no count: rounds were 10 questions).
const OLD_ROUND_QUESTIONS = 10
const MAX_ROUND_QUESTIONS = 50

// todayMs: the learner's today (dayKey(now, tz).getTime()).
function calcStreak(activityDocs, todayMs = dayKey().getTime()) {
  if (!activityDocs.length) return 0
  // Days up to today, newest first (a day keyed ahead of the learner's today, from before days
  // were the learner's own, never breaks the run). Only days with learning in them: a day of
  // only skipped items (the microphone heard nothing) is no streak credit.
  const dates = [...new Set(activityDocs.filter(StudentActivity.learnedOn).map(a => dayMs(a.date)))]
    .filter(d => d <= todayMs)
    .sort((a, b) => b - a)

  let streak = 0
  for (let i = 0; i < dates.length; i++) {
    const expected = todayMs - i * DAY_MS
    if (dates[i] === expected) streak++
    else break
  }
  return streak
}

// Days with any learning in the last 7 days, today included (the learner's own days, like calcStreak).
// Shown instead of a streak: nothing is lost by missing a day.
function daysThisWeek(activityDocs, todayMs = dayKey().getTime()) {
  const since = todayMs - 6 * DAY_MS
  const days = new Set()
  for (const a of activityDocs) {
    const d = dayMs(a.date)
    if (d >= since && d <= todayMs && StudentActivity.learnedOn(a)) days.add(d)
  }
  return days.size
}

async function checkAndAwardAchievements(email) {
  const [allActivity, earned] = await Promise.all([
    StudentActivity.find({ email }),
    StudentAchievement.find({ email }).select('achievementId'),
  ])
  const earnedSet = new Set(earned.map(a => a.achievementId))

  const totalSessions = allActivity.reduce((s, a) => s + a.totalSessions, 0)

  // Lessons count only when something in them was scored: a round where every item was skipped
  // (score null, utils/moduleStars.js) is time spent, not a lesson completed.
  const moduleCounts = {}
  const subjects = new Set()
  allActivity.forEach(day => {
    day.sessions.forEach(s => {
      if (s.score === null) return
      moduleCounts[s.module] = (moduleCounts[s.module] || 0) + 1
      if (s.subject && s.subject !== 'general') subjects.add(s.subject)
    })
  })

  const newAchievements = []
  const award = async (id) => {
    if (!earnedSet.has(id)) {
      try {
        await StudentAchievement.create({ email, achievementId: id, earnedAt: new Date() })
        newAchievements.push(id)
      } catch (_) {}
    }
  }

  if (totalSessions >= 1)  await award('first_step')
  if ((moduleCounts['read']  || 0) >= 5) await award('bookworm')
  if ((moduleCounts['listen'] || 0) >= 5) await award('sharp_ears')
  if ((moduleCounts['write'] || 0) >= 5) await award('penpal')
  if ((moduleCounts['speak'] || 0) >= 5) await award('public_speaker')
  if (subjects.size >= 3)  await award('all_rounder')

  // three_day_streak / week_warrior / century / champion / early_bird / night_owl are no longer awarded (see ACHIEVEMENTS).

  return newAchievements
}

// New badge ids -> what the page needs to show them ({ id, name, icon, description, category }).
const badgeCards = (ids) => (ids || [])
  .map((id) => ACHIEVEMENTS.find((d) => d.id === id))
  .filter(Boolean)
  .map(({ id, name, icon, description, category }) => ({ id, name, icon, description, category }))

// ── Controllers ────────────────────────────────────────────────────────────────

const logSession = async (req, res) => {
  try {
    const { email } = req.user
    const { module: mod, subject, startTime } = req.body

    if (!mod) return res.status(400).json({ success: false, message: 'module is required' })

    // An answer's XP is the question's points when it was right (score 100), whatever the body says.
    const xpEarned = await sessionAnswerPoints(email, req.body)
    const score = clampNum(req.body.score, 0, 100)
    const durationMinutes = round1(clampNum(req.body.durationMinutes, 0, SESSION_MAX_MINUTES))
    const now     = new Date()
    const startAt = startTime ? new Date(startTime) : null
    const start   = startAt && !Number.isNaN(startAt.getTime()) ? startAt : new Date(now - (durationMinutes || 1) * 60000)
    const day     = dayKey(now, tzOf(req))

    // One answered question (kind 'answer'): its XP and its real minutes (capped, so an idle tab does not
    // count) go on the day, but it is not a session: the round it belongs to is (logRound). Older clients
    // send neither kind nor real minutes and keep the old behaviour.
    if (req.body.kind === 'answer') {
      const minutes = clampNum(req.body.durationMinutes, 0, ANSWER_MAX_MINUTES)
      // A question skipped because the microphone could not hear (`unheard`): its minutes are time
      // spent, kept apart so they never make a learning day on their own; it earns no XP.
      const unheard = req.body.unheard === true
      const xp = unheard ? 0 : xpEarned
      await StudentActivity.findOneAndUpdate(
        { email, date: day },
        { $inc: { totalMinutes: minutes, totalXP: xp, ...(unheard ? { unheardMinutes: minutes } : {}) } },
        { upsert: true, new: true }
      )
      await recordSession({ email, module: mod, subject, minutes, xp, ts: now, countSession: false, unheardMinutes: unheard ? minutes : 0, ...contextFrom(req) })
      return res.json({ success: true, newAchievements: [] })
    }

    const sessionEntry = {
      startTime: start,
      endTime: now,
      durationMinutes: durationMinutes || 0,
      module: mod,
      subject: subject || 'general',
      xpEarned: xpEarned || 0,
      score: score || 0,
    }

    await StudentActivity.findOneAndUpdate(
      { email, date: day },
      {
        $push: { sessions: sessionEntry },
        $inc: {
          totalMinutes: durationMinutes || 0,
          totalXP: xpEarned || 0,
          totalSessions: 1,
        },
      },
      { upsert: true, new: true }
    )

    await recordSession({ email, module: mod, subject, minutes: durationMinutes || 0, xp: xpEarned || 0, ts: now, ...contextFrom(req) })

    const newAchievements = await checkAndAwardAchievements(email)
    res.json({ success: true, newAchievements, badges: badgeCards(newAchievements) })
  } catch (err) {
    console.error('logSession error:', err)
    res.status(500).json({ success: false, message: 'Internal server error' })
  }
}

const getStats = async (req, res) => {
  try {
    const { email } = req.user
    const [allActivity, achievements] = await Promise.all([
      StudentActivity.find({ email }),
      StudentAchievement.find({ email }),
    ])

    const totalXP       = allActivity.reduce((s, a) => s + a.totalXP, 0)
    const totalMinutes  = Math.round(allActivity.reduce((s, a) => s + a.totalMinutes, 0))
    const totalSessions = allActivity.reduce((s, a) => s + a.totalSessions, 0)
    // "Today", the week and the hour of the day are the learner's own (X-Timezone).
    const tz            = tzOf(req)
    const todayMs       = dayKey(new Date(), tz).getTime()
    const streak        = calcStreak(allActivity, todayMs)
    const daysLearnedThisWeek = daysThisWeek(allActivity, todayMs)

    const todayDoc = allActivity.find(a => dayMs(a.date) === todayMs)
    const todayMinutes = Math.round(todayDoc?.totalMinutes || 0)
    const todayXP      = todayDoc?.totalXP || 0

    const hourBuckets = new Array(24).fill(0)
    allActivity.forEach(day => {
      day.sessions.forEach(s => {
        if (s.startTime) hourBuckets[Number(localParts(new Date(s.startTime), tz).hour) % 24]++
      })
    })
    const maxHour = hourBuckets.indexOf(Math.max(...hourBuckets))
    // peakHour (0-23) is for the page to write in its own language; peakTimeLabel stays for older pages.
    const endHour = (maxHour + 2) % 24
    const peakLabel = `${maxHour % 12 || 12}${maxHour < 12 ? 'AM' : 'PM'} – ${endHour % 12 || 12}${endHour < 12 ? 'AM' : 'PM'}`

    const level = Math.floor(totalXP / 100) + 1

    res.json({
      success: true,
      data: {
        totalXP, totalMinutes, totalSessions, streak, daysThisWeek: daysLearnedThisWeek,
        todayMinutes, todayXP,
        peakTimeLabel: hourBuckets.every(b => b === 0) ? null : peakLabel,
        peakHour: hourBuckets.every(b => b === 0) ? null : maxHour,
        level,
        achievementCount: achievements.length,
      },
    })
  } catch (err) {
    console.error('getStats error:', err)
    res.status(500).json({ success: false, message: 'Internal server error' })
  }
}

const getActivity = async (req, res) => {
  try {
    const { email } = req.user
    let dateFilter

    // Days are calendar dates stored as UTC midnights: a year is 1 January to 31 December of those.
    if (req.query.year) {
      const y = parseInt(req.query.year)
      dateFilter = { $gte: new Date(Date.UTC(y, 0, 1)), $lt: new Date(Date.UTC(y + 1, 0, 1)) }
    } else {
      const days = Math.max(1, parseInt(req.query.days) || 365)
      dateFilter = { $gte: new Date(dayKey(new Date(), tzOf(req)).getTime() - (days - 1) * DAY_MS) }
    }

    const activity = await StudentActivity.find({ email, date: dateFilter })
      .select('date totalMinutes totalXP totalSessions')
      .lean()

    res.json({ success: true, data: activity.map((a) => ({ ...a, totalMinutes: Math.round(a.totalMinutes || 0) })) })
  } catch (err) {
    console.error('getActivity error:', err)
    res.status(500).json({ success: false, message: 'Internal server error' })
  }
}

const getAchievements = async (req, res) => {
  try {
    const { email } = req.user
    const earned = await StudentAchievement.collection.find({ email: String(email).toLowerCase() }).toArray()
    const earnedMap = {}
    earned.forEach(a => { earnedMap[a.achievementId] = a })

    // Retired badges show only when earned; growth badges carry their evidence ({ key, params, text }).
    const result = ACHIEVEMENTS.filter(def => !def.retired || earnedMap[def.id]).map(def => {
      const got = earnedMap[def.id]
      const out = { ...def, earned: !!got, earnedAt: got?.earnedAt || null }
      if (def.category === 'growth') {
        const view = growth.badgeView(def.id, got?.evidence || {})
        out.key = view.key
        out.desc = view.desc
        if (got) out.evidence = view.evidence
      }
      return out
    })

    res.json({ success: true, data: result })
  } catch (err) {
    console.error('getAchievements error:', err)
    res.status(500).json({ success: false, message: 'Internal server error' })
  }
}

const getPerformance = async (req, res) => {
  try {
    const { email } = req.user
    // The last `days` days, the learner's today included.
    const days = Math.max(1, parseInt(req.query.days) || 30)
    const since = new Date(dayKey(new Date(), tzOf(req)).getTime() - (days - 1) * DAY_MS)

    const activity = await StudentActivity.find({ email, date: { $gte: since } })
      .select('date totalXP totalSessions totalMinutes')
      .sort({ date: 1 })
      .lean()

    res.json({ success: true, data: activity.map((a) => ({ ...a, totalMinutes: Math.round(a.totalMinutes || 0) })) })
  } catch (err) {
    console.error('getPerformance error:', err)
    res.status(500).json({ success: false, message: 'Internal server error' })
  }
}

// Answers are stored as text; a structured answer (e.g. a speech result object) is kept as short JSON.
const answerText = (v) => (v == null ? '' : typeof v === 'string' ? v : JSON.stringify(v).slice(0, 500))

// Old body: { module, subject, question, userAnswer, correctAnswer, correct, xpEarned, timeTaken, mode, questionId, topic, hintsUsed }.
// New body adds { status, firstTry, hintsUsed, supportStep, misconception, uncertain } for the learning
// engine (services/learning/engine.js) and the reply adds `learn` (skill, mastery, support, message).
// An "uncertain" answer (speech not heard, microphone blocked) is never counted: not stored as right
// or wrong and not in the analytics.
const logAnswer = async (req, res) => {
  try {
    const { email } = req.user
    const { module: mod, subject, question, userAnswer, correctAnswer, timeTaken, mode } = req.body
    // Right or wrong, and its XP, as the server finds them (services/learning/serverCheck.js).
    const mark = await markLoggedAnswer(email, req.body)
    const correct = mark.correct
    const body = mark.changed ? { ...req.body, status: mark.status, correct } : req.body
    const uncertain = mark.status === 'uncertain' || req.body.status === 'uncertain' || req.body.uncertain === true
    if (!uncertain) {
      await StudentAnswer.create({
        email,
        module: mod || 'unknown',
        subject: subject || 'general',
        question: question || '',
        userAnswer: answerText(userAnswer),
        correctAnswer: answerText(correctAnswer),
        correct: !!correct,
        xpEarned: mark.points,
        timeTaken: (typeof timeTaken === 'number' && timeTaken > 0) ? timeTaken : null,
        mode: mode || 'practice',
        questionId: typeof req.body.questionId === 'string' ? req.body.questionId.slice(0, 60) : Number.isInteger(req.body.questionId) ? String(req.body.questionId) : null,
        topic: typeof req.body.topic === 'string' ? req.body.topic.slice(0, 80) : null,
        hintsUsed: Math.max(0, Math.min(10, Number(req.body.hintsUsed) || 0)),
      })
      await recordAnswer({
        email, module: mod, subject, correct: !!correct, mode: mode || 'practice',
        timeMs: (typeof timeTaken === 'number' && timeTaken > 0) ? timeTaken * 1000 : null, // client sends seconds
        hintsUsed: Number(req.body.hintsUsed) || 0, firstTry: req.body.firstTry ?? null, testId: req.body.testId,
        ...contextFrom(req),
      })
    }
    // The adaptive engine never breaks answer logging.
    let learn = null
    try {
      learn = await processAnswer(email, body, { tz: contextFrom(req).tz })
    } catch (err) {
      console.error('learning engine error:', err.message)
    }
    res.json({ success: true, learn })
  } catch (err) {
    console.error('logAnswer error:', err)
    res.status(500).json({ success: false, message: 'Internal server error' })
  }
}

const getAnswers = async (req, res) => {
  try {
    const { email } = req.user
    const limit = Math.min(parseInt(req.query.limit) || 50, 200)
    const answers = await StudentAnswer.find({ email })
      .sort({ timestamp: -1 })
      .limit(limit)
      .lean()
    res.json({ success: true, data: answers })
  } catch (err) {
    console.error('getAnswers error:', err)
    res.status(500).json({ success: false, message: 'Internal server error' })
  }
}

const getModuleStars = async (req, res) => {
  try {
    const { email } = req.user
    const activity = await StudentActivity.find({ email }).select('sessions').lean()
    // One rule for area stars (utils/moduleStars.js, also used by /api/learn/player).
    const stars = moduleStars(activity)
    res.json({ success: true, data: stars })
  } catch (err) {
    console.error('getModuleStars error:', err)
    res.status(500).json({ success: false, message: 'Internal server error' })
  }
}

const logRound = async (req, res) => {
  try {
    const { email } = req.user
    const { module: mod, subject, mode } = req.body
    // Newer clients send the round's length in questions and minutes: the round is then one session with
    // its real length, and its XP and minutes are not added again (each answer already added its own).
    const questions = Number.isInteger(req.body.questions) && req.body.questions > 0 ? Math.min(req.body.questions, MAX_ROUND_QUESTIONS) : null
    // Never more stars than questions (an older client's round was 10 questions).
    let stars = Math.round(clampNum(req.body.stars, 0, questions || OLD_ROUND_QUESTIONS))
    let bonusStars = Math.round(clampNum(req.body.bonusStars, 0, questions || OLD_ROUND_QUESTIONS))
    let totalStars = Math.round(clampNum(req.body.totalStars, 0, stars + bonusStars))
    const passed = typeof req.body.passed === 'boolean' ? req.body.passed : null
    // What the round's score is out of (newer clients): its questions less the ones the microphone could
    // not hear (never marked wrong) and, in Warrior, the open ones. 0 = nothing could be scored: the round
    // has no score, so it does not pull the learner's average down. Older clients: every question.
    const scored = questions && Number.isInteger(req.body.scored) && req.body.scored >= 0 ? Math.min(req.body.scored, questions) : questions
    // Nothing could be scored (the microphone heard nothing and every item was skipped): the round
    // is time spent, never a round of answers. No stars or XP, no session or learning day (streak
    // credit), and no badges; its minutes still count as time.
    const nothingScored = questions != null && scored === 0
    if (nothingScored) { stars = 0; bonusStars = 0; totalStars = 0 }

    await StudentRound.create({
      email,
      module: mod || 'unknown',
      subject: subject || 'general',
      mode: mode || 'practice',
      stars,
      bonusStars,
      totalStars,
      passed,
      ...(questions ? { scored } : {}),
    })

    const day = dayKey(new Date(), tzOf(req))
    if (questions) {
      const now = new Date()
      const minutes = round1(clampNum(req.body.durationMinutes, 0, ROUND_MAX_MINUTES))
      const right = stars
      const xpEarned = right * XP_PER_STAR
      await StudentActivity.findOneAndUpdate(
        { email, date: day },
        {
          $push: { sessions: { startTime: new Date(now - minutes * 60000), endTime: now, durationMinutes: minutes, module: mod || 'unknown', subject: subject || 'general', xpEarned, score: scored ? Math.round((Math.min(right, scored) / scored) * 100) : null } },
          $inc: { totalSessions: nothingScored ? 0 : 1 },
        },
        { upsert: true, new: true }
      )
      await recordRound({ email, module: mod, subject, mode: mode || 'practice', stars, totalStars, countSession: !nothingScored, ...contextFrom(req) })
    } else {
      // Older clients: 10 XP per correct answer + 2 per bonus star, a fixed 5 minutes.
      const xpEarned = stars * XP_PER_STAR + bonusStars * XP_PER_BONUS_STAR
      await StudentActivity.findOneAndUpdate(
        { email, date: day },
        {
          $push: { sessions: { startTime: new Date(), endTime: new Date(), durationMinutes: 5, module: mod || 'unknown', subject: subject || 'general', xpEarned, score: Math.round((stars / OLD_ROUND_QUESTIONS) * 100) } },
          $inc: { totalMinutes: 5, totalXP: xpEarned, totalSessions: 1 },
        },
        { upsert: true, new: true }
      )
      // Stars only: minutes come from real session durations (logSession), not the fixed 5 above.
      await recordRound({ email, module: mod, subject, mode: mode || 'practice', stars, totalStars, ...contextFrom(req) })
    }

    // The page shows new badges when the round ends (badges: what it needs to show them).
    // A round with nothing scored earns none.
    const newAchievements = nothingScored ? [] : await checkAndAwardAchievements(email)
    res.json({ success: true, newAchievements, badges: badgeCards(newAchievements) })
  } catch (err) {
    console.error('logRound error:', err)
    res.status(500).json({ success: false, message: 'Internal server error' })
  }
}

const getRounds = async (req, res) => {
  try {
    const { email } = req.user
    const limit = Math.min(parseInt(req.query.limit) || 20, 100)
    const rounds = await StudentRound.find({ email })
      .sort({ completedAt: -1 })
      .limit(limit)
      .lean()
    res.json({ success: true, data: rounds })
  } catch (err) {
    console.error('getRounds error:', err)
    res.status(500).json({ success: false, message: 'Internal server error' })
  }
}

module.exports = { ACHIEVEMENTS, logSession, getStats, getActivity, getAchievements, getPerformance, getModuleStars, logAnswer, getAnswers, logRound, getRounds }
