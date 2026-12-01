const crypto = require('crypto')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const User = require('../models/User')
const EmailCode = require('../models/EmailCode')
const { sendMail } = require('../utils/mailer')
const { identityFromRequest } = require('../utils/firebaseToken')

// ── Session cookie helpers (used by Firebase / Google OAuth flow) ─────────────

const COOKIE_NAME = 'user_session'
const COOKIE_MAX_AGE = 30 * 24 * 60 * 60 * 1000 // 30 days, renewed on every visit (stay signed in until sign-out)

const setSession = async (req, res) => {
  // Identity comes from the verified Firebase token, never from the request body.
  const identity = await identityFromRequest(req, res)
  if (!identity) return
  const { uid, email, name, photoURL } = identity

  const sessionData = { uid, email, name, photoURL }

  // Signed, so the cookie can't be forged: dashboardAuth only trusts a valid signature.
  res.cookie(COOKIE_NAME, JSON.stringify(sessionData), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: COOKIE_MAX_AGE,
    signed: true,
  })

  const token = jwt.sign(
    { id: uid, email, name },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '30d' }
  )

  res.json({ success: true, message: 'Session set', token })
}

const getSession = (req, res) => {
  const raw = req.signedCookies && req.signedCookies[COOKIE_NAME]
  if (!raw) return res.json({ success: true, user: null })

  try {
    const user = JSON.parse(raw)
    res.json({ success: true, user })
  } catch {
    res.json({ success: true, user: null })
  }
}

const clearSession = (req, res) => {
  res.clearCookie(COOKIE_NAME, { httpOnly: true, sameSite: 'lax', signed: true })
  res.json({ success: true, message: 'Session cleared' })
}

// ── Manual JWT auth (email / password) ───────────────────────────────────────
//
// SEC-001: a learner's data is keyed by their email address, so a password
// account gets a session only once a code sent to that address has come back.
// Sign-up never says whether an address is already registered.

const MIN_PASSWORD = 8
const CODE_MINUTES = 30
const MAX_TRIES = 5          // wrong codes before a code stops working
const RESEND_SECONDS = 60    // at most one new code per address and purpose a minute
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const fail = (res, status, message, extra = {}) => res.status(status).json({ success: false, message, ...extra })
const normEmail = (v) => (typeof v === 'string' ? v.trim().toLowerCase() : '')
const validEmail = (e) => e.length <= 254 && EMAIL_RE.test(e)
const passwordProblem = (p) => (typeof p !== 'string' || p.length < MIN_PASSWORD
  ? `Password must be at least ${MIN_PASSWORD} characters`
  : p.length > 200 ? 'Password is too long' : '')

const codeKey = () => process.env.EMAIL_CODE_SECRET || process.env.JWT_SECRET
const hashCode = (purpose, email, code) => crypto.createHmac('sha256', codeKey()).update(`${purpose}|${email}|${code}`).digest('hex')
const sameHash = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b))

function issueToken(user) {
  return jwt.sign(
    { id: user._id, email: user.email, name: user.name },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '30d' }
  )
}
const signedIn = (res, user, status = 200) => res.status(status).json({
  success: true,
  token: issueToken(user),
  user: { id: user._id, name: user.name, email: user.email },
})

const MAIL = {
  signup: (code) => ({ subject: `Your Learnigo code: ${code}`, intro: 'Here is the code to finish making your Learnigo account.' }),
  verify: (code) => ({ subject: `Your Learnigo code: ${code}`, intro: 'Here is the code to confirm your email address and sign in to Learnigo.' }),
  reset: (code) => ({ subject: `Your Learnigo password code: ${code}`, intro: 'Here is the code to choose a new Learnigo password.' }),
}

// Makes a code and emails it, unless one for the same address and purpose went out
// less than a minute ago (the earlier code still works). `extra` holds the pending
// sign-up's name and password hash.
async function sendCode(email, purpose, extra = {}) {
  const recent = await EmailCode.exists({ email, purpose, createdAt: { $gt: new Date(Date.now() - RESEND_SECONDS * 1000) } })
  if (recent) return false
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0')
  await EmailCode.create({ email, purpose, codeHash: hashCode(purpose, email, code), expiresAt: new Date(Date.now() + CODE_MINUTES * 60_000), ...extra })
  const { subject, intro } = MAIL[purpose](code)
  const text = `${intro}\n\n${code}\n\nIt works once, for ${CODE_MINUTES} minutes. If you did not ask for it, you can ignore this email: nothing changes until the code is used.`
  const html = `<p>${intro}</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${code}</p><p>It works once, for ${CODE_MINUTES} minutes. If you did not ask for it, you can ignore this email: nothing changes until the code is used.</p>`
  await sendMail({ to: email, subject, text, html, kind: `auth-${purpose}` })
  return true
}

// The newest live code for this address and these purposes, if `code` matches it.
// A matching code is used up at once; a wrong one counts towards MAX_TRIES.
async function takeCode(email, purposes, code) {
  const doc = await EmailCode.findOne({ email, purpose: { $in: purposes }, expiresAt: { $gt: new Date() }, attempts: { $lt: MAX_TRIES } }).sort({ createdAt: -1 })
  if (!doc) return null
  if (!sameHash(doc.codeHash, hashCode(doc.purpose, email, code))) {
    await EmailCode.updateOne({ _id: doc._id }, { $inc: { attempts: 1 } })
    return null
  }
  const gone = await EmailCode.deleteOne({ _id: doc._id }) // used once, even by two requests at the same moment
  return gone.deletedCount === 1 ? doc : null
}

const BAD_CODE = 'That code is not right, or it has expired. Use the newest code we sent, or ask for a new one.'

// POST /api/auth/register { name, email, password } -> 202 { verify: true }
// The same answer whatever is already known about the address.
const register = async (req, res) => {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : ''
    const email = normEmail(req.body?.email)
    const password = req.body?.password
    if (!name || !email || !password) return fail(res, 400, 'name, email and password are required')
    if (!validEmail(email)) return fail(res, 400, 'Please enter a real email address')
    const problem = passwordProblem(password)
    if (problem) return fail(res, 400, problem)

    // Hashed either way, so the time taken does not tell whether the address is known.
    const passwordHash = await bcrypt.hash(password, 10)
    const existing = await User.findOne({ email }).select('emailVerified').lean()
    if (existing?.emailVerified) {
      // Tell the owner, not the person typing (who may not be the owner).
      if (!(await EmailCode.exists({ email, purpose: 'reset', createdAt: { $gt: new Date(Date.now() - RESEND_SECONDS * 1000) } }))) {
        await sendMail({
          to: email, kind: 'auth-exists', subject: 'You already have a Learnigo account',
          text: 'Someone (we hope you) tried to make a new Learnigo account with this email address. You already have one: sign in, or choose "Forgot password?" on the sign-in page to set a new password. If it was not you, you can ignore this email.',
        })
      }
    } else {
      await sendCode(email, 'signup', { name, passwordHash })
    }
    res.status(202).json({ success: true, verify: true, message: 'We sent a 6-digit code to that address. Enter it to finish.' })
  } catch (err) {
    console.error('register error:', err)
    fail(res, 500, 'Internal server error')
  }
}

// POST /api/auth/verify { email, code } -> a session, for a new account (signup)
// or an older account proving its address (verify).
const verifyEmail = async (req, res) => {
  try {
    const email = normEmail(req.body?.email)
    const code = String(req.body?.code ?? '').replace(/\s/g, '')
    if (!email || !/^\d{6}$/.test(code)) return fail(res, 400, BAD_CODE, { code: 'BAD_CODE' })
    const doc = await takeCode(email, ['signup', 'verify'], code)
    if (!doc) return fail(res, 400, BAD_CODE, { code: 'BAD_CODE' })

    let user = await User.findOne({ email })
    if (doc.purpose === 'signup') {
      // The address is proven, so the password chosen with this code is the owner's.
      if (user) { user.passwordHash = doc.passwordHash; if (doc.name) user.name = doc.name }
      else user = new User({ email, name: doc.name || email.split('@')[0], passwordHash: doc.passwordHash })
    } else if (!user) {
      return fail(res, 400, BAD_CODE, { code: 'BAD_CODE' })
    }
    user.emailVerified = true
    user.emailVerifiedAt = new Date()
    await user.save()
    await EmailCode.deleteMany({ email, purpose: { $in: ['signup', 'verify'] } })
    signedIn(res, user, doc.purpose === 'signup' ? 201 : 200)
  } catch (err) {
    console.error('verify error:', err)
    fail(res, 500, 'Internal server error')
  }
}

const login = async (req, res) => {
  try {
    const email = normEmail(req.body?.email)
    const password = req.body?.password
    if (!email || typeof password !== 'string' || !password) return fail(res, 400, 'email and password are required')

    const user = await User.findOne({ email })
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) return fail(res, 401, 'Invalid email or password')

    // An account made before addresses were checked proves its address first.
    if (!user.emailVerified) {
      await sendCode(email, 'verify')
      return fail(res, 403, 'Please confirm your email address: we sent a 6-digit code to it.', { code: 'EMAIL_NOT_VERIFIED', verify: true })
    }
    signedIn(res, user)
  } catch (err) {
    console.error('login error:', err)
    fail(res, 500, 'Internal server error')
  }
}

// POST /api/auth/forgot { email } -> 202, the same answer whether or not there is an account.
const forgotPassword = async (req, res) => {
  try {
    const email = normEmail(req.body?.email)
    if (!validEmail(email)) return fail(res, 400, 'Please enter a real email address')
    if (await User.exists({ email })) await sendCode(email, 'reset')
    res.status(202).json({ success: true, message: 'If there is an account with that address, we sent it a 6-digit code.' })
  } catch (err) {
    console.error('forgot error:', err)
    fail(res, 500, 'Internal server error')
  }
}

// POST /api/auth/reset { email, code, password } -> a session with the new password.
const resetPassword = async (req, res) => {
  try {
    const email = normEmail(req.body?.email)
    const code = String(req.body?.code ?? '').replace(/\s/g, '')
    const problem = passwordProblem(req.body?.password)
    if (problem) return fail(res, 400, problem)
    if (!email || !/^\d{6}$/.test(code)) return fail(res, 400, BAD_CODE, { code: 'BAD_CODE' })
    const doc = await takeCode(email, ['reset'], code)
    const user = doc && await User.findOne({ email })
    if (!user) return fail(res, 400, BAD_CODE, { code: 'BAD_CODE' })
    user.passwordHash = await bcrypt.hash(req.body.password, 10)
    user.emailVerified = true // the code proved the address
    user.emailVerifiedAt = user.emailVerifiedAt || new Date()
    await user.save()
    await EmailCode.deleteMany({ email, purpose: 'reset' })
    signedIn(res, user)
  } catch (err) {
    console.error('reset error:', err)
    fail(res, 500, 'Internal server error')
  }
}

module.exports = { setSession, getSession, clearSession, register, verifyEmail, login, forgotPassword, resetPassword, MIN_PASSWORD }
