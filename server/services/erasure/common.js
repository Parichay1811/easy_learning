// Building blocks for erasing a person or an organisation (CMP-001), used by
// services/dataRights.js (learners) and services/erasure/accounts.js (adults, organisations).
//
// Two kinds of step:
//   delete      the record is about the person and means nothing without them.
//   pseudonymise the record belongs to somebody else too (a school's test results, a
//               learner's consent record, an invoice), so it stays, but the person's
//               email, id or sign-in id in it is replaced by a pseudonym that is the same
//               within one erasure and never derived from the email (so nobody can guess it back).
const crypto = require('crypto')
const fs = require('fs')
const path = require('path')

const lower = (s) => String(s || '').trim().toLowerCase()
const uniq = (list) => [...new Set(list.filter(Boolean).map(String))]
const escapeRx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// 'erased-3f9c…' for ids, 'erased-3f9c…@erased.invalid' where an email-shaped value is expected.
function pseudonym() {
  const id = `erased-${crypto.randomBytes(8).toString('hex')}`
  return { id, email: `${id}@erased.invalid` }
}

// counts[name] += what one deleteMany / updateMany did.
async function tally(counts, name, op) {
  const r = await op
  const n = r?.deletedCount ?? r?.modifiedCount ?? 0
  counts[name] = (counts[name] || 0) + n
  return n
}

// Replaces every occurrence of the needles inside strings, arrays and objects (case-insensitive,
// as emails are). Used on free-form fields (audit meta, settings) whose shape we don't know.
function replaceDeep(value, needles, replacement) {
  if (!needles.length) return value
  const rx = new RegExp(needles.map(escapeRx).join('|'), 'gi')
  const walk = (v) => {
    if (typeof v === 'string') return v.replace(rx, replacement)
    if (Array.isArray(v)) return v.map(walk)
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      if (v._bsontype === 'ObjectId' || v._bsontype === 'ObjectID') return walk(String(v))
      return Object.fromEntries(Object.entries(v).map(([k, x]) => [walk(k), walk(x)]))
    }
    return v
  }
  return walk(value)
}
const mentions = (value, needles) => {
  const text = JSON.stringify(value ?? null).toLowerCase()
  return needles.some((n) => text.includes(String(n).toLowerCase()))
}

// ── Files on disk ─────────────────────────────────────────────────────────────
// Public uploads (/uploads/<folder>/<file>) and private message attachments. Only the file
// name is taken from a URL, so a stored value can never point outside these folders.
// Files kept elsewhere (Cloudinary org logos) are not ours to delete here: docs/DATA-MAP.md.
const UPLOAD_ROOT = path.join(__dirname, '..', '..', 'uploads')
const ATTACH_DIR = path.join(__dirname, '..', '..', 'private', 'message-attachments')

function uploadPath(url) {
  const m = /\/uploads\/([a-z-]+)\/([^/?#]+)$/i.exec(String(url || ''))
  return m ? path.join(UPLOAD_ROOT, m[1], path.basename(m[2])) : null
}
async function unlinkAll(paths) {
  let n = 0
  for (const p of paths.filter(Boolean)) {
    try { await fs.promises.unlink(p); n++ } catch { /* already gone */ }
  }
  return n
}
const removeUploads = (urls) => unlinkAll(urls.map(uploadPath))
const removeAttachments = (files) => unlinkAll(files.map((f) => path.join(ATTACH_DIR, path.basename(String(f)))))

// ── Messages (FND-051) ───────────────────────────────────────────────────────
// A conversation is between two people; when one of them (or the organisation it was
// held in) is erased, the whole thread goes with its messages, reports and attachment files.
async function deleteThreads(counts, filter) {
  const Thread = require('../../models/comms/Thread')
  const Message = require('../../models/comms/Message')
  const MessageFlag = require('../../models/comms/MessageFlag')
  const ids = (await Thread.find(filter).select('_id').lean()).map((t) => t._id)
  if (!ids.length) return
  const msgs = await Message.find({ threadId: { $in: ids } }).select('attachments.file').lean()
  counts.files = (counts.files || 0) + await removeAttachments(msgs.flatMap((m) => (m.attachments || []).map((a) => a.file)))
  await tally(counts, 'messageFlags', MessageFlag.deleteMany({ threadId: { $in: ids } }))
  await tally(counts, 'messages', Message.deleteMany({ threadId: { $in: ids } }))
  await tally(counts, 'threads', Thread.deleteMany({ _id: { $in: ids } }))
}

// Contact-form messages and their attachments, plus the support desk's notes on them.
async function deleteContactMessages(counts, filter) {
  const ContactMessage = require('../../models/ContactMessage')
  const SupportThread = require('../../models/superadmin/SupportThread')
  const rows = await ContactMessage.find(filter).select('_id attachmentUrl').lean()
  if (!rows.length) return
  counts.files = (counts.files || 0) + await removeUploads(rows.map((c) => c.attachmentUrl))
  await tally(counts, 'supportThreads', SupportThread.deleteMany({ kind: 'contact', ref: { $in: rows.map((c) => String(c._id)) } }))
  await tally(counts, 'contactMessages', ContactMessage.deleteMany({ _id: { $in: rows.map((c) => c._id) } }))
}

// ── The audit log ────────────────────────────────────────────────────────────
// Every event that mentions the person (as actor, target, organisation, in the reason or the
// details) keeps its action and time; the identifiers in it become the pseudonym. The log is
// read in full once: it is the only place the person may appear inside free-form details.
async function redactAudit(counts, needles, pseud) {
  const AuditEvent = require('../../models/AuditEvent')
  const list = uniq(needles).filter((n) => n.length >= 4)
  if (!list.length) return
  const cursor = AuditEvent.find().select('actorId actorEmail targetId orgId reason meta').lean().cursor()
  for await (const e of cursor) {
    if (!mentions([e.actorId, e.actorEmail, e.targetId, e.orgId, e.reason, e.meta], list)) continue
    const set = { redactedAt: new Date() }
    for (const k of ['actorId', 'actorEmail', 'targetId', 'orgId', 'reason']) if (e[k]) set[k] = replaceDeep(e[k], list, pseud)
    if (e.meta !== undefined) set.meta = replaceDeep(e.meta, list, pseud)
    await AuditEvent.updateOne({ _id: e._id }, { $set: set })
    counts.auditRedacted = (counts.auditRedacted || 0) + 1
  }
}

// ── Everything keyed by a signed-in account ──────────────────────────────────
// What every role leaves behind just by using Learnigo: bell notifications and their
// settings, emails, sign-in days, sign-out-everywhere marks, link requests, messages, the
// contact form, support chats, data requests, consent records they gave, and the audit log.
//   role    student | parent | teacher | admin | staff (the "<role>:<id>" keys)
//   ids     account ids as strings (and, for learners, their email: they are addressed by it)
//   emails  lower-case
//   uids    Google sign-in ids (Firebase), for the support chats and sign-in days
async function scrubActor(counts, { role, ids = [], emails = [], uids = [] }, pseud) {
  ids = uniq(ids); emails = uniq(emails.map(lower)); uids = uniq(uids)
  const all = uniq([...ids, ...emails, ...uids])
  const keys = ids.map((id) => `${role}:${id}`)
  const anyRx = emails.map((e) => new RegExp(`^${escapeRx(e)}$`, 'i'))

  const Notification = require('../../models/Notification')
  const NotificationPref = require('../../models/comms/NotificationPref')
  const AnnouncementReceipt = require('../../models/comms/AnnouncementReceipt')
  const CommsJobRun = require('../../models/comms/JobRun')
  const MessageFlag = require('../../models/comms/MessageFlag')
  const LinkRequest = require('../../models/LinkRequest')
  const Outbox = require('../../models/Outbox')
  const EmailCode = require('../../models/EmailCode')
  const ConsentRecord = require('../../models/comms/ConsentRecord')
  const Friendship = require('../../models/social/Friendship')
  const ManagedLearner = require('../../models/ManagedLearner')
  const DataRequest = require('../../models/DataRequest')
  const Child = require('../../models/Child')
  const ImportSession = require('../../models/admin/ImportSession')
  const StudentMove = require('../../models/admin/StudentMove')
  const AdminConsent = require('../../models/admin/ConsentRecord')
  const OrgStaff = require('../../models/admin/OrgStaff')
  const ApiKey = require('../../models/comms/ApiKey')
  const ActorDay = require('../../models/superadmin/ActorDay')
  const SessionRevocation = require('../../models/superadmin/SessionRevocation')
  const ViewAsSession = require('../../models/superadmin/ViewAsSession')
  const ParentChatMessage = require('../../models/ParentChatMessage')
  const ChatMessage = require('../../models/superadmin/ChatMessage')
  const SupportThread = require('../../models/superadmin/SupportThread')
  const QuestionUploadBatch = require('../../models/superadmin/QuestionUploadBatch')

  // Their own inbox, settings and post.
  await tally(counts, 'notifications', Notification.deleteMany({ to: { $in: keys } }))
  await tally(counts, 'notificationPrefs', NotificationPref.deleteMany({ owner: { $in: keys } }))
  await tally(counts, 'announcementReceipts', AnnouncementReceipt.deleteMany({ to: { $in: keys } }))
  await tally(counts, 'digestSends', CommsJobRun.deleteMany({ recipient: { $in: [...keys, ...emails] } }))
  await tally(counts, 'outbox', Outbox.deleteMany({ to: { $in: emails } }))
  await tally(counts, 'emailCodes', EmailCode.deleteMany({ email: { $in: emails } }))

  // Conversations, link requests and the support desk.
  await deleteThreads(counts, { 'participants.key': { $in: keys } })
  await tally(counts, 'messageFlags', MessageFlag.deleteMany({ $or: [{ reporterKey: { $in: keys } }, { senderKey: { $in: keys } }] }))
  await tally(counts, 'linkRequests', LinkRequest.deleteMany({ $or: [{ fromId: { $in: all } }, { fromEmail: { $in: emails } }, { toEmail: { $in: emails } }] }))
  await deleteContactMessages(counts, { email: { $in: emails } })
  if (uids.length) {
    await tally(counts, 'supportChats', ParentChatMessage.deleteMany({ parentUid: { $in: uids } }))
    await tally(counts, 'supportChats', ChatMessage.deleteMany({ adminUid: { $in: uids } }))
    await tally(counts, 'supportThreads', SupportThread.deleteMany({ kind: { $in: ['parent_chat', 'admin_chat'] }, ref: { $in: uids } }))
  }

  // Sign-in records.
  await tally(counts, 'signInDays', ActorDay.deleteMany({ id: { $in: all } }))
  await tally(counts, 'sessionRevocations', SessionRevocation.deleteMany({ id: { $in: all } }))
  await tally(counts, 'viewAsSessions', ViewAsSession.deleteMany({ $or: [{ targetId: { $in: ids } }, { targetEmail: { $in: anyRx } }] }))

  // A roster upload waiting to be imported (kept a day) that lists them.
  if (anyRx.length) await tally(counts, 'importSessions', ImportSession.deleteMany({ rows: { $elemMatch: { $elemMatch: { $in: emails.map((e) => new RegExp(escapeRx(e), 'i')) } } } }))

  // Records that belong to somebody else too: the person's name in them becomes the pseudonym.
  await tally(counts, 'consentsGivenPseudonymised', ConsentRecord.updateMany({ byId: { $in: all } }, { $set: { byId: pseud.id, byName: '' } }))
  await tally(counts, 'friendApprovalsPseudonymised', Friendship.updateMany({ 'approvals.byId': { $in: all } }, { $set: { 'approvals.$[a].byId': pseud.id } }, { arrayFilters: [{ 'a.byId': { $in: all } }] }))
  await tally(counts, 'managedLearnersCreatorPseudonymised', ManagedLearner.updateMany({ createdById: { $in: all } }, { $set: { createdById: pseud.id } }))
  await tally(counts, 'consentHistoryPseudonymised', Child.updateMany({ 'consentHistory.by': { $in: anyRx } }, { $set: { 'consentHistory.$[c].by': pseud.email } }, { arrayFilters: [{ 'c.by': { $in: anyRx } }] }))
  await tally(counts, 'coGuardianInvitesPseudonymised', Child.updateMany({ invitedByParentId: { $in: ids.filter(isObjectId) } }, { $set: { invitedByParentId: null } }))
  // What a school's people did, written as their email (admin and staff actions).
  await tally(counts, 'schoolRecordsPseudonymised', StudentMove.updateMany({ by: { $in: anyRx } }, { $set: { by: pseud.email } }))
  await tally(counts, 'schoolRecordsPseudonymised', AdminConsent.updateMany({ recordedBy: { $in: anyRx } }, { $set: { recordedBy: pseud.email } }))
  await tally(counts, 'schoolRecordsPseudonymised', ImportSession.updateMany({ createdBy: { $in: anyRx } }, { $set: { createdBy: pseud.email } }))
  await tally(counts, 'schoolRecordsPseudonymised', OrgStaff.updateMany({ invitedBy: { $in: anyRx } }, { $set: { invitedBy: pseud.email } }))
  await tally(counts, 'schoolRecordsPseudonymised', ApiKey.updateMany({ createdBy: { $in: keys } }, { $set: { createdBy: `${role}:${pseud.id}` } }))
  await tally(counts, 'schoolRecordsPseudonymised', QuestionUploadBatch.updateMany({ 'reviewNotes.by': { $in: anyRx } }, { $set: { 'reviewNotes.$[n].by': pseud.email } }, { arrayFilters: [{ 'n.by': { $in: anyRx } }] }))
  await tally(counts, 'schoolRecordsPseudonymised', QuestionUploadBatch.updateMany({ reviewedBy: { $in: [...anyRx, ...all] } }, { $set: { reviewedBy: pseud.id } }))

  // Data requests stay as the proof of what was done, without naming anyone.
  await tally(counts, 'dataRequestsPseudonymised', DataRequest.updateMany({ subjectEmail: { $in: emails } }, { $set: { subjectEmail: pseud.email, subjectName: '' } }))
  await tally(counts, 'dataRequestsPseudonymised', DataRequest.updateMany({ subjectId: { $in: all } }, { $set: { subjectId: pseud.id } }))
  await tally(counts, 'dataRequestsPseudonymised', DataRequest.updateMany({ requestedById: { $in: all } }, { $set: { requestedById: pseud.id } }))
}

const isObjectId = (s) => /^[a-f0-9]{24}$/i.test(String(s))

// The daily job `retention.sweep` (services/consoleJobs.js): limits that need more than a TTL
// index. Contact messages older than config/retention.js contactMessagesDays go with their file.
async function sweepRetention(now = new Date()) {
  const retention = require('../../config/retention')
  const counts = {}
  await deleteContactMessages(counts, { createdAt: { $lt: new Date(now.getTime() - retention.contactMessagesDays * 86400_000) } })
  return { contactMessages: counts.contactMessages || 0, files: counts.files || 0 }
}

module.exports = {
  lower, uniq, escapeRx, isObjectId, pseudonym, tally, replaceDeep, mentions,
  uploadPath, removeUploads, removeAttachments, deleteThreads, deleteContactMessages, redactAudit, scrubActor, sweepRetention,
}
