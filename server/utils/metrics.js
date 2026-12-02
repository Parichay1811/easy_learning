// The metrics dictionary (FND-041): one definition of every number the
// dashboards show, so Parent, Teacher, Admin and Super Admin always agree.
// `GET /api/meta/metrics` serves this to the client for tooltips.
const MASTERY_MIN_ANSWERS = 5

const METRICS = {
  activeTime: { label: 'Active time', unit: 'min', help: 'Time spent learning. Idle gaps are not counted.' },
  activeDays: { label: 'Active days', unit: 'days', help: 'Days with at least one answered question or 3 minutes of learning.' },
  streak: { label: 'Streak', unit: 'days', help: 'Days in a row with learning, in the learner\'s own timezone.' },
  accuracy: { label: 'Accuracy', unit: '%', help: 'Correct answers divided by answers given.' },
  speed: { label: 'Speed', unit: 'sec', help: 'Average time to answer a question.' },
  // An ACCURACY band of a subject and skill area, from the share of right answers. It is not
  // the learning engine's mastery of a skill (services/learning/mastery.js isMastered: a high
  // average plus right answers on different questions and days). The key and its values
  // (not_started, learning, practising, mastered) stay as they are because the parent,
  // teacher and school pages read them; only the label says what it really is (OPS-008).
  mastery: { label: 'Accuracy', unit: 'band', help: `Share of right answers in a subject and skill area, in bands: Not started (under ${MASTERY_MIN_ANSWERS} answers), Learning (below 50 %), Practising (50 to 79 %), 80 % and over. This is not the mastery of a skill, which needs right answers on different questions and days.` },
  growth: { label: 'Growth', unit: 'pts', help: 'Change compared with the previous period of the same length.' },
  consistency: { label: 'Consistency', unit: '%', help: 'Active days divided by days in the period.' },
  engagement: { label: 'Engagement', unit: '0-100', help: 'A mix of consistency (50 %), time against a 20 min a day goal (30 %) and answers given (20 %).' },
  atRisk: { label: 'Needs a nudge', unit: 'flag', help: 'No learning for 7 days, or accuracy down more than 15 points over two weeks.' },
}

// Return and learning by week (OPS-008): the platform figures the daily `platform.weeks`
// job stores (services/platformWeeks.js) and the console shows beside each table. Plain
// words, because staff read them; the code must keep to exactly these rules.
const PLATFORM_WEEK = {
  QUIET_DEFAULT: { start: '21:00', end: '07:00' },
  RETURN_DAYS: [1, 7, 30],
  LEARNING_WEEK_MIN_DAYS: 3,
}
const PLATFORM_WEEK_METRICS = {
  week: { label: 'Week', help: 'Monday to Sunday, on each learner\'s own calendar (their timezone). The current week is not finished and is marked as such. Demo and test accounts (addresses on reserved domains such as .test or example.com) and Learnigo staff are left out; managed learners (addresses ending in .invalid) are real children and are counted.' },
  learningDay: { label: 'Learning day', help: 'A day on which a learner answered at least one question or learned for 3 minutes or more (the same rule as "Active days" on every dashboard).' },
  newLearners: { label: 'New learners', help: 'Learners whose first ever learning day falls in that week.' },
  returned: { label: 'Back on day 1, 7 and 30', help: 'Of the new learners of that week: how many had a learning day exactly 1, 7 and 30 days after their first one (the usual day 1 / day 7 / day 30 return). A learner counts only once that day has passed (before today, UTC); until then the column shows how many are still to come.' },
  learningDays: { label: 'Learning days per learner', help: 'Learning days in the week divided by the learners with at least one learning day that week (at most 7).' },
  learningWeeks: { label: 'Learning weeks', help: `The north star: learners with ${PLATFORM_WEEK.LEARNING_WEEK_MIN_DAYS} or more learning days in the week who also moved at least one skill forward that week. A skill moved forward when the learning engine recorded a right answer on the first try without a hint (that always raises a skill's mastery unless it is already full), or when the skill became mastered that week. Sources: the weekly counts kept on each learner's profile (kept 26 weeks) and each skill's "mastered at" date, read on the learner's own calendar. Right answers with help are left out: they raise mastery only while it is below 75 %, and the counts do not say which.` },
  rounds: { label: 'Rounds started and finished', help: 'A round is started when its first answer arrives and finished when its last answer arrives (rounds the learning engine hands out). Counted from the version that added this (OPS-008); earlier weeks show 0. "All games" counts every finished round recorded by the games, including the AR games and Warrior rounds.' },
  reviews: { label: 'Reviews right first time', help: 'Answers on a skill whose spaced review was due, and how many of them were right on the first try without a hint. Counted from the version that added this (OPS-008); earlier weeks show 0.' },
  minutesPerVisit: { label: 'Minutes per visit', help: 'A visit is one learner\'s learning on one day (we keep no sign-in or sign-out times). The median of that day\'s active minutes, by the age band on the learner\'s profile (child, teen, adult, or not given). Days with answers but no measured minutes are left out.' },
  quietHours: { label: 'Visits in quiet hours', help: `Visits (learning days) with any learning in an hour inside quiet hours: the hours a family set for the child (the first set by any verified guardian), otherwise ${PLATFORM_WEEK.QUIET_DEFAULT.start} to ${PLATFORM_WEEK.QUIET_DEFAULT.end} in the learner's own time. Learning is kept by whole hours, so an hour counts when it starts inside the quiet hours.` },
}

const MODULES = ['listen', 'read', 'write', 'speak']
const SUBJECTS = ['english', 'maths', 'science']

const pct = (num, den) => (den > 0 ? Math.round((num / den) * 100) : null)

function masteryLevel(answered, accuracy) {
  if (!answered || answered < MASTERY_MIN_ANSWERS || accuracy == null) return 'not_started'
  if (accuracy >= 80) return 'mastered'
  if (accuracy >= 50) return 'practising'
  return 'learning'
}

// 0-100 from consistency, time against 20 min a day and answers (about 10 a day is full marks).
function engagementScore({ activeDays, days, minutes, answered }) {
  if (!days) return null
  const consistency = Math.min(1, activeDays / days)
  const time = Math.min(1, minutes / (20 * days))
  const work = Math.min(1, answered / (10 * days))
  return Math.round((consistency * 0.5 + time * 0.3 + work * 0.2) * 100)
}

module.exports = { METRICS, PLATFORM_WEEK, PLATFORM_WEEK_METRICS, MODULES, SUBJECTS, MASTERY_MIN_ANSWERS, pct, masteryLevel, engagementScore }
