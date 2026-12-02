#!/usr/bin/env node
// Lower-cases the learner email on StudentAnswer and StudentRound (CMP-001). Every other learner
// collection stores the email lower-case; these two did not, so a learner who once signed in
// as "Ana@Example.com" had rows an erasure or export by "ana@example.com" could not find. The
// models now lower-case new rows; this fixes the ones written before.
//
//   node scripts/migrations/2026-12-02-lowercase-answer-emails.js           dry run: counts only
//   node scripts/migrations/2026-12-02-lowercase-answer-emails.js --apply   rewrite the emails
//   options: --uri <mongodb uri> (default MONGODB_URI from server/.env)
//
// Safety: only the `email` field of rows whose email has a capital letter or surrounding
// spaces changes, to the same address in lower case without the spaces. No row is added or
// deleted, nothing else is read or written, and running it twice changes nothing the second time.
const mongoose = require('mongoose')

const COLLECTIONS = ['studentanswers', 'studentrounds']
const NEEDS_FIX = { email: { $regex: /[A-Z]|^\s|\s$/ } }
const FIXED = [{ $set: { email: { $toLower: { $trim: { input: '$email' } } } } }]

// How many rows in each collection would change: { studentanswers: n, studentrounds: n }.
async function plan(db) {
  const out = {}
  for (const c of COLLECTIONS) out[c] = await db.collection(c).countDocuments(NEEDS_FIX)
  return out
}

// Rewrites them. -> { studentanswers: modified, studentrounds: modified }
async function apply(db) {
  const out = {}
  for (const c of COLLECTIONS) out[c] = (await db.collection(c).updateMany(NEEDS_FIX, FIXED)).modifiedCount
  return out
}

async function main() {
  require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') })
  const argv = process.argv.slice(2)
  const at = argv.indexOf('--uri')
  const uri = at >= 0 ? argv[at + 1] : process.env.MONGODB_URI
  if (!uri) throw new Error('No database: set MONGODB_URI or pass --uri')
  const conn = await mongoose.createConnection(uri).asPromise()
  try {
    if (!argv.includes('--apply')) {
      const p = await plan(conn.db)
      for (const [c, n] of Object.entries(p)) console.log(`${c}: ${n} row(s) with a capital letter or spaces in the email`)
      console.log('Dry run: nothing written. Re-run with --apply to lower-case them.')
    } else {
      const done = await apply(conn.db)
      for (const [c, n] of Object.entries(done)) console.log(`${c}: ${n} row(s) lower-cased`)
    }
  } finally {
    await conn.close()
  }
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1) })

module.exports = { plan, apply, COLLECTIONS }
