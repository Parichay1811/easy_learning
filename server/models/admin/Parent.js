const mongoose = require('mongoose')
const adminDb = require('../../db/adminDb')

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true },
  phone: { type: String, default: '' },
  orgId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
  studentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Student' }],
  // When the school listed each child for this parent, and when the parent was told on their
  // bell (once per child: utils/parentLinks.js). Rows older than this field are added when told.
  links: [{
    _id: false,
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student' },
    addedAt: { type: Date, default: Date.now },
    toldAt: { type: Date, default: null },
  }],
  consentGiven: { type: Boolean, default: false },
  status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  // Invited by a teacher (TCH-012): shows "Invited" until the parent signs in and is linked.
  invitedAt: { type: Date, default: null },
  invitedByTutorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tutor', default: null },
}, { timestamps: true })

// A parent's own dashboard looks up the schools that listed their email (utils/parentLinks.js).
schema.index({ email: 1, status: 1 })

module.exports = adminDb.model('Parent', schema)
