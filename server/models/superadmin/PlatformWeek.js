const mongoose = require('mongoose')
const superAdminDb = require('../../db/superAdminDb')

// Return and learning for one week of the whole platform (OPS-008), written by the daily
// `platform.weeks` job (services/platformWeeks.js) so the console page reads a few small
// documents instead of scanning rollups. Counts only: no email, no id, nothing about one
// child. The definitions are in utils/metrics.js (PLATFORM_WEEK_METRICS).
const { Mixed } = mongoose.Schema.Types

const schema = new mongoose.Schema({
  week: { type: String, required: true, unique: true }, // Monday, YYYY-MM-DD
  partial: { type: Boolean, default: false }, // the week was not over when this was computed
  computedAt: { type: Date, default: Date.now },
  active: { type: Number, default: 0 }, // learners with a learning day that week
  newLearners: { type: Number, default: 0 },
  returned: { type: [Mixed], default: [] }, // [{ day: 1 | 7 | 30, eligible, back, pending }]
  learningDays: { type: Mixed, default: {} }, // { learners, days, hist: [learners with 1..7 days] }
  learningWeeks: { type: Mixed, default: {} }, // { active, threePlus, movedForward, both }
  rounds: { type: Mixed, default: {} }, // { started, finished, completed }
  reviews: { type: Mixed, default: {} }, // { due, firstTry }
  minutesPerVisit: { type: [Mixed], default: [] }, // [{ band, visits, median }]
  quietHours: { type: Mixed, default: {} }, // { visits, inQuiet, familyHours }
  excluded: { type: Mixed, default: {} }, // { demo, staff }: learners left out that week
}, { versionKey: false, minimize: false })

module.exports = superAdminDb.models.PlatformWeek || superAdminDb.model('PlatformWeek', schema)
