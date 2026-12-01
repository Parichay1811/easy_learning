const mongoose = require('mongoose')
const cfg = require('../../config/social')
const learn = require('../../config/learning')

// The same round for two learners, each in their own time (G-508, G-515).
//   buddy     two friends; the result is one shared total
//   friendly  two friends side by side; the higher score gets a ribbon, both keep their stars
//   mystery   someone new at the same level, shown by nickname and avatar only
// Only question ids are kept, never answers. There is no clock anywhere in it.
const playerSchema = new mongoose.Schema({
  email: { type: String, required: true, lowercase: true },
  stars: { type: Number, default: null }, // null until played
  total: { type: Number, default: null },
  firstTry: { type: Number, default: 0 }, // right first time, no hint
  playedAt: { type: Date, default: null },
  seenResult: { type: Boolean, default: false },
}, { _id: false })

const schema = new mongoose.Schema({
  kind: { type: String, enum: ['buddy', 'friendly', 'mystery'], required: true },
  subject: { type: String, enum: learn.SUBJECTS, required: true },
  module: { type: String, enum: cfg.match.modules, required: true },
  level: { type: Number, default: 1 },
  items: [{ _id: false, q: String, oid: mongoose.Schema.Types.ObjectId }],
  emails: { type: [String], required: true }, // one (a mystery round waiting for a partner) or two
  players: { type: [playerSchema], default: [] },
  createdBy: { type: String, required: true, lowercase: true }, // the host: picks the round
  // What the friend would have liked instead (they asked while the host's round was waiting):
  // shown to the host as a suggestion for the next round, never changes this one.
  suggestion: {
    type: new mongoose.Schema({ by: String, kind: String, subject: String, module: String, at: Date }, { _id: false }),
    default: null,
  },
  status: { type: String, enum: ['open', 'done'], default: 'open' },
  doneAt: { type: Date, default: null },
  expiresAt: { type: Date, required: true },
}, { timestamps: true, versionKey: false })

schema.index({ emails: 1, status: 1, createdAt: -1 })
schema.index({ kind: 1, status: 1, subject: 1, module: 1, level: 1 })
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

module.exports = mongoose.model('BuddyMatch', schema)
