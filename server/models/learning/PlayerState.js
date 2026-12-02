const mongoose = require('mongoose')

// LOOP-001: the player level now comes from learning only. The XP a learner had under
// the earlier count (StudentActivity.totalXP) is kept here the first time their player
// view is built, and the level shown never goes below it, so nobody loses anything.
const schema = new mongoose.Schema({
  email: { type: String, required: true, lowercase: true, trim: true, unique: true },
  legacyXp: { type: Number, default: 0 },
}, { timestamps: true })

module.exports = mongoose.models.PlayerState || mongoose.model('PlayerState', schema)
