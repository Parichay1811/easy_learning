// The server marks a logged answer itself (SEC-006: trust nothing the browser sends).
//
// The app marks each answer in the browser (utils/scoreAnswer.js, the same checker
// as the client's) and logs the result with POST /api/dashboard/log-answer. A body
// that says "correct" for a wrong answer would otherwise count as right: XP,
// stars, mastery, badges and what parents and teachers see. When the question is
// in the bank, the server checks the logged answer with the same checker and a
// "correct" it cannot confirm is recorded as the server found it.
//
// The browser's mark is kept when the server cannot do better:
//   - the question is not found (teacher test items, unknown ids): logged, as before;
//   - practice-only questions (graded: false): nothing there counts for mastery,
//     and a Warrior round marks some of them in a way only the browser can;
//   - the browser said wrong, close or "not heard": a learner can only lose by it.
// A question in another language is checked in every language it has (the one the
// learner chose first), so a right answer in any of them stays right.
const { checkAnswer } = require('../../utils/scoreAnswer')
const { applyQuestionTranslation } = require('../../utils/applyQuestionTranslation')
const { answerStatus } = require('./mastery')
const store = require('./store')
const cfg = require('../../config/learning')

// XP for a right answer: the question's points (1 to 100), 10 when it has none (the client's rule).
const DEFAULT_POINTS = 10
const pointsOf = (q) => {
  const n = Number(q?.points)
  return Number.isFinite(n) && n >= 1 ? Math.min(100, Math.round(n)) : DEFAULT_POINTS
}

const LANG_RE = /^[a-z]{2}(-[a-z]{2})?$/

// Where the logged question is: { module, subject, questionId } or null when the body cannot name one.
function questionRef(body) {
  const module = String(body?.module || '').toLowerCase()
  const subject = String(body?.subject || '').toLowerCase()
  const raw = body?.questionId
  const questionId = typeof raw === 'number' && Number.isInteger(raw) ? String(raw) : raw
  if (!cfg.MODULES.includes(module) || !cfg.SUBJECTS.includes(subject) || typeof questionId !== 'string' || !questionId) return null
  return { module, subject, questionId }
}

// The bank question a body names (the whole document), or null.
async function findLogged(email, body) {
  const ref = questionRef(body)
  if (!ref) return null
  return store.findQuestion(String(email || '').toLowerCase(), ref.module, ref.subject, ref.questionId, { fields: null })
}

// The app sends structured answers (lists, pairs, bins, speech) as JSON text: both forms are tried.
function answerForms(userAnswer) {
  const forms = [userAnswer]
  if (typeof userAnswer === 'string' && /^\s*[[{"]/.test(userAnswer)) {
    try { forms.push(JSON.parse(userAnswer)) } catch { /* plain text that starts with a bracket */ }
  }
  return forms
}

// The question as the learner may have seen it: in their language first, then English, then the others.
function questionForms(q, lang) {
  const langs = Object.keys(q.translations || {}).filter((l) => LANG_RE.test(l))
  const first = typeof lang === 'string' && LANG_RE.test(lang) ? lang : 'en'
  const order = [...new Set([first, 'en', ...langs])]
  return order.map((l) => applyQuestionTranslation({ ...q }, l))
}

// The best mark any form of the answer gets on any form of the question.
const RANK = { correct: 4, ungraded: 3, close: 2, incorrect: 1, uncertain: 0 }
function serverStatus(q, body) {
  let best = null
  for (const question of questionForms(q, body.lang)) {
    for (const answer of answerForms(body.userAnswer)) {
      let status
      try { status = checkAnswer(question, answer).status } catch { status = null }
      if (status && (best === null || RANK[status] > RANK[best])) best = status
      if (best === 'correct') return best
    }
  }
  return best
}

/**
 * The mark to record for a logged answer.
 *   -> { status, correct, points, found, changed }
 *   status/correct: the browser's, or the server's where it found the answer was not right;
 *   points: XP for this answer (0 unless correct; 0 for a placement check-in, mode "baseline");
 *   found: the question was in the bank; changed: the server's mark replaced the browser's.
 */
async function markLoggedAnswer(email, body) {
  const q = await findLogged(email, body).catch((err) => { console.error('log-answer: question lookup failed:', err.message); return null })
  // What the app says, read as the engine reads it (an old client's "correct" on a speaking
  // question is "not heard": it counted a failed microphone as right).
  const claimed = answerStatus(body, q)
  const claimedCorrect = claimed === 'correct' || (claimed === 'ungraded' && body.correct !== false)
  const xp = (right) => (right && body.mode !== 'baseline' ? pointsOf(q) : 0)
  if (!q) {
    const ref = questionRef(body)
    if (ref && claimedCorrect) console.warn(`log-answer: ${ref.module}/${ref.subject} question ${ref.questionId.slice(0, 80).replace(/[^\w.:-]/g, '?')} not found; the app's mark is kept`)
    return { status: claimed, correct: claimedCorrect, points: xp(claimedCorrect), found: false, changed: false }
  }
  if (!claimedCorrect || q.graded === false) return { status: claimed, correct: claimedCorrect, points: xp(claimedCorrect), found: true, changed: false }
  const server = serverStatus(q, body)
  if (server === 'incorrect' || server === 'close' || server === 'uncertain') {
    console.warn(`log-answer: ${q.id} marked "${server}" on the server, the app said "${claimed}"`)
    return { status: server, correct: false, points: 0, found: true, changed: true }
  }
  return { status: claimed, correct: true, points: xp(true), found: true, changed: false }
}

// XP for one answer logged as a session (log-session kind "answer", or an older
// client's session per answer): the question's points when it was right (score 100).
async function sessionAnswerPoints(email, body) {
  if (!(Number(body?.score) >= 100)) return 0
  const q = await findLogged(email, body).catch(() => null)
  return pointsOf(q)
}

module.exports = { markLoggedAnswer, sessionAnswerPoints, pointsOf, serverStatus, answerForms, DEFAULT_POINTS }
