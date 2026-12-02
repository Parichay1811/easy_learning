// /api/learn — the learner's adaptive learning (controllers/learnController.js).
const express = require('express')
const router = express.Router()
const { dashboardAuth } = require('../middleware/authMiddleware')
const c = require('../controllers/learnController')

router.use(dashboardAuth)

router.get('/profile', c.getProfile)
router.put('/profile', c.putProfile)
router.delete('/profile', c.deleteProfile)
router.post('/suggestions/:id', c.answerSuggestion)
router.get('/round', c.getRound)
router.delete('/round/resume', c.deleteResume)
router.get('/welcome', c.getWelcome)
router.get('/next', c.getNext)
router.get('/discovery', c.getDiscovery)
router.get('/journey', c.getJourney)
router.get('/decisions', c.getDecisions)
router.get('/baseline', c.getBaseline)
router.post('/baseline', c.postBaseline)
router.get('/companion', c.getCompanion)
// The puppy's story (PUP-001, docs/learning/PUPPY-STORY.md)
router.get('/puppy', c.getPuppy)
router.put('/puppy/name', c.putPuppyName)
router.post('/puppy/seen', c.postPuppySeen)

module.exports = router
