// One progression model (LOOP-001, G-101, docs/learning/GLOSSARY.md). One answer for every
// screen, with one name for each thing:
//   player level  from learning XP only: right answers (more for right first time without
//                 a hint), skills mastered, reviews remembered, discoveries. Never minutes.
//   world level   a subject's level 0-8 (LearnerProfile.levels)
//   zone          the highest journey stage 0-5 reached in a world (journey.js)
//   area stars    0-3 per world and skill area, from session scores (utils/moduleStars.js)
//   trophies      growth badges (achievements.js); badges: the earlier lesson badges
//   puppy         the puppy's stage (puppy.js)
// The level never drops below what a learner had under the earlier XP count (PlayerState).
const cfg = require('../../config/learning')
const store = require('./store')
const { isMastered } = require('./mastery')
const { journey } = require('./actions')
const { moduleStars } = require('../../utils/moduleStars')
const StudentActivity = require('../../models/StudentActivity')
const StudentAchievement = require('../../models/StudentAchievement')
const PlayerState = require('../../models/learning/PlayerState')
const PuppyState = require('../../models/learning/PuppyState')

const X = cfg.player

// Learning XP from the engine's own records (pure, so it is tested).
function learningXp(skills, growth = {}) {
  let xp = 0
  let mastered = 0
  for (const s of skills || []) {
    const right = Math.max(0, s.correct || 0)
    const first = Math.min(right, Math.max(0, s.independent || 0))
    xp += first * X.xp.firstTry + (right - first) * X.xp.right
    if (isMastered(s)) mastered++
  }
  xp += mastered * X.xp.mastered
  xp += (growth.discoveries || 0) * X.xp.discovery
  xp += (growth.reviewsRight || 0) * X.xp.reviewRight
  return { xp, mastered }
}

// What the earlier screens called "level" (StudentActivity.totalXP, 100 XP a level).
const legacyXpOf = (activity) => (activity || []).reduce((n, d) => n + (d.totalXP || 0), 0)

function levelOf(xp) {
  const per = X.xpPerLevel
  return { level: Math.floor(xp / per) + 1, xpIntoLevel: xp % per, xpPerLevel: per }
}

async function view(email) {
  const e = String(email || '').toLowerCase()
  const [profile, skills, activity, achievements, pup, saved, worlds] = await Promise.all([
    store.getProfile(e), store.getSkills(e),
    StudentActivity.find({ email: e }).select('totalXP sessions.module sessions.subject sessions.score').lean(),
    StudentAchievement.find({ email: e }).select('achievementId').lean(),
    PuppyState.findOne({ email: e }).select('stage').lean(),
    PlayerState.findOne({ email: e }).lean(),
    journey(e),
  ])
  // The first time: keep the earlier XP, so the level shown never drops.
  let legacyXp = saved?.legacyXp
  if (legacyXp == null) {
    legacyXp = legacyXpOf(activity)
    await PlayerState.updateOne({ email: e }, { $setOnInsert: { legacyXp } }, { upsert: true }).catch(() => {})
  }
  const learn = learningXp(skills, profile.growth)
  const xp = Math.max(learn.xp, legacyXp)
  const stars = moduleStars(activity)
  const masteredBy = {}
  for (const s of skills) if (isMastered(s)) masteredBy[s.subject] = (masteredBy[s.subject] || 0) + 1
  const ids = achievements.map((a) => a.achievementId)
  return {
    player: { ...levelOf(xp), xp, learningXp: learn.xp, kept: learn.xp < legacyXp },
    worlds: Object.fromEntries(cfg.SUBJECTS.map((w) => [w, {
      worldLevel: worlds?.[w]?.level ?? profile.levels?.[w]?.level ?? cfg.defaultLevel,
      zone: worlds?.[w]?.reached ?? 0,
      areaStars: Object.fromEntries(cfg.MODULES.map((m) => [m, stars[`${m}_${w}`] || 0])),
      mastered: masteredBy[w] || 0,
    }])),
    mastered: learn.mastered,
    trophies: ids.filter((id) => id.startsWith('growth_')),
    badges: ids.filter((id) => !id.startsWith('growth_')),
    puppy: { stage: cfg.puppy.stages[pup?.stage || 0].id },
  }
}

module.exports = { view, learningXp, legacyXpOf, levelOf }
