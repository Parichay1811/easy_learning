const express = require('express')
const router = express.Router()
const { setSession, getSession, clearSession, register, verifyEmail, login, forgotPassword, resetPassword } = require('../controllers/authController')
const { rateLimit } = require('../middleware/rateLimit')
const validate = require('../middleware/validate')
const v = require('../validators/learnerValidators')

// Firebase / Google OAuth session cookie routes
router.post('/session', setSession)
router.get('/session', getSession)
router.delete('/session', clearSession)

// Email + password (SEC-001): no session until a code sent to the address comes back.
// Each body is checked first (validators/learnerValidators.js: an email is text, never an object).
// Guessing codes is limited per address as well as per client (server.js).
const perAddress = (prefix) => (req) => `${prefix}|${String(req.body?.email || '').trim().toLowerCase().slice(0, 254)}`
const codeTries = (prefix) => rateLimit({ windowMs: 60 * 60_000, max: 10, key: perAddress(prefix), message: 'Too many tries for this address. Please wait an hour, then ask for a new code.' })
router.post('/register', v.registerValidator, validate, register)
router.post('/verify', v.verifyValidator, validate, codeTries('verify'), verifyEmail)
router.post('/login', v.loginValidator, validate, login)
router.post('/forgot', v.forgotValidator, validate, rateLimit({ windowMs: 60 * 60_000, max: 5, key: perAddress('forgot'), message: 'Too many requests for this address. Please try again later.' }), forgotPassword)
router.post('/reset', v.resetValidator, validate, codeTries('reset'), resetPassword)

// Managed learners (no email): login code + picture password (FND-011)
const { managedLogin, managedPictures } = require('../controllers/managedLoginController')
router.post('/managed-login', v.managedLoginValidator, validate, managedLogin)
router.get('/managed-pictures', managedPictures)

// Stay signed in until sign-out: a still-valid token is swapped for a fresh one (any role
// but Learnigo staff), after checking the account is still active.
const { renewSession } = require('../controllers/sessionRenewController')
router.post('/renew', rateLimit({ windowMs: 60_000, max: 30 }), renewSession)

module.exports = router
