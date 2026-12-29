const mongoose = require('mongoose')

// A teacher's message to one learner: one row per learner, so a message to a whole group is
// one `sendId` with a row for each of them. The learner answers with a ready-made reply
// (REPLIES), never free text. Verified parents see what teachers write (controllers/
// classNotesController.js). Kept 180 days.
const REPLIES = ['thanks', 'ok', 'done', 'help']

const schema = new mongoose.Schema({
  sendId: { type: String, required: true },
  orgId: { type: String, required: true },
  orgName: { type: String, default: '' },
  tutorId: { type: String, required: true },
  teacherName: { type: String, default: '' },
  groupId: { type: String, default: '' },
  groupName: { type: String, default: '' },
  whole: { type: Boolean, default: false },      // sent to the whole group
  studentId: { type: String, required: true },
  email: { type: String, required: true, lowercase: true, trim: true },   // the learner's
  body: { type: String, required: true, maxlength: 500 },
  readAt: { type: Date, default: null },
  reply: { type: String, enum: ['', ...REPLIES], default: '' },
  repliedAt: { type: Date, default: null },
}, { timestamps: true })

schema.index({ email: 1, createdAt: -1 })
schema.index({ orgId: 1, tutorId: 1, groupId: 1, createdAt: -1 })
schema.index({ sendId: 1 })
schema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 180 })

module.exports = mongoose.model('ClassNote', schema)
module.exports.REPLIES = REPLIES
