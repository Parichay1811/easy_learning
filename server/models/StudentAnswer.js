const mongoose = require('mongoose')
const retention = require('../config/retention')

const studentAnswerSchema = new mongoose.Schema({
  // Lower-case like every other learner collection, so erasure and export by email find every row
  // (rows written before this was set: scripts/migrations/2026-12-02-lowercase-answer-emails.js).
  email:         { type: String, required: true, index: true, lowercase: true, trim: true },
  module:        { type: String, required: true },
  subject:       { type: String, default: 'general' },
  question:      { type: String, default: '' },
  userAnswer:    { type: String, default: '' },
  correctAnswer: { type: String, default: '' },
  correct:       { type: Boolean, required: true },
  xpEarned:     { type: Number, default: 0 },
  timeTaken:    { type: Number, default: null },
  mode:         { type: String, default: 'practice' },
  timestamp:    { type: Date, default: Date.now },
  // Which bank question this was and its topic (for the parent's question review, PAR-033).
  questionId:   { type: String, default: null },
  topic:        { type: String, default: null },
  hintsUsed:    { type: Number, default: 0 },
})
studentAnswerSchema.index({ email: 1, timestamp: -1 })
// Raw answers are deleted after config/retention.js answersDays (2 years); see docs/DATA-MAP.md.
studentAnswerSchema.index({ timestamp: 1 }, { expireAfterSeconds: retention.seconds(retention.answersDays) })

module.exports = mongoose.model('StudentAnswer', studentAnswerSchema)
