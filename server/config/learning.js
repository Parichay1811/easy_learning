// Adaptive learning engine policy (docs/learning/ADAPTIVE.md).
//
// These numbers are a STARTING policy, not truth: tune them here, the engine
// (services/learning/*) reads nothing else. Every rule that uses them has a
// unit test in test/learning-*.test.js.
//
// Fixed rules that are NOT configurable (they are promises to learners):
//   - a level is never lowered automatically (sustained difficulty becomes a suggestion);
//   - response time, uncertain speech, ungraded items and accommodations never lower anything;
//   - a correct answer never lowers a skill's mastery;
//   - a level locked by a guardian or teacher never moves on its own.

const SUBJECTS = ['english', 'maths', 'science']
const MODULES = ['listen', 'read', 'write', 'speak']
const MIN_LEVEL = 0
const MAX_LEVEL = 8

module.exports = {
  SUBJECTS,
  MODULES,
  MIN_LEVEL,
  MAX_LEVEL,
  // Where a learner starts in a subject before any evidence (or a baseline / own choice).
  defaultLevel: 1,

  // ── Level policy (per subject) ─────────────────────────────────────────────
  thresholds: {
    advance: 0.85, // accuracy at the level >= this -> "advancing"
    practice: 0.6, // 0.60..0.84 -> "practice"; below -> "support"
  },
  // Before an automatic advance: this many graded attempts at the current level...
  minAttemptsToAdvance: 12,
  // ...spread over at least this many different days (sessions).
  minDaysToAdvance: 2,
  // The accuracy is the mean credit of the last N graded attempts at the level.
  levelWindow: 20,
  // Below this many attempts the status is "new" (no label from a handful of answers).
  minAttemptsForStatus: 5,
  // Sustained support -> a level_down SUGGESTION (never an automatic change).
  supportSuggest: { minAttempts: 10, minDays: 2 },
  // A dismissed suggestion is not offered again for this many days.
  suggestionSnoozeDays: 7,

  // ── Credit per graded attempt ───────────────────────────────────────────────
  // Independent = first try and no hint asked for (the scaffold a support
  // strategy shows up front is not a hint). It weighs most.
  credit: {
    independent: 1,
    assisted: 0.75, // correct, but with a hint or on a later try
    close: 0.5, // e.g. one letter off
    incorrect: 0,
  },
  // Exponential moving average for a skill's mastery (0..1).
  masteryRate: { independent: 0.35, assisted: 0.2, close: 0.2, incorrect: 0.25 },
  // A skill is "mastered" at this mastery once it has been recalled on two separate days (box >= 2).
  masteredAt: 0.85,
  masteredMinBox: 2,
  // "Needs practice" lists skills below this with at least `needsPracticeMinAttempts` attempts.
  needsPracticeBelow: 0.6,
  needsPracticeMinAttempts: 3,

  // Answers from these modes never feed the engine (timed games: time must never lower anything).
  ignoreModes: ['warrior', 'baseline'],

  // ── Spaced repetition: Leitner boxes 0..5 and their intervals in days ───────
  leitnerDays: [0, 1, 3, 7, 14, 30],

  // ── Teaching escalation per skill (supportStep) ─────────────────────────────
  // 0 words/numbers (hint 1) -> 1 pictures/objects (visual + worked example) ->
  // 2 guided step by step (all hints, read aloud) -> 3 an easier related item
  // next (prerequisite) -> 4 park it, reassess later (review due tomorrow).
  strategies: ['words', 'visual', 'guided', 'simpler', 'reassess'],
  // Misses in a row at one step before the approach changes.
  missesPerStep: 1,
  // A parked skill comes back for reassessment after this many days.
  parkDays: 1,

  // ── Feedback ──────────────────────────────────────────────────────────────
  // "You remembered this from yesterday" needs a real miss at least this long before.
  rememberMinHours: 20,
  rememberYesterdayMaxHours: 48,
  // A short break is suggested after this many misses within the last `breakWindow` answers of one sitting.
  breakMisses: 4,
  breakWindow: 6,
  sessionGapMinutes: 30,

  // ── Rounds ────────────────────────────────────────────────────────────────
  round: {
    defaultSize: 10,
    minSize: 3,
    maxSize: 20,
    // How a round of 10 is split, by pace (scaled to other sizes). New items fill what is left.
    mix: {
      gentle: { review: 3, practice: 4, stretch: 1, prerequisite: 2 },
      steady: { review: 2, practice: 3, stretch: 1, prerequisite: 2 },
      brisk: { review: 2, practice: 2, stretch: 2, prerequisite: 1 },
    },
    // Items answered this recently are not repeated (except as reviews) while others exist.
    recentHours: 12,
    recentKeep: 60,
  },

  // Mirror of PREF_FIELDS in client/src/utils/learnerPrefs.js (test/learning-config.test.js keeps them in step).
  // Preferences only: no diagnosis, nothing here ever changes a level.
  SUPPORT_FIELDS: [
    { key: 'uiSounds', type: 'bool' },
    { key: 'hoverSounds', type: 'bool' },
    { key: 'soundVolume', type: 'range', min: 0.2, max: 1 },
    { key: 'haptics', type: 'bool' },
    { key: 'voice', type: 'bool' },
    { key: 'voiceRate', type: 'range', min: 0.7, max: 1.2 },
    { key: 'autoRead', type: 'bool' },
    { key: 'captions', type: 'bool' },
    { key: 'font', type: 'choice', options: ['default', 'readable', 'dyslexic'] },
    { key: 'textScale', type: 'range', min: 1, max: 1.5 },
    { key: 'spacing', type: 'choice', options: ['normal', 'wide'] },
    { key: 'syllables', type: 'bool' }, // syllable dots in English captions and questions (client utils/readAlong.js)
    { key: 'contrast', type: 'choice', options: ['normal', 'high'] },
    { key: 'motion', type: 'choice', options: ['system', 'full', 'reduced'] },
    { key: 'focusMode', type: 'bool' },
    { key: 'bigTargets', type: 'bool' },
    { key: 'guide', type: 'bool' }, // the pointing hand and spoken "tap here" (client components/guide)
    { key: 'timer', type: 'choice', options: ['on', 'relaxed', 'off'] },
    { key: 'timerSet', type: 'bool' }, // the Warrior clock was chosen on purpose (Normal is the default)
    { key: 'breakEvery', type: 'choice', options: [0, 10, 15, 20, 30] },
    { key: 'speakInstead', type: 'choice', options: ['ask', 'type', 'choose'] },
  ],

  // ── Adaptive journey (docs/learning/ADAPTIVE.md "Journey") ──────────────────
  // Every number in this block is a STARTING HYPOTHESIS to validate with real
  // learners (docs/learning/RESEARCH.md), not a proven value.

  // Stage 0..5 per question = the kind of thinking asked for (separate from level 0..8).
  // Items carry `stage` from the content; without one it is derived from cognition.bloom
  // (everyday: true -> 0). `create` is only 5 (transfer) when a reviewed override says so.
  STAGES: ['everyday', 'recognition', 'understanding', 'application', 'reasoning', 'transfer'],
  stageOfBloom: { remember: 1, understand: 2, apply: 3, analyze: 4, evaluate: 4, create: 4 },

  // Target success band: the share of right answers over the last `window` graded attempts in a
  // subject. Below `low` the next round tilts easier, above `high` harder, in between it holds.
  // No tilt before `minAttempts` answers (a handful of answers says little); a new level starts
  // the count afresh. Once tilted, it only turns back to "hold" `hysteresis` inside the band, so
  // it does not flip back and forth on one answer.
  targetBand: { low: 0.75, high: 0.9, window: 20, minAttempts: 8, hysteresis: 0.05 },

  // Diagnostic probe: the first contact with a skill is up to `items` accessible items. A confident
  // start (right first try, no hint, at stage >= confidentStage) raises the starting mastery to at
  // least `confidentMastery` and skips beginner repetition; no right answer in the probe starts the
  // skill gently (support step >= gentleStep, lower stages first).
  probe: { items: 2, confidentStage: 2, confidentMastery: 0.6, gentleStep: 1 },

  // Guessing: a right answer on an item with only 2 or 3 choices counts for less. The multiplier
  // scales the WEIGHT (step size) of that right answer in the mastery average, so such items still
  // count and a skill made only of them can still be mastered (it just takes more right answers).
  // Levels are not discounted (the level window keeps plain credit).
  chanceDiscount: { 2: 0.6, 3: 0.8 },

  // Mastered needs evidence, not just a high average: right answers on at least `minItems`
  // different questions, one of them at stage >= `minStage` when the skill has such items
  // (plus the delayed recall above: Leitner box >= masteredMinBox). Never speed.
  masteryEvidence: { minItems: 2, minStage: 2 },

  // The same misconception (distractor text) this many times on a skill: the next item of that
  // skill comes with a short explanation of the idea (support.strategy "misconception").
  misconceptionRepeat: 2,

  // An unfinished round can be resumed for this long after its last answer.
  resumeHours: 72,
  // Decision log entries (LearningDecision) are deleted after this many days (TTL index).
  decisionTtlDays: 180,

  // Welcome back: "break" after this many days away (never framed as a fault); "success" and
  // "struggle" look at the last `recentDays`; struggle = misses in a row on the last skill.
  welcome: { breakDays: 14, recentDays: 7, struggleMisses: 2 },
  next: { max: 6 },
  // Today's discovery: never an everyday item answered in the last `avoidDays` days.
  discovery: { avoidDays: 7, roundSize: 5 },
  // Mini challenge: `items` items one stage up on a skill with mastery >= minMastery.
  challenge: { items: 3, minMastery: 0.8 },
  // Guardian/teacher evidence: baseline = placement, else the first `baselineAttempts` graded
  // answers per subject; weekly series over `weeks`; the last `decisions` decisions.
  evidence: { baselineAttempts: 10, weeks: 12, decisions: 20, minForInsight: 5 },

  // Growth achievements (services/learning/achievements.js): what each badge needs.
  achievements: {
    conceptExplorer: 5, // different skills tried
    threeMastered: 3, // skills mastered (with the evidence rule)
    curious: 5, // discoveries answered, on different days
    problemSolver: 5, // right first try, no hint, on items at stage >= problemSolverStage
    problemSolverStage: 3,
    reviewChampion: 10, // right answers on reviews that were due
    comebackMisses: 2, // a right answer after at least this many misses in a row
  },

  PACES: ['gentle', 'steady', 'brisk'],
  AGE_BANDS: ['child', 'teen', 'adult'],
  OVERRIDE_TYPES: ['hold_level', 'skip_skill', 'focus_skill'],
  LEVEL_SOURCES: ['default', 'baseline', 'self', 'guardian', 'teacher', 'engine'],
  DECISION_TYPES: ['level_up', 'level_suggest', 'level_set', 'support_step', 'probe', 'band_tilt', 'misconception_explained', 'mastered'],
  ROUND_MODES: ['challenge', 'discovery'],
  // Where a round was started from by the learner's own choice (?source= on the round): counted in
  // the evidence as `activity.chosen` (with challenge / discovery rounds and the daily discovery).
  CHOICE_SOURCES: ['next', 'welcome', 'journey', 'explore', 'challenge', 'discovery', 'adventure'],
  // ── Today's adventure (LOOP-003, services/learning/adventure.js) ──────────
  // Three stops on Home: a short warm-up (reviews that are due), the main round (the
  // engine's top recommendation, or the quest picked the time before) and a choice of a
  // camera game tied to that skill or today's discovery. An unfinished adventure waits;
  // it never expires. Nothing here counts days in a row.
  adventure: {
    warmupSize: 5, // questions in the warm-up round
    celebrateDays: 3, // learning days this week that earn a cheer (dots only ever fill)
    // A camera game tied to today's skill: the first rule whose pattern matches the skill id
    // wins (ids from client/src/ar/catalog/games.js; a test checks they exist), else the subject's.
    camera: [
      [/^english\.(letter-sounds|first-last-sounds|rhyme|syllables|listening-words)$/, ['phonics-reach', 'beginning-sound']],
      [/^english\.(spelling|dictation|word-families|word-endings)/, ['word-builder']],
      [/^english\.(word-picture-match|naming-things|sight-words|signs-labels)$/, ['word-and-picture', 'read-and-find']],
      [/^english\.(sentence-building|sequencing|understanding-sentences)$/, ['sentence-order']],
      [/^english\.(capitals-punctuation|written-answers)$/, ['air-writing']],
      [/^english\.following-instructions$/, ['follow-two']],
      [/^maths\.(counting|number-recognition|one-more-one-less|skip-counting)$/, ['number-match', 'count-and-collect']],
      [/^maths\.(ordering-numbers|sorting-numbers|number-line)$/, ['number-hunt']],
      [/^maths\.money$/, ['money-shop', 'coin-names']],
      [/^maths\.time$/, ['time-of-day']],
      [/^maths\.shapes$/, ['find-shape', 'shape-drawing']],
      [/^maths\.(compare-numbers|comparing-groups|measures)$/, ['big-or-small']],
      [/^maths\.patterns$/, ['copy-the-pattern']],
      [/^science\.(living-things|classifying|animal-sounds|life-cycles)$/, ['which-animal']],
      [/^science\.safety$/, ['safe-or-not', 'hot-sharp-safe']],
      [/^science\.(body-senses|light-sound)$/, ['listen-and-find']],
      [/^science\.colour-mixing$/, ['find-touch-colour']],
    ],
    cameraBySubject: {
      english: ['word-and-picture', 'phonics-reach'],
      maths: ['count-and-collect', 'number-match'],
      science: ['search-the-room', 'which-animal'],
    },
    // English names of those games (the client says them with ar.games.<id>.title).
    gameNames: {
      'phonics-reach': 'Phonics Reach', 'beginning-sound': 'Beginning Sound', 'word-builder': 'Word Builder',
      'word-and-picture': 'Word & Picture', 'read-and-find': 'Read & Find', 'sentence-order': 'Sentence Order',
      'air-writing': 'Air Writing', 'follow-two': 'Follow Two Things', 'number-match': 'How Many?',
      'count-and-collect': 'Count & Collect', 'number-hunt': 'Whole-Body Number Hunt', 'money-shop': 'Money Shop',
      'coin-names': 'Which Coin?', 'time-of-day': 'When Do We?', 'find-shape': 'Find the Shape', 'shape-drawing': 'Shape Drawing',
      'big-or-small': 'Big or Small?', 'copy-the-pattern': 'Copy the Pattern', 'which-animal': 'Which Group?',
      'safe-or-not': 'Safe Hands', 'hot-sharp-safe': 'Hot, Sharp or Safe', 'listen-and-find': 'Listen & Find',
      'find-touch-colour': 'Find & Touch', 'search-the-room': 'Search the Room',
    },
  },
  // ── One progression model (LOOP-001, services/learning/player.js) ─────────
  // The player level comes from learning XP only, never from minutes.
  player: {
    xp: { firstTry: 10, right: 5, mastered: 50, discovery: 10, reviewRight: 5 },
    xpPerLevel: 100,
  },
  // ── The puppy's story (PUP-001, docs/learning/PUPPY-STORY.md) ──────────────
  // The puppy grows only from skills mastered (SkillMastery, mastery.isMastered). Nothing
  // here may ever read dates, days in a row or minutes: a test fails if it does. What
  // the puppy reached is kept (PuppyState), so a later miss never shrinks it.
  puppy: {
    // Stage s1 is where everyone starts; each later stage needs all of its conditions.
    stages: [
      { id: 's1', name: 'Tiny pup', mastered: 0, areas: 0 },
      { id: 's2', name: 'Curious pup', mastered: 1, areas: 1 },
      { id: 's3', name: 'Brave explorer', mastered: 4, areas: 2 },
      { id: 's4', name: 'Clever companion', mastered: 10, areas: 4 },
      { id: 's5', name: 'Hero dog', mastered: 20, areas: 4, wholeWorld: true },
    ],
    // A power (one per skill area) has a level from the skills mastered in that area.
    powerLevels: [1, 3, 6], // >= 1 mastered -> level 1, >= 3 -> 2, >= 6 -> 3
    // Chapter n of a world and skill area opens with this many skills mastered there.
    chapterNeeds: { 1: 1, 2: 2, 3: 4 },
    // The names a child picks from (a list, so no child types a real name or anything unkind).
    names: ['Biscuit', 'Sunny', 'Pip', 'Maple', 'Comet', 'Noodle', 'Pepper', 'Toffee', 'Ziggy', 'Honey', 'Scout', 'Bramble'],
    // Teaching the puppy (LOOP-007): after this many different skills taught, the puppy
    // becomes a "little teacher" (a story beat). Stages and powers do not change with it.
    teachBeat: 3,
  },
  // ── Teach the puppy (LOOP-007, services/learning/teach.js) ─────────────────
  // A mastered skill can be taught: the puppy tries `items` questions and gets `wrong` of
  // them wrong (fewer when the skill has too few wrong answers explained in its content),
  // the child marks them and picks why from up to `reasons` reasons. At most `maxSkills`
  // skills are offered at once. Marking right is review evidence; a mistake changes nothing.
  teach: { items: 3, wrong: 2, reasons: 3, maxSkills: 6, interactions: ['tap_mcq', 'true_false', 'drag_to_blank'] },
  limits: { goals: 10, goalText: 120, overrides: 30, misconceptions: 3, misconceptionText: 160, history: 26, rightItems: 6, journalWeeks: 26, discoveryLog: 30 },
}
