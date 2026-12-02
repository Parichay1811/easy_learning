const mongoose = require('mongoose')

// A learner's request the app may send more than once (SPD-006): an answer, a session or
// a round result kept in the device's outbox and retried until it arrives. The first
// reply is kept for 72 hours and returned again for a repeat, so nothing counts twice.
const schema = new mongoose.Schema({
  key: { type: String, required: true, unique: true }, // learner | route | client id
  route: { type: String, required: true },
  status: { type: String, enum: ['pending', 'done'], default: 'pending' },
  code: { type: Number, default: 200 },
  body: { type: mongoose.Schema.Types.Mixed, default: null },
  createdAt: { type: Date, default: Date.now, expires: 72 * 60 * 60 },
})

module.exports = mongoose.models.IdempotencyKey || mongoose.model('IdempotencyKey', schema)
