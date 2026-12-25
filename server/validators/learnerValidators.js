// What a learner's sign-in and learning logs may send (SEC-006: trust nothing the browser sends).
//
// express-validator, like every other form here (validators/ + middleware/validate.js,
// design guide §7.5): it is already a dependency, and a 400 from it has the same
// { success, message, errors } shape the app already shows. These chains check the
// TYPE of each field (an email is text, never an object such as { $ne: null }); the
// controllers keep their own messages for missing fields, and cap sizes (minutes, stars)
// rather than refuse them, so an answer the app queued while offline is never lost
// for an odd number. XP is never read from these bodies: the server works it out.
const { body } = require('express-validator')

// Present and not text: refused. Missing (or null): left to the controller's own message.
const text = (field, label, max = 500) => body(field).optional({ values: 'null' })
  .isString().withMessage(`${label} must be text`).bail()
  .isLength({ max }).withMessage(`${label} is too long`)
const textOrNumber = (field, label, max = 80) => body(field).optional({ values: 'null' })
  .custom((v) => (typeof v === 'string' && v.length <= max) || Number.isFinite(v)).withMessage(`${label} must be text or a number`)
const flag = (field) => body(field).optional({ values: 'null' }).isBoolean({ strict: true }).withMessage(`${field} must be true or false`)
const number = (field) => body(field).optional({ values: 'null' })
  .custom((v) => typeof v === 'number' && Number.isFinite(v)).withMessage(`${field} must be a number`)

const email = text('email', 'Email', 254)
const password = text('password', 'Password', 200)

// ── Sign-in (routes/auth.js) ──
const registerValidator = [text('name', 'Name', 200), email, password]
const verifyValidator = [email, textOrNumber('code', 'Code', 20)]
const loginValidator = [email, password]
const forgotValidator = [email]
const resetValidator = [email, textOrNumber('code', 'Code', 20), password]
const managedLoginValidator = [text('loginCode', 'Login code', 20)]

// ── Learning logs (routes/dashboard.js) ──
// `clientId` (middleware/idempotent.js) is accepted as before: text of 8-64 letters, digits, - or _
// when present; anything else simply is not used as a key.
const where = [text('module', 'module', 40), text('subject', 'subject', 40), text('mode', 'mode', 20)]

const logAnswerValidator = [
  ...where,
  text('question', 'question', 20000),
  text('correctAnswer', 'correctAnswer', 20000),
  text('status', 'status', 20),
  text('reason', 'reason', 60),
  text('misconception', 'misconception', 1000),
  text('topic', 'topic', 200),
  text('lang', 'lang', 10),
  text('roundId', 'roundId', 80),
  textOrNumber('questionId', 'questionId'),
  flag('correct'), flag('firstTry'), flag('uncertain'), flag('timedOut'),
  number('timeTaken'), number('hintsUsed'), number('supportStep'), number('position'),
]

const logSessionValidator = [
  ...where,
  text('kind', 'kind', 20),
  textOrNumber('questionId', 'questionId'),
  number('durationMinutes'), number('score'), flag('unheard'),
  body('startTime').optional({ values: 'null' }).isISO8601().withMessage('startTime must be a date'),
]

const logRoundValidator = [
  ...where,
  number('stars'), number('bonusStars'), number('totalStars'), number('durationMinutes'),
  body('questions').optional({ values: 'null' }).isInt({ min: 0 }).withMessage('questions must be a whole number'),
  body('scored').optional({ values: 'null' }).isInt({ min: 0 }).withMessage('scored must be a whole number'),
  flag('passed'),
]

module.exports = {
  registerValidator, verifyValidator, loginValidator, forgotValidator, resetValidator, managedLoginValidator,
  logAnswerValidator, logSessionValidator, logRoundValidator,
}
