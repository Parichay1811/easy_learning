const mongoose = require('mongoose')

const studentRoundSchema = new mongoose.Schema({
  // Lower-case like every other learner collection (older rows: scripts/migrations/2026-12-02-lowercase-answer-emails.js).
  email:       { type: String, required: true, index: true, lowercase: true, trim: true },
  module:      { type: String, required: true },
  subject:     { type: String, default: 'general' },
  mode:        { type: String, enum: ['practice', 'warrior', 'challenge', 'discovery'], default: 'practice' },
  stars:       { type: Number, default: 0 },      // correct answers (0-10)
  bonusStars:  { type: Number, default: 0 },      // warrior speed bonus
  totalStars:  { type: Number, default: 0 },      // stars + bonusStars
  passed:      { type: Boolean, default: null },  // warrior only: stars >= 6
  // What the round's score was out of (newer clients). 0: nothing could be scored (every item
  // skipped because the microphone heard nothing): time spent, not a round of learning.
  scored:      { type: Number, default: null },
  completedAt: { type: Date, default: Date.now },
})

module.exports = mongoose.model('StudentRound', studentRoundSchema)
