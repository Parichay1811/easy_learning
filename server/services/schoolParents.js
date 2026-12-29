// A school adds or links a parent (ADM-022). The org `Parent` record names a parent by email
// and lists the students they look after; connectSchoolParent() makes that real straight away:
//   'linked'   the email already has a parent login: their children are linked now (the school
//              vouches for them, utils/parentLinks.js) and they get a notification on their
//              dashboard, plus an email if their notification settings say so
//   'invited'  no parent login yet: an invitation email goes out (it waits in the Outbox when
//              there is no SMTP). Signing in with that email links them, with the same notification
//   'skipped'  nothing to do yet: no children on the record, or not a valid email
//   'needs_child_email'  the children have no email on record, and a parent's link is by the
//              child's email: the school adds it, then the parent is connected
//   'waiting_for_learner'  the child's email waits for the child to accept the school (SEC-002):
//              the parent is connected when they do
//   'ended'    the parent or the learner stopped this link before: that stays, and only they can
//              connect again
// Whatever the answer, a parent with a login is told once per child (bell). removeSchoolParent()
// takes it all back.
const ParentInvite = require('../models/admin/ParentInvite')
const { sendMail } = require('../utils/mailer')
const { linkSchoolChildren, linkState } = require('../utils/parentLinks')

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const clientBase = () => (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim().replace(/\/$/, '')

const inviteHtml = ({ school, children, link }) => `
<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#1f2937;max-width:520px">
  <p>Hello,</p>
  <p><strong>${esc(school)}</strong> uses Learnigo and invites you to follow ${children.length ? `<strong>${esc(children.join(', '))}</strong>'s` : "your child's"} learning.</p>
  <p>Sign in with <strong>this email address</strong> and you are connected straight away. No code needed.</p>
  <p><a href="${esc(link)}" style="display:inline-block;background:#3d9bff;color:#fff;padding:12px 20px;border-radius:12px;text-decoration:none;font-weight:bold">Open Learnigo</a></p>
  <p style="color:#6b7280;font-size:14px">If you weren't expecting this, you can ignore this email.</p>
</div>`

// The invitation email, and its row on the school's Parents list. -> { status: 'invited' | 'bounced', mail }
async function sendParentInvite({ org, parentId, email, children }) {
  const to = String(email || '').trim().toLowerCase()
  if (!EMAIL.test(to)) {
    await ParentInvite.updateOne({ orgId: org._id, parentId }, { $set: { email: to, status: 'bounced', lastSentAt: new Date() }, $inc: { sends: 1 } }, { upsert: true })
    return { status: 'bounced', mail: null }
  }
  const link = `${clientBase()}/parent-login?invite=1&email=${encodeURIComponent(to)}`
  const mail = await sendMail({ to, kind: 'invite', subject: `${org.name} invites you to follow your child's learning`, html: inviteHtml({ school: org.name, children, link }) })
  const status = mail.status === 'failed' ? 'bounced' : 'invited'
  await ParentInvite.updateOne({ orgId: org._id, parentId }, { $set: { email: to, status, lastSentAt: new Date(), outboxId: mail.id || '' }, $inc: { sends: 1 } }, { upsert: true })
  return { status, mail }
}

// org: the school (admin Organization, with _id and name); parent: its `Parent` record. The
// answer is about the children just added (linkParentRecord), or all of them.
async function connectSchoolParent(org, parent) {
  const ParentAccount = require('../models/ParentAccount')
  const Student = require('../models/admin/Student')
  const Child = require('../models/Child')
  const email = String(parent?.email || '').trim().toLowerCase()
  const ids = parent?.$locals?.added?.length ? parent.$locals.added : parent?.studentIds || []
  if (!EMAIL.test(email) || !ids.length) return { status: 'skipped' }
  const kids = await Student.find({ _id: { $in: ids }, orgId: org._id }).select('name email pendingEmail').lean()
  const account = await ParentAccount.findOne({ email })
  const res = account ? await linkSchoolChildren(account) : {}
  // The learner has not accepted the school yet (SEC-002): the parent is connected
  // when they do (services/linkRequests.js connectSchoolParentsOf).
  const withEmail = kids.filter((k) => k.email)
  if (!withEmail.length) return { status: kids.some((k) => k.pendingEmail) ? 'waiting_for_learner' : 'needs_child_email' }
  if (account) {
    const rows = await Child.find({ parentId: account._id, email: { $in: withEmail.map((k) => k.email) } }).select('email linkStatus revokedBy').lean()
    const linked = withEmail.some((k) => linkState(k, rows.find((c) => c.email === k.email)) === 'linked')
    return { status: linked ? 'linked' : 'ended', ...res }
  }
  const sent = await sendParentInvite({ org, parentId: parent._id, email, children: kids.map((k) => k.name) })
  return { status: sent.status === 'bounced' ? 'skipped' : 'invited' }
}

// A parent (by email) for some of this school's students, as the student import does it: the
// school's record with that email gets the students added, or a new record is made.
async function linkParentRecord(org, { name, email, phone }, studentIds) {
  const Parent = require('../models/admin/Parent')
  const Student = require('../models/admin/Student')
  const em = String(email).trim().toLowerCase()
  const links = studentIds.map((studentId) => ({ studentId, addedAt: new Date(), toldAt: null }))
  let parent = await Parent.findOne({ orgId: org._id, email: em })
  if (!parent) {
    parent = await Parent.create({ name: String(name || '').trim() || em.split('@')[0], email: em, phone: phone || '', orgId: org._id, studentIds, links })
  } else if (studentIds.length) {
    await Parent.updateOne({ _id: parent._id }, { $addToSet: { studentIds: { $each: studentIds } }, $set: { status: 'active' } })
    for (const row of links) await Parent.updateOne({ _id: parent._id, 'links.studentId': { $ne: row.studentId } }, { $push: { links: row } })
    parent = await Parent.findById(parent._id)
  }
  if (studentIds.length) await Student.updateMany({ _id: { $in: studentIds }, orgId: org._id }, { $addToSet: { parentIds: parent._id } })
  parent.$locals.added = studentIds
  return parent
}

// Tell and link the parents of an import who already have a login (the others are invited or
// find it at their first sign-in).
async function connectImportedParents(emails) {
  const ParentAccount = require('../models/ParentAccount')
  const list = [...new Set((emails || []).map((e) => String(e || '').trim().toLowerCase()).filter(Boolean))]
  for (const account of list.length ? await ParentAccount.find({ email: { $in: list } }) : []) {
    try { await linkSchoolChildren(account) } catch (err) { console.error('linking an imported parent failed:', err.message) }
  }
}

// The school takes a parent off some of its students (all of them: the record turns inactive).
// A link the school itself made ends, unless another school still lists the same parent and
// child; a link made another way (a code, a child account the parent made, a request) stays.
// -> { removed, unlinked, left }
async function removeSchoolParent(org, parent, studentIds) {
  const Parent = require('../models/admin/Parent')
  const Student = require('../models/admin/Student')
  const ParentAccount = require('../models/ParentAccount')
  const Child = require('../models/Child')
  const { notify } = require('../utils/notify')
  const email = String(parent.email || '').trim().toLowerCase()
  const now = new Date()
  const told = new Set((parent.links || []).filter((l) => l.toldAt).map((l) => String(l.studentId)))
  const kids = await Student.find({ _id: { $in: studentIds }, orgId: org._id }).select('name email').lean()

  await Parent.updateOne({ _id: parent._id, orgId: org._id }, { $pull: { studentIds: { $in: studentIds }, links: { studentId: { $in: studentIds } } } })
  await Student.updateMany({ _id: { $in: studentIds }, orgId: org._id }, { $pull: { parentIds: parent._id } })
  await Parent.updateOne({ _id: parent._id, studentIds: { $size: 0 } }, { $set: { status: 'inactive' } })
  const left = await Parent.findById(parent._id).select('studentIds').lean()
  const leftKids = left?.studentIds?.length ? await Student.find({ _id: { $in: left.studentIds }, orgId: org._id }).select('email').lean() : []

  // Children this parent is still listed for (this school or another one).
  const others = await Parent.find({ email, status: 'active' }).select('studentIds').lean()
  const stillListed = new Set((await Student.find({ _id: { $in: others.flatMap((p) => p.studentIds || []) }, status: 'active', email: { $in: kids.map((k) => k.email).filter(Boolean) } }).select('email').lean()).map((s) => s.email))

  let unlinked = 0
  let follows = false
  for (const account of email ? await ParentAccount.find({ email }) : []) {
    const gone = []
    for (const kid of kids) {
      const child = kid.email ? await Child.findOne({ parentId: account._id, email: kid.email, linkStatus: 'verified' }) : null
      if (child && child.verifiedBy === 'school' && !stillListed.has(kid.email)) {
        Object.assign(child, { linkStatus: 'revoked', revokedAt: now, revokedBy: 'school' })
        child.consentHistory.push({ at: now, action: 'link_revoked', by: 'school', note: 'Removed by the school' })
        await child.save()
        unlinked++
        gone.push({ kid, ended: true })
      } else if (child || told.has(String(kid._id))) gone.push({ kid, ended: !child })
    }
    if (leftKids.some((k) => k.email) && await Child.exists({ parentId: account._id, email: { $in: leftKids.map((k) => k.email).filter(Boolean) }, linkStatus: 'verified' })) follows = true
    for (const { kid, ended } of gone) {
      await notify({ role: 'parent', id: String(account._id) }, {
        kind: 'link_request',
        title: `${org.name} removed you as ${kid.name}'s parent`,
        body: ended ? `You don't see ${kid.name}'s learning through this school any more. If this is a mistake, please ask the school.` : `You can still follow ${kid.name}'s learning, because you are connected in another way.`,
        link: '/parent-dashboard?tab=family',
      })
    }
  }

  // The invitation row says what is true now.
  if (!left?.studentIds?.length) await ParentInvite.deleteOne({ orgId: org._id, parentId: parent._id })
  else if (!follows) {
    await ParentInvite.deleteOne({ orgId: org._id, parentId: parent._id, status: 'linked', sends: 0 })
    await ParentInvite.updateOne({ orgId: org._id, parentId: parent._id, status: 'linked' }, { $set: { status: 'invited', linkedAt: null } })
  }
  return { removed: kids.length, unlinked, left: left?.studentIds?.length || 0 }
}

module.exports = { connectSchoolParent, linkParentRecord, connectImportedParents, removeSchoolParent, sendParentInvite, inviteHtml }
