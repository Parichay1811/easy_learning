// Parent family, insight, report and privacy routes. Mounted inside the parent
// router (after parentAuth) by routes/parent.js: `require('./parentFamily')(router)`.
const fam = require('../controllers/parentFamilyController')
const ins = require('../controllers/parentInsightsController')
const { requireOwnChild } = require('../services/parentFamily')
const { requireModule } = require('../utils/entitlements')
const q = require('../analytics/queries')
const { validTz } = require('../analytics/record')

// The free plan includes the last 90 days ("Progress overview (last 90 days)" on the
// Pricing page, `analytics.basic`), so a report or share link for that window is free
// for every family. Starting earlier is the full history, which is Family Plus.
const FREE_REPORT_DAYS = 90
const ISO = /^\d{4}-\d{2}-\d{2}$/
const olderThanFree = (from, req) => {
  if (!ISO.test(String(from || ''))) return false // no start date: the report's own recent default
  const today = q.todayIn(validTz(req.get('x-timezone') || 'UTC'))
  return String(from) < q.addDays(today, -(FREE_REPORT_DAYS - 1))
}

module.exports = function mountParentFamily(router) {
  const own = requireOwnChild()
  // The Year in Learnigo, and reports reaching back further than the free 90 days, are
  // Family Plus (`analytics.deep`, docs/todo/README.md §4).
  const deep = requireModule('analytics.deep')
  const deepWhenOld = (pick) => (req, res, next) => (olderThanFree(pick(req), req) ? deep(req, res, next) : next())

  // Children and guardians (PAR-001, PAR-003; FND-011, FND-012, FND-013)
  router.post('/children/managed', fam.createManagedChild)
  router.post('/children/:id/managed/reset', own, fam.resetManagedChild)
  router.post('/children/:id/revoke', fam.revokeOwnLink)
  router.get('/children/:id/guardians', own, fam.listGuardians)
  router.post('/children/:id/guardians/invite', own, fam.inviteGuardian)
  router.delete('/children/:id/guardians/invites/:inviteId', own, fam.cancelInvite)
  router.delete('/children/:id/guardians/:rowId', own, fam.removeGuardian)
  router.get('/guardian-invites', fam.myInvites)
  router.post('/guardian-invites/accept', fam.acceptInvite)

  // Connect by email with a learner: send, answer, cancel (services/linkRequests.js)
  const links = require('../controllers/linkRequestController').parent
  router.get('/links', links.list)
  router.post('/links', links.create)
  router.post('/links/:id/accept', links.accept)
  router.post('/links/:id/decline', links.decline)
  router.post('/links/:id/cancel', links.cancel)

  // Settings, goal, cheers (PAR-004, PAR-012, PAR-042, PAR-060, PAR-061)
  router.patch('/children/:id/settings', own, fam.updateSettings)
  router.get('/children/:id/goal', own, fam.getGoal)
  // Daily screen-time limit: today's minutes, and "15 more minutes today"
  router.get('/children/:id/screen-time/today', own, fam.screenTimeToday)
  router.post('/children/:id/screen-time/extra', own, fam.extraScreenTime)
  router.post('/children/:id/cheers', own, fam.sendCheer)
  router.get('/children/:id/cheers', own, fam.listCheers)

  // Learning together and "what they love" (controllers/parentTogetherController.js; G-530, G-531)
  const tg = require('../controllers/parentTogetherController')
  router.get('/children/:id/together', own, tg.together)
  router.post('/children/:id/together/friends/:fid/approve', own, tg.approveFriend)
  router.delete('/children/:id/together/friends/:fid', own, tg.removeFriend)
  router.get('/children/:id/interests', own, tg.childInterests)

  // Deeper views (PAR-031..036, PAR-040/041, PAR-080..082)
  router.get('/children/:id/analytics/sources', own, ins.sources)
  router.get('/children/:id/analytics/trends', own, ins.trends)
  router.get('/children/:id/analytics/skills', own, ins.skills)
  router.get('/children/:id/analytics/ai-teacher', own, ins.aiTeacher)
  router.get('/children/:id/analytics/screen-time', own, ins.screenTime)
  router.get('/children/:id/analytics/ar', own, ins.ar)
  router.get('/children/:id/analytics/milestones', own, ins.milestones)
  router.get('/children/:id/insights', own, ins.insights)
  router.get('/children/:id/analytics/year', own, deep, ins.year)
  router.get('/children/:id/answers', own, ins.answers)
  router.get('/children/:id/activity.csv', own, ins.activityCsv)

  // Report and share links (PAR-071, PAR-072)
  router.get('/children/:id/report', own, deepWhenOld((req) => req.query.from), ins.report)
  router.get('/children/:id/report-shares', own, ins.listShares)
  router.post('/children/:id/report-shares', own, deepWhenOld((req) => req.body?.from), ins.createShare)
  router.delete('/children/:id/report-shares/:shareId', own, ins.revokeShare)

  // The child's school, class and teachers (top of the School tab)
  router.get('/children/:id/school', own, ins.school)

  // Privacy centre (PAR-090, FND-071)
  router.get('/children/:id/privacy', own, ins.privacy)
  router.get('/children/:id/export', own, ins.exportData)
  router.post('/children/:id/delete-request', own, ins.requestDelete)
  router.delete('/children/:id/delete-request/:requestId', own, ins.cancelDelete)
}
