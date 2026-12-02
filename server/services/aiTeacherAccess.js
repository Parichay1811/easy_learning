// Who may talk to the AI Teacher (AIX-001). The grown-up's switch is checked
// here, on the server, before a question (/ask) or a recording (/asr) is
// forwarded to the assistant: hiding the button is only a courtesy.
//
//   a learner            the switch in services/social/guard.js (aiTeacherStanding):
//                        off under 13, or when nobody told us their age, until a grown-up
//                        switches it on; on from 13 unless a grown-up switched it off
//   a grown-up           (parent, teacher, school) yes
//   nobody signed in     no: we cannot know their age
//
// GET /api/ai-assistant/access answers the same question for the page, so it can
// hide "Ask AI" and never offer to start: { allowed, reason }.
// Everything else the assistant serves (the site narrator's /tts, topic lists,
// /health) is not a conversation and is not gated here.
const jwt = require('jsonwebtoken')
const { aiTeacherStanding } = require('./social/guard')
const { pathOf } = require('./aiAssistant')

const GATED = new Set(['/ask', '/asr'])

const verify = (token, secret) => {
  if (!secret) return null
  try { return jwt.verify(token, secret) } catch { return null }
}

// -> { kind: 'learner', email } | { kind: 'adult', role } | { kind: 'nobody' }.
// A learner's session is tried first, so a shared family device where a child is
// signed in is the child's, even with a parent signed in too.
function whoIsAsking(req) {
  const auth = req.headers.authorization
  const token = typeof auth === 'string' && auth.startsWith('Bearer ') ? auth.slice(7) : null
  if (token) {
    const learner = verify(token, process.env.JWT_SECRET)
    if (learner?.email) return { kind: 'learner', email: String(learner.email) }
    for (const [role, secret] of [['parent', process.env.PARENT_JWT_SECRET], ['teacher', process.env.TEACHER_JWT_SECRET], ['admin', process.env.ADMIN_JWT_SECRET]]) {
      if (verify(token, secret)) return { kind: 'adult', role }
    }
  }
  // A Google sign-in's session cookie (signed, so it cannot be made up: middleware/authMiddleware.js).
  const raw = req.signedCookies?.user_session
  if (raw) {
    try {
      const user = JSON.parse(raw)
      if (user?.email) return { kind: 'learner', email: String(user.email) }
    } catch { /* not a session */ }
  }
  return { kind: 'nobody' }
}

// -> { allowed, reason }: reason is 'adult', 'age', 'grown_up_on' when allowed;
// 'sign_in', 'no_grown_up' or 'grown_up' when not.
async function accessFor(req) {
  const who = whoIsAsking(req)
  if (who.kind === 'adult') return { allowed: true, reason: 'adult' }
  if (who.kind === 'nobody') return { allowed: false, reason: 'sign_in' }
  const s = await aiTeacherStanding(who.email)
  return { allowed: s.on, reason: s.reason }
}

// Express middleware, mounted at /api/ai-assistant after the operator guard and
// before the proxy. `access` can be swapped in tests.
function aiTeacherGate({ access = accessFor } = {}) {
  return async (req, res, next) => {
    const p = pathOf(req.url)
    const isAccess = p === '/access' && req.method === 'GET'
    if (!isAccess && !GATED.has(p)) return next()
    try {
      const a = await access(req)
      res.set('Cache-Control', 'no-store')
      if (isAccess) return res.json(a)
      if (!a.allowed) return res.status(403).json({ success: false, code: 'AI_TEACHER_OFF', reason: a.reason, message: 'A grown-up needs to switch on the AI Teacher.' })
      // The assistant does not need to know who asked.
      delete req.headers.authorization
      next()
    } catch (err) {
      console.error('ai teacher access:', err.message)
      res.status(503).json({ success: false, message: 'The AI Teacher is not available right now.' })
    }
  }
}

module.exports = { aiTeacherGate, accessFor, whoIsAsking, GATED }
