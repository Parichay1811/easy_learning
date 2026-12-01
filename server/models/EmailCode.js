const mongoose = require('mongoose')

// A one-time code sent to an email address to prove it belongs to the person
// typing it (SEC-001). Learner data is keyed by email, so no password account
// gets a session until its address is proven.
//   signup: a new account waiting for its code. The name and password chosen at
//           sign-up wait here, not on a User, so a second sign-up for the same
//           address can never change the password the real owner will confirm.
//   verify: an older password account signing in before its address was proven.
//   reset:  "forgot my password".
// Only a keyed hash of the code is stored. Codes expire (TTL index), work once and
// stop working after a few wrong tries.
const schema = new mongoose.Schema({
  email: { type: String, required: true, lowercase: true, trim: true, index: true },
  purpose: { type: String, enum: ['signup', 'verify', 'reset'], required: true },
  codeHash: { type: String, required: true },
  name: { type: String, default: '' },
  passwordHash: { type: String, default: '' },
  attempts: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
}, { timestamps: true })

module.exports = mongoose.model('EmailCode', schema)
