// Login cards for young learners without email (FND-011, TCH-011), teacher side. Mounted in
// routes/teacherClasses.js behind teacherAuth + teacherActor. Every route works on one of
// the teacher's own groups (myGroup: anything else is a 404).
//
//   GET  /groups/:id/login-cards                   -> how each student in the group signs in
//   POST /groups/:id/login-cards { learners }      -> new learners, one card each (201)
//   POST /groups/:id/login-cards/renew { studentIds } -> a new card (or a first one) for students in the group
//
// Who may: any teacher of the group makes or renews cards for students already in it (a card
// adds nobody). Creating NEW learners follows the school policy for adding students
// (canAddNewStudents) and the plan's student limit and the group's size. Cards a parent made
// stay the parent's. Rate limited per teacher; every card is an audit event.
const Student = require('../models/admin/Student')
const { HttpError, context, myGroup, usage, assertWithinLimit, handle, appUrl, idStr } = require('../services/teacherContext')
const cards = require('../services/loginCards')

// The card's code and pictures are in the answer: never cache it anywhere.
const noStore = (res) => res.set('Cache-Control', 'no-store')

// GET /groups/:id/login-cards
const listCards = handle(async (req, res) => {
  const ctx = await context(req)
  const batch = await myGroup(ctx, req.params.id)
  const students = await Student.find({ _id: { $in: batch.studentIds }, orgId: ctx.orgId }).select('name email pendingEmail grade status').sort({ name: 1 }).lean()
  const states = await cards.signInStates(ctx.orgId, students)
  res.json({
    success: true,
    students: students.map((s) => ({ id: String(s._id), name: s.name, grade: s.grade || '', status: s.status, ...states.get(String(s._id)) })),
    signInUrl: cards.signInUrl(appUrl()),
    canCreate: ctx.canAddNewStudents,
    max: cards.MAX_PER_REQUEST,
  })
})

// POST /groups/:id/login-cards { learners: [{ name, age }] }
const createCards = handle(async (req, res) => {
  const ctx = await context(req)
  const batch = await myGroup(ctx, req.params.id)
  if (!ctx.canAddNewStudents) throw new HttpError(403, 'Your school adds new students. Ask your admin, or make cards for students already in this group.', { code: 'POLICY_BLOCKED' })
  const learners = cards.readNewLearners(req.body?.learners)
  await assertWithinLimit(ctx, 'students', learners.length)
  if (batch.maxStudents != null && batch.studentIds.length + learners.length > batch.maxStudents) {
    throw new HttpError(409, `This group holds ${batch.maxStudents} students.`, { capacity: { max: batch.maxStudents, current: batch.studentIds.length, attempted: learners.length } })
  }
  cards.assertRate('teacher', idStr(ctx.tutorId))
  const out = await cards.createCards(req, { orgId: ctx.orgId, batch, learners, role: 'teacher', actorId: idStr(ctx.tutorId) })
  noStore(res).status(201).json({ success: true, ...out, signInUrl: cards.signInUrl(appUrl()), usage: await usage(ctx.orgId) })
})

// POST /groups/:id/login-cards/renew { studentIds: [] }
const renewCards = handle(async (req, res) => {
  const ctx = await context(req)
  const batch = await myGroup(ctx, req.params.id)
  const raw = Array.isArray(req.body?.studentIds) ? req.body.studentIds.map(String) : []
  if (!raw.length) throw new HttpError(400, 'Choose at least one student')
  if (raw.length > cards.MAX_PER_REQUEST) throw new HttpError(400, `Up to ${cards.MAX_PER_REQUEST} login cards at a time`)
  const inGroup = new Set(batch.studentIds.map(idStr))
  const ids = [...new Set(raw)].filter((id) => inGroup.has(id))
  if (!ids.length) throw new HttpError(404, 'Those students are not in this group')
  cards.assertRate('teacher', idStr(ctx.tutorId))
  const students = await Student.find({ _id: { $in: ids }, orgId: ctx.orgId }).sort({ name: 1 }).lean()
  const out = await cards.renewCards(req, { orgId: ctx.orgId, students, batchId: batch._id, role: 'teacher', actorId: idStr(ctx.tutorId) })
  noStore(res).json({ success: true, ...out, signInUrl: cards.signInUrl(appUrl()) })
})

module.exports = { listCards, createCards, renewCards }
