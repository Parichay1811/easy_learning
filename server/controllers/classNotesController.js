// Teacher -> learner messages (models/comms/ClassNote.js).
//   teacher  writes to a whole group they teach, or to some of its learners
//   learner  sees them (a toast on any page, and Dashboard > My people) and answers with a
//            ready-made reply; never free text, so nothing a child types is stored
//   parent   with a verified link sees every message their child got, and the child's reply
// The school can switch it off (OrgPolicy.teacherNotes).
const crypto = require('crypto')
const ClassNote = require('../models/comms/ClassNote')
const Student = require('../models/admin/Student')
const { HttpError, isId, context, myGroup, handle } = require('../services/teacherContext')

const REPLIES = ClassNote.REPLIES
const MAX = 500
const lower = (v) => String(v || '').trim().toLowerCase()
const clean = (v) => String(v ?? '').replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim()

const learnerView = (n) => ({ id: String(n._id), from: n.teacherName || '', school: n.orgName || '', group: n.groupName || '', body: n.body, at: n.createdAt, read: Boolean(n.readAt), reply: n.reply || '' })

// ── Teacher ─────────────────────────────────────────────────────────────────

const allowed = (ctx) => ctx.solo || ctx.policy.teacherNotes !== false
function assertAllowed(ctx) {
  if (!allowed(ctx)) throw new HttpError(403, 'Your school has turned off messages to students. Ask your school admin.', { code: 'POLICY_BLOCKED', policy: 'teacherNotes' })
}
const roster = (ctx, batch) => Student.find({ _id: { $in: batch.studentIds }, orgId: ctx.orgId, status: 'active' }).select('name email').sort({ name: 1 }).lean()

// GET /groups/:id/notes: what I sent to this group, newest first, with who read and answered.
const list = handle(async (req, res) => {
  const ctx = await context(req)
  const batch = await myGroup(ctx, req.params.id)
  const [students, rows] = await Promise.all([
    roster(ctx, batch),
    ClassNote.find({ orgId: String(ctx.orgId), tutorId: String(ctx.tutorId), groupId: String(batch._id) }).sort({ createdAt: -1 }).limit(1500).lean(),
  ])
  const names = new Map(students.map((x) => [String(x._id), x.name]))
  const sends = new Map()
  for (const r of rows) {
    if (!sends.has(r.sendId)) sends.set(r.sendId, { id: r.sendId, body: r.body, at: r.createdAt, whole: r.whole, to: [] })
    // Someone who has left the group is no longer listed by name.
    if (names.has(r.studentId)) sends.get(r.sendId).to.push({ id: r.studentId, name: names.get(r.studentId), read: Boolean(r.readAt), reply: r.reply || '' })
  }
  res.json({
    success: true, enabled: allowed(ctx), notes: [...sends.values()].slice(0, 40),
    students: students.map((x) => ({ id: String(x._id), name: x.name, reachable: Boolean(x.email) })),
  })
})

// POST /groups/:id/notes { body, studentIds? } (no studentIds: the whole group)
const send = handle(async (req, res) => {
  const ctx = await context(req)
  assertAllowed(ctx)
  const batch = await myGroup(ctx, req.params.id)
  const body = clean(req.body?.body)
  if (!body) throw new HttpError(400, 'Write a message first.')
  if (body.length > MAX) throw new HttpError(400, `Keep it to ${MAX} characters.`)
  const picked = req.body?.studentIds
  if (picked !== undefined && (!Array.isArray(picked) || !picked.length || !picked.every(isId))) throw new HttpError(400, 'Choose who to write to.')
  let students = await roster(ctx, batch)
  if (picked) {
    const want = new Set(picked.map(String))
    students = students.filter((x) => want.has(String(x._id)))
    if (students.length !== want.size) throw new HttpError(404, 'Student not found')
  }
  // Without an email or a login card there is no account to show the message in.
  const reachable = students.filter((x) => x.email)
  if (!reachable.length) throw new HttpError(400, 'These students do not have a Learnigo sign-in yet. Add their email or make login cards first.', { code: 'NO_SIGN_IN' })
  const sendId = crypto.randomBytes(9).toString('hex')
  await ClassNote.insertMany(reachable.map((x) => ({
    sendId, orgId: String(ctx.orgId), orgName: ctx.solo ? '' : ctx.org.name, tutorId: String(ctx.tutorId), teacherName: ctx.tutor.name || '',
    groupId: String(batch._id), groupName: batch.name, whole: !picked, studentId: String(x._id), email: x.email, body,
  })))
  res.status(201).json({ success: true, id: sendId, sent: reachable.length, skipped: students.filter((x) => !x.email).map((x) => x.name) })
})

// DELETE /notes/:sendId: take a message back, for everyone it went to.
const remove = handle(async (req, res) => {
  const ctx = await context(req)
  const r = await ClassNote.deleteMany({ sendId: String(req.params.sendId), orgId: String(ctx.orgId), tutorId: String(ctx.tutorId) })
  if (!r.deletedCount) throw new HttpError(404, 'Message not found')
  res.json({ success: true, removed: r.deletedCount })
})

// ── Learner ─────────────────────────────────────────────────────────────────

const mine = (email, limit = 30) => ClassNote.find({ email: lower(email) }).sort({ createdAt: -1 }).limit(limit).lean()

const listMine = handle(async (req, res) => {
  const rows = await mine(req.actor.email)
  res.json({ success: true, notes: rows.map(learnerView), unread: rows.filter((n) => !n.readAt).length, replies: REPLIES })
})

const own = (req) => {
  if (!isId(req.params.id)) throw new HttpError(404, 'Message not found')
  return { _id: req.params.id, email: lower(req.actor.email) }
}

const markRead = handle(async (req, res) => {
  const n = await ClassNote.findOneAndUpdate({ ...own(req), readAt: null }, { $set: { readAt: new Date() } })
  if (!n && !(await ClassNote.exists(own(req)))) throw new HttpError(404, 'Message not found')
  res.json({ success: true })
})

const reply = handle(async (req, res) => {
  const value = String(req.body?.reply || '')
  if (!REPLIES.includes(value)) throw new HttpError(400, 'Pick one of the replies.')
  const now = new Date()
  const n = await ClassNote.findOneAndUpdate(own(req), { $set: { reply: value, repliedAt: now, readAt: now } }, { new: true }).lean()
  if (!n) throw new HttpError(404, 'Message not found')
  if (value === 'help') {
    const student = await Student.findById(n.studentId).select('name').lean()
    const { notify } = require('../utils/notify')
    await notify({ role: 'teacher', id: n.tutorId }, {
      kind: 'message', title: `${student?.name || 'A student'} asked for help`, body: `About your message: ${n.body.slice(0, 120)}`,
      link: `/teacher-dashboard?view=group&id=${n.groupId}&tab=notes`,
    })
  }
  res.json({ success: true, note: learnerView(n) })
})

// ── Parent (verified link only) ─────────────────────────────────────────────

const forParent = handle(async (req, res) => {
  const Child = require('../models/Child')
  if (!isId(req.params.id)) throw new HttpError(404, 'Child not found')
  const child = await Child.findOne({ _id: req.params.id, parentId: req.parent.id, linkStatus: 'verified' }).select('email').lean()
  if (!child) throw new HttpError(404, 'Child not found')
  res.json({ success: true, notes: (await mine(child.email)).map(learnerView) })
})

module.exports = { list, send, remove, listMine, markRead, reply, forParent, mine, learnerView }
