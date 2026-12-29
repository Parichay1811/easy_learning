// School-verified parent links (FND-012 / ADM-022). A school adds a parent (org
// `Parent` with an email and the students it is responsible for) and invites
// them. When that email signs in as a parent (verified Firebase token), every
// active org Parent record with it becomes VERIFIED Child links: the school
// already vouched for this person, so no code is needed. This connects the two
// parent systems (org Parent and ParentAccount).
//
// A parent with an account is told once per school and child (bell, and an email by their
// settings), whatever happened to the link: new, already there, waiting for the child, or
// stopped before. `links` on the org record remembers it, so nothing repeats.
const norm = (s) => String(s || '').trim().toLowerCase()
const idOf = (v) => String(v?._id || v || '')

// Child.age is required; schools don't always record it, so estimate from the grade.
function estimateAge(student) {
  if (student.age) return student.age
  const n = Number(/(\d{1,2})/.exec(String(student.grade || ''))?.[1])
  return n >= 1 && n <= 13 ? n + 5 : 10
}

// Where a parent stands with one of the school's students. `child` is the parent's own Child
// row for the student's email, if any.
//   linked | waiting_for_learner | needs_child_email | ended (the family stopped it) | none
function linkState(student, child) {
  if (!norm(student.email)) return student.pendingEmail ? 'waiting_for_learner' : 'needs_child_email'
  if (child?.linkStatus === 'verified') return 'linked'
  // Stopped by the school itself: listing the parent again turns it back on.
  if (child?.linkStatus === 'revoked' && child.revokedBy !== 'school') return 'ended'
  return 'none'
}

// One run at a time per parent, so a sign-in and the school's own "Add" never make two rows.
const running = new Map()
function linkSchoolChildren(parentAccount) {
  const key = idOf(parentAccount)
  const run = (running.get(key) || Promise.resolve()).catch(() => {}).then(() => link(parentAccount))
  running.set(key, run)
  const done = () => { if (running.get(key) === run) running.delete(key) }
  run.then(done, done)
  return run
}

// Returns { created, verified, orgs, linked } for this parent account: at sign-in, when the
// parent's children are listed (a school may have added them since; sessions last for weeks),
// and when a school adds or invites them. `linked`: how many of the listed children they follow.
async function link(parentAccount) {
  const OrgParent = require('../models/admin/Parent')
  const OrgStudent = require('../models/admin/Student')
  const ParentInvite = require('../models/admin/ParentInvite')
  const Child = require('../models/Child')
  const email = norm(parentAccount?.email)
  const result = { created: 0, verified: 0, orgs: 0, linked: 0 }
  if (!email) return result
  const records = await OrgParent.find({ email, status: 'active' }).lean()
  if (!records.length) return result
  result.orgs = new Set(records.map((r) => String(r.orgId))).size
  const students = await OrgStudent.find({ _id: { $in: records.flatMap((r) => r.studentIds || []) }, status: 'active' }).select('name email pendingEmail age grade orgId createdAt').lean()
  const emails = students.map((s) => norm(s.email)).filter(Boolean)
  const mine = new Map((emails.length ? await Child.find({ parentId: parentAccount._id, email: { $in: emails } }) : []).map((c) => [c.email, c]))
  const now = new Date()
  const linkedOrgs = new Set()
  for (const s of students) {
    const childEmail = norm(s.email)
    if (!childEmail) continue
    let child = mine.get(childEmail)
    if (!child) {
      child = await Child.create({
        parentId: parentAccount._id, name: s.name, age: estimateAge(s), email: childEmail, linkStatus: 'verified', verifiedAt: now, verifiedBy: 'school',
        consentHistory: [{ at: now, action: 'link_verified', by: 'school', note: 'Confirmed by the school' }],
      })
      mine.set(childEmail, child)
      result.created++
    } else if (child.linkStatus !== 'verified' && linkState(s, child) === 'none') {
      // Pending, or revoked by the school itself. A link the parent or the learner stopped
      // stays revoked: that was their decision.
      Object.assign(child, { linkStatus: 'verified', verifiedAt: now, verifiedBy: 'school', revokedAt: null, revokedBy: '' })
      child.consentHistory.push({ at: now, action: 'link_verified', by: 'school', note: 'Confirmed by the school' })
      await child.save()
      result.verified++
    }
    if (child.linkStatus === 'verified') { result.linked++; linkedOrgs.add(String(s.orgId)) }
  }
  if (linkedOrgs.size) await ParentInvite.updateMany({ email, orgId: { $in: [...linkedOrgs] }, status: { $ne: 'linked' } }, { $set: { status: 'linked', linkedAt: now } })
  await tellParent(parentAccount, records, students, mine)
  return result
}

// When a school listed this child for this parent. Records from before `links` existed have
// no date per child: the newest child came with the record's last change.
function addedAtOf(record, student) {
  const row = (record.links || []).find((l) => idOf(l.studentId) === idOf(student))
  if (row?.addedAt) return row.addedAt
  const ids = record.studentIds || []
  if (idOf(ids[ids.length - 1]) === idOf(student) && record.updatedAt) return record.updatedAt
  return new Date(Math.max(new Date(record.createdAt || 0), new Date(student.createdAt || 0)))
}
// A parent who joined with a class code made their own record (controllers/joinController.js):
// the school did not add them.
const joinedThemselves = (record, studentId) => record.consentGiven && !record.invitedAt && !(record.links || []).some((l) => idOf(l.studentId) === idOf(studentId))

const NEXT = {
  linked: (n) => `You can follow ${n}'s learning here, with tests, results and notices from school.`,
  waiting_for_learner: (n) => `${n} still has to accept the school's invitation. Then you can follow their learning here. You don't need to do anything.`,
  needs_child_email: (n) => `The school still has to add ${n}'s email. Then you can follow their learning here. You don't need to do anything.`,
  ended: (n) => `This link was stopped before, so it stays off. To follow ${n} again, send a request from your Family page.`,
}

// "Sunrise School added you as Zara's parent": once per school and child. The child is only
// ever named as the school typed it for this parent.
async function tellParent(parentAccount, records, students, mine) {
  try {
    const OrgParent = require('../models/admin/Parent')
    const Organization = require('../models/admin/Organization')
    const Notification = require('../models/Notification')
    const { notify, addr } = require('./notify')
    const byId = new Map(students.map((s) => [String(s._id), s]))
    const todo = records.flatMap((r) => (r.studentIds || []).map((id) => ({ r, s: byId.get(String(id)) })))
      .filter(({ r, s }) => s && !joinedThemselves(r, s._id) && !(r.links || []).some((l) => idOf(l.studentId) === String(s._id) && l.toldAt))
    if (!todo.length) return
    const orgs = await Organization.find({ _id: { $in: todo.map(({ r }) => r.orgId) } }).select('name').lean()
    const names = new Map(orgs.map((o) => [String(o._id), o.name]))
    for (const { r, s } of todo) {
      // Claim it first, so two requests at the same moment tell the parent once.
      await OrgParent.updateOne({ _id: r._id, 'links.studentId': { $ne: s._id } }, { $push: { links: { studentId: s._id, addedAt: addedAtOf(r, s), toldAt: null } } }, { timestamps: false })
      const claim = await OrgParent.updateOne({ _id: r._id, links: { $elemMatch: { studentId: s._id, toldAt: null } } }, { $set: { 'links.$.toldAt': new Date() } }, { timestamps: false })
      if (!claim.modifiedCount) continue
      const school = names.get(String(r.orgId)) || "Your child's school"
      const to = { role: 'parent', id: String(parentAccount._id) }
      const child = mine.get(norm(s.email))
      // Told in the words used before December 2026.
      if (child && await Notification.exists({ to: addr(to.role, to.id), kind: 'link_request', title: `${school} connected you to ${child.name}'s learning` })) continue
      const state = linkState(s, child)
      await notify(to, {
        kind: 'link_request',
        title: `${school} added you as ${s.name}'s parent`,
        body: (NEXT[state] || NEXT.linked)(s.name),
        link: state === 'linked' ? `/parent-dashboard?tab=school&child=${child._id}` : state === 'ended' ? '/parent-dashboard?tab=family' : '/parent-dashboard',
      })
    }
  } catch (err) {
    console.error('school link notification failed:', err.message)
  }
}

// For the parent's own requests (the children list, read about once a minute while the
// dashboard is open): at most twice a minute per parent.
const recently = new Map()
async function linkSchoolChildrenNow(parent) {
  const key = String(parent?.id || parent?._id || '')
  if (!key || !parent?.email) return null
  if (recently.get(key) > Date.now() - 30_000) return null
  recently.set(key, Date.now())
  if (recently.size > 10000) recently.delete(recently.keys().next().value)
  try { return await linkSchoolChildren({ _id: key, email: parent.email }) } catch (err) { console.error('linkSchoolChildren failed:', err.message); return null }
}

// For the parent's dashboard: the schools that list this parent, one row per child, also for a
// child who is not linked yet. The class only for a child they follow.
// -> [{ orgId, school, child, childId, className, addedAt, state }]
async function schoolsOfParent(parent, children) {
  const OrgParent = require('../models/admin/Parent')
  const OrgStudent = require('../models/admin/Student')
  const OrgUnit = require('../models/admin/OrgUnit')
  const Organization = require('../models/admin/Organization')
  const email = norm(parent?.email)
  const records = email ? await OrgParent.find({ email, status: 'active' }).lean() : []
  if (!records.length) return []
  const [students, orgs] = await Promise.all([
    OrgStudent.find({ _id: { $in: records.flatMap((r) => r.studentIds || []) }, status: 'active' }).select('name email pendingEmail grade unitId createdAt').lean(),
    Organization.find({ _id: { $in: records.map((r) => r.orgId) } }).select('name').lean(),
  ])
  const units = new Map((await OrgUnit.find({ _id: { $in: students.map((s) => s.unitId).filter(Boolean) } }).select('name').lean()).map((u) => [String(u._id), u.name]))
  const byId = new Map(students.map((s) => [String(s._id), s]))
  const names = new Map(orgs.map((o) => [String(o._id), o.name]))
  const mine = new Map((children || []).map((c) => [norm(c.email), c]))
  return records.flatMap((r) => (r.studentIds || []).map((id) => {
    const s = byId.get(String(id))
    if (!s || !names.has(String(r.orgId))) return null
    const child = mine.get(norm(s.email))
    const state = linkState(s, child)
    return {
      orgId: String(r.orgId), school: names.get(String(r.orgId)), child: s.name, childId: state === 'linked' ? String(child._id) : null,
      className: state === 'linked' ? units.get(String(s.unitId)) || s.grade || '' : '',
      addedAt: joinedThemselves(r, s._id) ? null : addedAtOf(r, s), state,
    }
  })).filter(Boolean)
}

// For the school's lists: where each of its parents stands with each of these students.
// -> (parent, student) => linked | waiting_for_learner | needs_child_email | ended | none
async function linkStates(parents, students) {
  const ParentAccount = require('../models/ParentAccount')
  const Child = require('../models/Child')
  const emails = [...new Set((parents || []).map((p) => norm(p.email)).filter(Boolean))]
  const learners = [...new Set((students || []).map((s) => norm(s.email)).filter(Boolean))]
  const accounts = emails.length ? await ParentAccount.find({ email: { $in: emails } }).select('email').lean() : []
  const rows = accounts.length && learners.length ? await Child.find({ parentId: { $in: accounts.map((a) => a._id) }, email: { $in: learners } }).select('parentId email linkStatus revokedBy').lean() : []
  const emailOf = new Map(accounts.map((a) => [String(a._id), norm(a.email)]))
  const map = new Map()
  for (const c of rows) {
    const k = `${emailOf.get(String(c.parentId))}|${c.email}`
    if (map.get(k)?.linkStatus !== 'verified') map.set(k, c)
  }
  return (p, s) => linkState(s, map.get(`${norm(p.email)}|${norm(s.email)}`))
}

// Which of these parent emails already follow at least one of these learners
// through a verified link (whatever made it: the school, a code)? -> Set of emails.
async function linkedParentEmails(parentEmails, learnerEmails) {
  const ParentAccount = require('../models/ParentAccount')
  const Child = require('../models/Child')
  const emails = [...new Set((parentEmails || []).map(norm).filter(Boolean))]
  const learners = [...new Set((learnerEmails || []).map(norm).filter(Boolean))]
  if (!emails.length || !learners.length) return new Set()
  const accounts = await ParentAccount.find({ email: { $in: emails } }).select('email').lean()
  if (!accounts.length) return new Set()
  const linked = await Child.find({ parentId: { $in: accounts.map((a) => a._id) }, email: { $in: learners }, linkStatus: 'verified' }).select('parentId').lean()
  const ids = new Set(linked.map((c) => String(c.parentId)))
  return new Set(accounts.filter((a) => ids.has(String(a._id))).map((a) => a.email))
}

module.exports = { linkSchoolChildren, linkSchoolChildrenNow, schoolsOfParent, linkStates, linkState, linkedParentEmails, estimateAge }
