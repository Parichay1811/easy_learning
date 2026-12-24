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
const ParentInvite = require('../models/admin/ParentInvite')
const { sendMail } = require('../utils/mailer')
const { linkSchoolChildren } = require('../utils/parentLinks')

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

// org: the school (admin Organization, with _id and name); parent: its `Parent` record.
async function connectSchoolParent(org, parent) {
  const ParentAccount = require('../models/ParentAccount')
  const Student = require('../models/admin/Student')
  const email = String(parent?.email || '').trim().toLowerCase()
  if (!EMAIL.test(email) || !(parent.studentIds || []).length) return { status: 'skipped' }
  const kids = await Student.find({ _id: { $in: parent.studentIds }, orgId: org._id }).select('name email pendingEmail').lean()
  // The learner has not accepted the school yet (SEC-002): the parent is connected
  // when they do (services/linkRequests.js connectSchoolParentsOf).
  if (!kids.some((k) => k.email)) return { status: kids.some((k) => k.pendingEmail) ? 'waiting_for_learner' : 'needs_child_email' }
  const account = await ParentAccount.findOne({ email })
  if (account) {
    const res = await linkSchoolChildren(account)
    return { status: 'linked', ...res }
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
  let parent = await Parent.findOne({ orgId: org._id, email: em })
  if (!parent) {
    parent = await Parent.create({ name: String(name || '').trim() || em.split('@')[0], email: em, phone: phone || '', orgId: org._id, studentIds })
  } else if (studentIds.length) {
    parent = await Parent.findOneAndUpdate({ _id: parent._id }, { $addToSet: { studentIds: { $each: studentIds } }, $set: { status: 'active' } }, { new: true })
  }
  if (studentIds.length) await Student.updateMany({ _id: { $in: studentIds }, orgId: org._id }, { $addToSet: { parentIds: parent._id } })
  return parent
}

module.exports = { connectSchoolParent, linkParentRecord, sendParentInvite, inviteHtml }
