const mongoose = require('mongoose')

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  // Proven by a code sent to the address (SEC-001). Accounts made before that
  // check existed have no value: they prove the address at their next sign-in.
  emailVerified: { type: Boolean, default: false },
  emailVerifiedAt: { type: Date, default: null },
}, { timestamps: true })

module.exports = mongoose.model('User', userSchema)
