const mongoose = require('mongoose')

// What a learner's puppy has reached (PUP-001, services/learning/puppy.js). Everything is
// worked out from the skills mastered; this row only remembers the highest of each, so
// nothing the child earned is ever taken away (a later miss, or time away, changes
// nothing). `seenStage` is the stage whose growth moment the child has already watched.
const schema = new mongoose.Schema({
  email: { type: String, required: true, lowercase: true, trim: true, unique: true },
  name: { type: String, default: '' }, // picked from config.puppy.names
  stage: { type: Number, default: 0 }, // index into config.puppy.stages, never lowered
  seenStage: { type: Number, default: 0 },
  powers: { // per skill area, never lowered
    listen: { type: Number, default: 0 },
    read: { type: Number, default: 0 },
    write: { type: Number, default: 0 },
    speak: { type: Number, default: 0 },
  },
  opened: { type: [String], default: [] }, // chapter ids ever opened (unlocked)
  seen: { type: [String], default: [] }, // chapter ids watched to the end
  // Teaching the puppy (LOOP-007, services/learning/teach.js): the different skills the child
  // taught it with every answer marked right (a count, never taken away), and how many lessons
  // went that way (only to give the next lesson different questions).
  taught: { type: [String], default: [] },
  lessons: { type: Number, default: 0 },
}, { timestamps: true })

module.exports = mongoose.models.PuppyState || mongoose.model('PuppyState', schema)
