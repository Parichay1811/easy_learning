// "Delete my account" for grown-ups, and "Delete the organisation" for the admin who runs it
// (CMP-001). The same pattern as a parent deleting a child's account (parentInsightsController
// requestDelete): type to confirm, a 30-day grace period to change your mind, the super admin
// queue approves it, and the daily job erases it when the grace period is over
// (services/dataRights.js, services/erasure/accounts.js).
const mongoose = require('mongoose')
const rights = require('../services/dataRights')
const DataRequest = require('../models/DataRequest')
const { audit } = require('../utils/audit')

const lower = (s) => String(s || '').trim().toLowerCase()
const ok = (res, body = {}, code = 200) => res.status(code).json({ success: true, ...body })
const bad = (res, code, message, extra = {}) => res.status(code).json({ success: false, message, ...extra })
const handle = (fn) => async (req, res) => {
  try { await fn(req, res) } catch (err) { console.error('account deletion error:', err); bad(res, 500, 'Internal server error') }
}

// Who is asking, as a data-request subject. Staff sign in with an admin token (role 'staff').
function accountSubject(actor) {
  const email = lower(actor.email)
  switch (actor.role) {
    case 'parent': return { subjectType: 'parent', subjectId: String(actor.id), email }
    case 'teacher': return { subjectType: 'teacher', subjectId: email, email }
    case 'admin': return { subjectType: 'admin', subjectId: String(actor.id), email }
    case 'staff': return { subjectType: 'staff', subjectId: email, email }
    default: return null
  }
}

// The organisation this admin runs (Organization.adminUid), or null.
async function ownedOrg(actor) {
  if (actor.role !== 'admin' || !mongoose.isValidObjectId(String(actor.orgId || ''))) return null
  const OrgAdmin = require('../models/admin/OrgAdmin')
  const Organization = require('../models/admin/Organization')
  const [admin, org] = await Promise.all([OrgAdmin.findById(actor.id).select('uid').lean(), Organization.findById(actor.orgId).select('name adminUid kind').lean()])
  return admin && org && org.adminUid === admin.uid ? org : null
}

const view = (r) => r && ({ id: String(r._id), scope: r.subjectType === 'org' ? 'organisation' : 'account', status: r.status, createdAt: r.createdAt, dueAt: r.dueAt, resolvedAt: r.resolvedAt })

async function openRequests(actor) {
  const me = accountSubject(actor)
  const org = await ownedOrg(actor)
  const who = [{ subjectType: me.subjectType, subjectId: me.subjectId }, ...(org ? [{ subjectType: 'org', subjectId: String(org._id) }] : [])]
  const rows = await DataRequest.find({ kind: 'delete', $or: who }).sort({ createdAt: -1 }).limit(10).lean()
  return { rows, org }
}

// GET /api/account/deletion
const status = handle(async (req, res) => {
  const { rows, org } = await openRequests(req.actor)
  const open = (scope) => view(rows.find((r) => (r.subjectType === 'org') === (scope === 'organisation') && ['pending', 'processing'].includes(r.status)))
  ok(res, {
    graceDays: rights.GRACE_DAYS,
    account: open('account'),
    organisation: org ? open('organisation') : null,
    // The admin who runs the organisation deletes the organisation; their own account goes with it.
    runsOrganisation: org ? { name: org.name, kind: org.kind } : null,
  })
})

// POST /api/account/deletion { scope: 'account' | 'organisation', confirm, reason }
const request = handle(async (req, res) => {
  const scope = req.body?.scope === 'organisation' ? 'organisation' : 'account'
  const me = accountSubject(req.actor)
  const reason = String(req.body?.reason || '').trim().slice(0, 300)
  const typed = lower(req.body?.confirm)
  const org = await ownedOrg(req.actor)
  let ask
  if (scope === 'organisation') {
    if (!org) return bad(res, 403, 'Only the admin who runs the organisation can delete it.')
    if (typed !== lower(org.name)) return bad(res, 400, 'Type the organisation\'s name to confirm.')
    ask = { subjectType: 'org', subjectId: String(org._id), email: me.email, name: org.name, orgId: String(org._id) }
  } else {
    if (org) return bad(res, 409, `You run ${org.name}. Delete the organisation instead: your admin account goes with it.`, { code: 'ORG_OWNER' })
    if (typed !== me.email) return bad(res, 400, 'Type your email address to confirm.')
    ask = { ...me, name: req.actor.name || '', orgId: req.actor.orgId || null }
  }
  const { request: r, existing } = await rights.requestDeletion({
    email: ask.email, name: ask.name, byRole: req.actor.role, byId: req.actor.id, orgId: ask.orgId,
    subjectType: ask.subjectType, subjectId: ask.subjectId, note: reason,
  })
  if (!existing) await audit(req, `${ask.subjectType}.delete_request`, { targetType: ask.subjectType, targetId: ask.subjectId, orgId: ask.orgId || '', meta: { requestId: String(r._id) } })
  ok(res, { request: view(r), existing }, existing ? 200 : 201)
})

// DELETE /api/account/deletion/:id : cancel during the grace period.
const cancel = handle(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return bad(res, 404, 'Request not found')
  const { rows } = await openRequests(req.actor)
  const mine = rows.find((r) => String(r._id) === req.params.id)
  if (!mine) return bad(res, 404, 'Request not found')
  const done = await rights.cancelDeletion(mine._id, req.actor.id)
  if (!done) return bad(res, 409, 'This request can no longer be cancelled here. Please contact support.')
  await audit(req, `${mine.subjectType}.delete_cancel`, { targetType: mine.subjectType, targetId: mine.subjectId, meta: { requestId: String(mine._id) } })
  ok(res)
})

module.exports = { status, request, cancel, accountSubject }
