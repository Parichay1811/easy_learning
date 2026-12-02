// A grown-up's own account (CMP-001): ask for it, or for the whole organisation, to be
// deleted after a 30-day grace period, and cancel that while it is pending. Parents,
// teachers, school admins and staff; a child's account is deleted by their parent
// (routes/parentFamily.js /children/:id/delete-request).
const express = require('express')
const router = express.Router()
const { anyAuth, requireRole } = require('../utils/actors')
const { rateLimit } = require('../utils/rateLimit')
const c = require('../controllers/accountDeletionController')

const grownUps = requireRole('parent', 'teacher', 'admin', 'staff')
const perActor = (req) => `${req.actor.role}:${req.actor.id}`

router.get('/deletion', anyAuth, grownUps, c.status)
router.post('/deletion', anyAuth, grownUps, rateLimit({ max: 10, windowMs: 60 * 60_000, key: perActor }), c.request)
router.delete('/deletion/:id', anyAuth, grownUps, c.cancel)

module.exports = router
