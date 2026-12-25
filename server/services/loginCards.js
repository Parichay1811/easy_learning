// Login cards for school learners without email (FND-011, TCH-011, ADM-021). A teacher (or
// a school admin) creates managed learners, or makes a card for a roster row that has no
// email yet, and makes a new card when one is lost. Built on services/managedLearners.js.
//
// The clear code and pictures leave the server once, in the answer that makes them (sent
// with Cache-Control: no-store), and are never logged or put in a URL. Only hashes are kept,
// so "print again" always means a new card, and the old card stops working.
//
//   signInStates(orgId, students)                        -> Map(studentId -> { signIn, lastLoginAt })
//   readNewLearners(rows)                                -> [{ name, age }] or throws 400 with `rows`
//   createCards(req, { orgId, batch, learners, role, actorId })     -> { cards }
//   renewCards(req, { orgId, students, batchId, role, actorId })    -> { cards, skipped }
const ManagedLearner = require('../models/ManagedLearner')
const Student = require('../models/admin/Student')
const batchService = require('./batchService')
const { createManagedLearner, resetManagedLogin, isManagedEmail } = require('./managedLearners')
const { createLimiter } = require('../utils/guardianLink')
const { audit } = require('../utils/audit')

// A class at a time: enough for any group, small enough that the bcrypt work stays short.
const MAX_PER_REQUEST = 40
// Per adult: card requests in 15 minutes. Making cards is cheap to ask for and costly to
// answer (bcrypt per card), and each one invalidates a child's previous card.
const limiter = createLimiter({ max: 15, windowMs: 15 * 60 * 1000 })

class CardError extends Error {
  constructor(status, message, extra = {}) { super(message); this.status = status; Object.assign(this, extra) }
}

// true = allowed (and counted).
const takeRequest = (role, actorId) => limiter.take(`${role}:${actorId}`)
function assertRate(role, actorId) {
  if (!takeRequest(role, actorId)) throw new CardError(429, 'You made a lot of login cards just now. Please wait a few minutes and try again.', { code: 'RATE_LIMIT' })
}

// How each roster row signs in:
//   card    : a login card this school made (a teacher or admin can make a new one)
//   family  : a login card a parent made; only the parent can replace it
//   email   : their own email sign-in
//   pending : an email invite is waiting for the learner's yes (SEC-002)
//   none    : no way to sign in yet (a card can be made)
async function signInStates(orgId, students) {
  const managed = students.filter((s) => isManagedEmail(s.email)).map((s) => s.email)
  const learners = managed.length ? await ManagedLearner.find({ email: { $in: managed } }).select('email orgId status lastLoginAt').lean() : []
  const byEmail = new Map(learners.map((l) => [l.email, l]))
  const out = new Map()
  for (const s of students) {
    let signIn = 'none'
    let lastLoginAt = null
    if (s.email && isManagedEmail(s.email)) {
      const l = byEmail.get(s.email)
      signIn = l && String(l.orgId || '') === String(orgId) ? 'card' : 'family'
      lastLoginAt = l?.lastLoginAt || null
    } else if (s.email) signIn = 'email'
    else if (s.pendingEmail) signIn = 'pending'
    out.set(String(s._id), { signIn, lastLoginAt })
  }
  return out
}

// rows: [{ name, age }] as typed by the adult. Age is optional (3 to 18).
function readNewLearners(rows) {
  if (!Array.isArray(rows) || !rows.length) throw new CardError(400, 'Add at least one name')
  if (rows.length > MAX_PER_REQUEST) throw new CardError(400, `Up to ${MAX_PER_REQUEST} login cards at a time`)
  const problems = []
  const learners = rows.map((r, i) => {
    const name = String(r?.name ?? '').trim().replace(/\s+/g, ' ')
    const rawAge = r?.age
    const age = rawAge === '' || rawAge == null ? null : Number(rawAge)
    if (!name) problems.push({ row: i + 1, message: 'Name is missing' })
    else if (name.length > 60) problems.push({ row: i + 1, message: 'Names can be up to 60 letters' })
    if (age !== null && (!Number.isInteger(age) || age < 3 || age > 18)) problems.push({ row: i + 1, message: 'Age must be a whole number from 3 to 18' })
    return { name, age }
  })
  if (problems.length) throw new CardError(400, 'Some names need fixing', { code: 'BAD_ROWS', rows: problems })
  return learners
}

const cardOf = (student, loginCode, picturePassword) => ({ studentId: String(student._id), name: student.name, loginCode, pictures: picturePassword })

// New learners in a group, one card each. All or nothing: if anything fails, every learner
// and roster row made by this call is removed again.
async function createCards(req, { orgId, batch, learners, role, actorId }) {
  const made = []
  try {
    for (const l of learners) {
      const { learner, loginCode, picturePassword, student } = await createManagedLearner({
        name: l.name, age: l.age, avatar: '', createdByRole: role, createdById: actorId, orgId, batchId: batch._id,
      })
      made.push({ learner, student, card: cardOf(student, loginCode, picturePassword) })
    }
    await batchService.addStudentsToBatch(batch._id, made.map((m) => m.student._id))
  } catch (err) {
    await ManagedLearner.deleteMany({ _id: { $in: made.map((m) => m.learner._id) } })
    await Student.deleteMany({ _id: { $in: made.map((m) => m.student._id) } })
    throw err
  }
  for (const m of made) {
    await audit(req, 'learner.managed_create', { targetType: 'learner', targetId: String(m.learner._id), orgId, meta: { studentId: String(m.student._id), groupId: String(batch._id) } })
  }
  return { cards: made.map((m) => m.card) }
}

// A card for each chosen roster row: a new card for one this school made (the old card stops
// working), a first card for a row with no way to sign in. Others are skipped with a reason.
async function renewCards(req, { orgId, students, batchId = null, role, actorId }) {
  const states = await signInStates(orgId, students)
  const cards = []
  const skipped = []
  for (const s of students) {
    const { signIn } = states.get(String(s._id))
    if (s.status === 'inactive') { skipped.push({ studentId: String(s._id), name: s.name, reason: 'inactive' }); continue }
    if (signIn === 'card') {
      const learner = await ManagedLearner.findOne({ email: s.email, orgId: String(orgId) })
      if (!learner || learner.status !== 'active') { skipped.push({ studentId: String(s._id), name: s.name, reason: 'disabled' }); continue }
      const { loginCode, picturePassword } = await resetManagedLogin(learner._id)
      await audit(req, 'learner.managed_reset', { targetType: 'learner', targetId: String(learner._id), orgId, meta: { studentId: String(s._id), ...(batchId ? { groupId: String(batchId) } : {}) } })
      cards.push(cardOf(s, loginCode, picturePassword))
    } else if (signIn === 'none') {
      try {
        const { learner, loginCode, picturePassword } = await createManagedLearner({
          name: s.name, age: s.age >= 3 && s.age <= 18 ? s.age : null, avatar: '', createdByRole: role, createdById: actorId, orgId, batchId, studentId: s._id,
        })
        await audit(req, 'learner.managed_create', { targetType: 'learner', targetId: String(learner._id), orgId, meta: { studentId: String(s._id), ...(batchId ? { groupId: String(batchId) } : {}) } })
        cards.push(cardOf(s, loginCode, picturePassword))
      } catch (err) {
        if (err.status !== 409) throw err
        skipped.push({ studentId: String(s._id), name: s.name, reason: 'email' })
      }
    } else {
      skipped.push({ studentId: String(s._id), name: s.name, reason: signIn })
    }
  }
  return { cards, skipped }
}

// The page that opens the picture sign-in. No code or name in it: it is safe on paper and in a QR.
const signInUrl = (appUrl) => `${appUrl}/login?classcode=1`

module.exports = { MAX_PER_REQUEST, CardError, takeRequest, assertRate, signInStates, readNewLearners, createCards, renewCards, signInUrl }
