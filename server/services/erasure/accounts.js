// Erasing grown-ups and organisations (CMP-001), with the same 30-day grace as learners
// (services/dataRights.js requestDeletion / runDueDeletions call these when it is over).
//
//   eraseParent(parentAccountId)  the parent's account, their links to children, cheers, report
//                                 links, messages, support chats; a child only they look after
//                                 and who has no other way in (a picture-password child they
//                                 made, with no other guardian and no school) is erased too.
//   eraseTeacher(email)           every workspace they teach in. Their own Solo workspace is
//                                 erased as an organisation; in a school they leave their groups,
//                                 and the tests and questions they made stay with the school
//                                 under "Former teacher".
//   eraseAdmin(orgAdminId)        a school admin who does not run the school (the one who does
//                                 asks to delete the organisation instead).
//   eraseStaff(email)             a school staff member (coordinator, office, viewer) everywhere.
//   eraseOrganization(orgId)      the whole school or Solo workspace in both databases: roster,
//                                 groups, units, tests and attempts, questions and uploads, its
//                                 teachers, admins and staff. Learners keep their own accounts
//                                 and home learning; only what the school held about them goes.
// Each returns counts of what it did. Invoices are kept for the tax authorities, under a pseudonym.
const mongoose = require('mongoose')
const { lower, uniq, pseudonym, tally, replaceDeep, mentions, removeUploads, deleteThreads, scrubActor, redactAudit } = require('./common')

const FORMER = 'Former teacher'
const oid = (id) => (mongoose.isValidObjectId(String(id)) ? new mongoose.Types.ObjectId(String(id)) : null)

// ── Parents ──────────────────────────────────────────────────────────────────
async function eraseParent(parentId) {
  const ParentAccount = require('../../models/ParentAccount')
  const Child = require('../../models/Child')
  const Cheer = require('../../models/Cheer')
  const ReportShare = require('../../models/ReportShare')
  const GuardianInvite = require('../../models/GuardianInvite')
  const LinkRequest = require('../../models/LinkRequest')
  const Subscription = require('../../models/superadmin/Subscription')
  const SchoolParent = require('../../models/admin/Parent')
  const ParentInvite = require('../../models/admin/ParentInvite')
  const Student = require('../../models/admin/Student')
  const id = oid(parentId)
  if (!id) throw new Error('No parent')
  const p = await ParentAccount.findById(id).lean()
  const email = lower(p?.email)
  const pseud = pseudonym()
  const counts = { account: 0 }

  const links = await Child.find({ parentId: id }).select('_id email managedLearnerId').lean()
  counts.managedLearnersErased = await eraseOrphanedChildren(links, id)
  await tally(counts, 'guardianLinks', Child.deleteMany({ parentId: id }))
  const linkIds = links.map((c) => String(c._id))
  await tally(counts, 'linkRequests', LinkRequest.deleteMany({ childId: { $in: linkIds } }))
  // A child's consent record names the guardian's link row it was given through.
  await require('../../models/comms/ConsentRecord').updateMany({ childId: { $in: linkIds } }, { $set: { childId: '' } })
  await tally(counts, 'cheers', Cheer.deleteMany({ fromParentId: id }))
  await tally(counts, 'reportShares', ReportShare.deleteMany({ parentId: id }))
  await tally(counts, 'guardianInvites', GuardianInvite.deleteMany({ $or: [{ fromParentId: id }, ...(email ? [{ email }] : [])] }))
  // Paid plans: the invoices stay (tax law), under a pseudonym instead of the account.
  await tally(counts, 'subscriptionsPseudonymised', Subscription.updateMany({ ownerType: 'parent', ownerId: String(id) }, { $set: { ownerId: pseud.id } }))

  // A school's own list of parents: the rows with this email go, and the pupils let go of them.
  if (email) {
    const rows = await SchoolParent.find({ email }).select('_id').lean()
    const ids = rows.map((r) => r._id)
    await Student.updateMany({ parentIds: { $in: ids } }, { $pull: { parentIds: { $in: ids } } })
    await tally(counts, 'schoolInvites', ParentInvite.deleteMany({ $or: [{ email }, { parentId: { $in: ids } }] }))
    await tally(counts, 'schoolParents', SchoolParent.deleteMany({ _id: { $in: ids } }))
  }
  if (p) counts.account = (await ParentAccount.deleteOne({ _id: id })).deletedCount

  await scrubActor(counts, { role: 'parent', ids: [String(id)], emails: [email], uids: [p?.uid] }, pseud)
  await redactAudit(counts, [String(id), email, p?.uid, ...linkIds], pseud.email)
  return counts
}

// A child the parent made (picture-password login) with no other guardian and no school has
// nobody left who can reach them: they are erased with the parent. Anyone else keeps their account.
async function eraseOrphanedChildren(links, parentId) {
  const Child = require('../../models/Child')
  const Student = require('../../models/admin/Student')
  const { eraseLearner } = require('../dataRights')
  let n = 0
  for (const c of links.filter((x) => x.managedLearnerId)) {
    const others = await Child.exists({ email: c.email, parentId: { $ne: parentId } })
    const school = await Student.exists({ email: c.email })
    if (!others && !school) { await eraseLearner(c.email); n++ }
  }
  return n
}

// ── Teachers ─────────────────────────────────────────────────────────────────
async function eraseTeacher(email) {
  const e = lower(email)
  if (!e) throw new Error('No teacher')
  const Tutor = require('../../models/admin/Tutor')
  const Organization = require('../../models/admin/Organization')
  const OrgAdmin = require('../../models/admin/OrgAdmin')
  const pseud = pseudonym()
  const counts = {}
  const all = await Tutor.find({ email: e }).select('_id orgId uid photoURL').lean()
  const ids = all.map((t) => String(t._id))
  const uids = all.map((t) => t.uid)

  // Their own Solo workspace goes as a whole organisation.
  const solos = await Organization.find({ _id: { $in: all.map((t) => t.orgId) }, kind: 'solo' }).select('_id').lean()
  for (const o of solos) merge(counts, await eraseOrganization(o._id))

  const school = await Tutor.find({ email: e }).select('_id photoURL').lean()
  await leaveSchools(counts, school, pseud)
  // A Solo admin row left without a workspace.
  const leftover = await OrgAdmin.find({ email: e, orgId: null }).select('_id uid photoURL').lean()
  counts.files = (counts.files || 0) + await removeUploads(leftover.map((a) => a.photoURL))
  await tally(counts, 'adminAccounts', OrgAdmin.deleteMany({ _id: { $in: leftover.map((a) => a._id) } }))

  const actorIds = [...ids, ...leftover.map((a) => String(a._id))]
  await scrubActor(counts, { role: 'teacher', ids: actorIds, emails: [e], uids: [...uids, ...leftover.map((a) => a.uid)] }, pseud)
  await scrubActor(counts, { role: 'admin', ids: leftover.map((a) => String(a._id)) }, pseud)
  await redactAudit(counts, [e, ...actorIds, ...uids], pseud.email)
  return counts
}

// A teacher leaves the schools these Tutor rows belong to. What they made for the school stays
// with the school (tests, assignments, collections, questions, past marking) under "Former
// teacher"; their notes about pupils and their teaching profile go.
async function leaveSchools(counts, tutors, pseud) {
  if (!tutors.length) return
  const ids = tutors.map((t) => t._id)
  const str = ids.map(String)
  const Tutor = require('../../models/admin/Tutor')
  const Batch = require('../../models/admin/Batch')
  const Student = require('../../models/admin/Student')
  const SchoolParent = require('../../models/admin/Parent')
  const TeacherNote = require('../../models/admin/TeacherNote')
  const TeacherProfile = require('../../models/admin/TeacherProfile')
  const Test = require('../../models/tests/Test')
  const TestAssignment = require('../../models/tests/TestAssignment')
  const TestAttempt = require('../../models/tests/TestAttempt')
  const QuestionCollection = require('../../models/tests/QuestionCollection')
  const QuestionRevision = require('../../models/QuestionRevision')
  const TeamMatch = require('../../models/social/TeamMatch')
  const Announcement = require('../../models/comms/Announcement')
  const PublicQuestionSubmission = require('../../models/superadmin/PublicQuestionSubmission')
  const QuestionUploadBatch = require('../../models/superadmin/QuestionUploadBatch')

  await Batch.updateMany({ $or: [{ tutorIds: { $in: ids } }, { directTutorIds: { $in: ids } }, { 'subjects.teacherIds': { $in: ids } }] },
    { $pull: { tutorIds: { $in: ids }, directTutorIds: { $in: ids }, 'subjects.$[].teacherIds': { $in: ids } } })
  await Batch.updateMany({ createdByTutorId: { $in: ids } }, { $set: { createdByTutorId: null } })
  await Student.updateMany({ tutorIds: { $in: ids } }, { $pull: { tutorIds: { $in: ids } } })
  await SchoolParent.updateMany({ invitedByTutorId: { $in: ids } }, { $set: { invitedByTutorId: null } })
  await TeamMatch.updateMany({ createdByTutorId: { $in: ids } }, { $set: { createdByTutorId: null } })
  await tally(counts, 'teacherNotes', TeacherNote.deleteMany({ tutorId: { $in: ids } }))
  await tally(counts, 'teacherProfiles', TeacherProfile.deleteMany({ tutorId: { $in: ids } }))
  await tally(counts, 'studentMessages', require('../../models/comms/ClassNote').deleteMany({ tutorId: { $in: str } }))

  const kept = 'schoolWorkPseudonymised'
  await tally(counts, kept, Test.updateMany({ ownerTutorId: { $in: str } }, { $set: { ownerTutorId: pseud.id, ownerName: FORMER } }))
  await tally(counts, kept, TestAssignment.updateMany({ ownerTutorId: { $in: str } }, { $set: { ownerTutorId: pseud.id } }))
  await tally(counts, kept, QuestionCollection.updateMany({ ownerTutorId: { $in: str } }, { $set: { ownerTutorId: pseud.id } }))
  await tally(counts, kept, TestAttempt.updateMany({ 'items.manual.markedBy': { $in: str } },
    { $set: { 'items.$[i].manual.markedBy': pseud.id, 'items.$[i].manual.markedByName': FORMER } }, { arrayFilters: [{ 'i.manual.markedBy': { $in: str } }] }))
  await tally(counts, kept, QuestionRevision.updateMany({ editedBy: { $in: str } }, { $set: { editedBy: pseud.id } }))
  for (const M of questionModelList()) await tally(counts, kept, M.updateMany({ submittedBy: { $in: ids } }, { $set: { submittedBy: null, authorName: FORMER } }))
  await tally(counts, kept, PublicQuestionSubmission.updateMany({ authorTutorId: { $in: str } }, { $set: { authorTutorId: pseud.id, authorName: FORMER, authorEmail: '' } }))
  await tally(counts, kept, QuestionUploadBatch.updateMany({ submittedByTutorId: { $in: str } }, { $set: { submittedByTutorId: pseud.id, submittedByName: FORMER, submittedByEmail: pseud.email } }))
  await tally(counts, kept, Announcement.updateMany({ authorKey: { $in: str.map((id) => `teacher:${id}`) } }, { $set: { authorKey: `teacher:${pseud.id}`, authorName: FORMER } }))

  counts.files = (counts.files || 0) + await removeUploads(tutors.map((t) => t.photoURL))
  await tally(counts, 'teacherAccounts', Tutor.deleteMany({ _id: { $in: ids } }))
}

function questionModelList() {
  const { questionModels } = require('../../utils/questionModels')
  return Object.values(questionModels).flatMap((bySubject) => Object.values(bySubject))
}

// ── School admins and staff ──────────────────────────────────────────────────
// The admin who runs an organisation (Organization.adminUid) cannot leave it ownerless:
// routes/account.js refuses that request and offers deleting the organisation instead.
async function eraseAdmin(adminId) {
  const OrgAdmin = require('../../models/admin/OrgAdmin')
  const Organization = require('../../models/admin/Organization')
  const a = await OrgAdmin.findById(oid(adminId)).lean()
  const counts = { adminAccounts: 0 }
  if (!a) return counts
  const owns = await Organization.exists({ adminUid: a.uid })
  if (owns) throw Object.assign(new Error('This admin runs an organisation: delete the organisation instead.'), { code: 'ORG_OWNER' })
  const pseud = pseudonym()
  counts.files = await removeUploads([a.photoURL])
  counts.adminAccounts = (await OrgAdmin.deleteOne({ _id: a._id })).deletedCount
  const who = { ids: [String(a._id)], emails: [a.email], uids: [a.uid] }
  await scrubActor(counts, { role: 'admin', ...who }, pseud)
  await scrubActor(counts, { role: 'staff', ids: who.ids }, pseud)
  await redactAudit(counts, [...who.ids, a.email, a.uid], pseud.email)
  return counts
}

async function eraseStaff(email) {
  const e = lower(email)
  if (!e) throw new Error('No staff member')
  const OrgStaff = require('../../models/admin/OrgStaff')
  const OrgAdmin = require('../../models/admin/OrgAdmin')
  const pseud = pseudonym()
  const counts = {}
  const rows = await OrgStaff.find({ email: e }).select('_id uid').lean()
  // Staff sign in through an OrgAdmin row with no organisation of its own (adminAuthController).
  const signIn = await OrgAdmin.find({ email: e, orgId: null }).select('_id uid photoURL').lean()
  await tally(counts, 'staffRows', OrgStaff.deleteMany({ email: e }))
  counts.files = await removeUploads(signIn.map((a) => a.photoURL))
  await tally(counts, 'adminAccounts', OrgAdmin.deleteMany({ _id: { $in: signIn.map((a) => a._id) } }))
  const ids = [...rows, ...signIn].map((r) => String(r._id))
  const uids = [...rows, ...signIn].map((r) => r.uid)
  await scrubActor(counts, { role: 'staff', ids, emails: [e], uids }, pseud)
  await scrubActor(counts, { role: 'admin', ids }, pseud)
  await redactAudit(counts, [e, ...ids, ...uids], pseud.email)
  return counts
}

// ── Organisations ────────────────────────────────────────────────────────────
async function eraseOrganization(orgId) {
  const id = oid(orgId)
  if (!id) throw new Error('No organisation')
  const s = String(id)
  const pseud = pseudonym()
  const counts = {}
  const Organization = require('../../models/admin/Organization')
  const SAOrganization = require('../../models/superadmin/Organization')
  const org = await Organization.findById(id).lean()
  const saOrgs = await SAOrganization.find({ adminOrgId: s }).select('_id').lean()
  const saIds = saOrgs.map((o) => String(o._id))

  const people = await removePeople(counts, id, pseud)
  const roster = await removeRoster(counts, id, pseud)
  await removeContent(counts, id, pseud)
  await removePlatformSide(counts, s, saIds, pseud)

  // The organisation's own deletion request stays as the proof, without naming it.
  await require('../../models/DataRequest').updateMany({ subjectType: 'org', subjectId: s }, { $set: { subjectId: pseud.id, subjectName: '', subjectEmail: pseud.email } })
  counts.files = (counts.files || 0) + await removeUploads([org?.logoUrl])
  await tally(counts, 'organisations', SAOrganization.deleteMany({ adminOrgId: s }))
  await tally(counts, 'organisations', Organization.deleteMany({ _id: id }))
  await redactAudit(counts, [s, ...saIds, ...people, ...roster], pseud.email)
  return counts
}

// Teachers, admins and staff of the organisation. Someone who still teaches or works
// somewhere else keeps that account and its email; only their rows here go. -> their ids
async function removePeople(counts, id, pseud) {
  const Tutor = require('../../models/admin/Tutor')
  const OrgAdmin = require('../../models/admin/OrgAdmin')
  const OrgStaff = require('../../models/admin/OrgStaff')
  const gone = [] // ids, uids and emails that no longer belong to anybody, for the audit log
  const tutors = await Tutor.find({ orgId: id }).select('_id email uid photoURL').lean()
  await leaveSchools(counts, tutors, pseud)
  for (const t of tutors) {
    const elsewhere = await Tutor.exists({ email: t.email })
    const who = { ids: [String(t._id)], ...(elsewhere ? {} : { emails: [t.email], uids: [t.uid] }) }
    await scrubActor(counts, { role: 'teacher', ...who }, pseud)
    gone.push(...who.ids, ...(who.emails || []), ...(who.uids || []))
  }

  const admins = await OrgAdmin.find({ orgId: id }).select('_id email uid photoURL').lean()
  counts.files = (counts.files || 0) + await removeUploads(admins.map((a) => a.photoURL))
  await tally(counts, 'adminAccounts', OrgAdmin.deleteMany({ orgId: id }))
  for (const a of admins) {
    const elsewhere = (await Tutor.exists({ email: a.email })) || (await OrgStaff.exists({ email: a.email, orgId: { $ne: id } }))
    // The organisation's chats with Learnigo support are keyed by its admin's uid: they go either way.
    const who = { ids: [String(a._id)], uids: [a.uid], ...(elsewhere ? {} : { emails: [a.email] }) }
    await scrubActor(counts, { role: 'admin', ...who }, pseud)
    gone.push(...who.ids, ...who.uids, ...(who.emails || []))
  }

  const staff = await OrgStaff.find({ orgId: id }).select('_id email').lean()
  await tally(counts, 'staffRows', OrgStaff.deleteMany({ orgId: id }))
  for (const st of staff) {
    gone.push(String(st._id))
    if (await OrgStaff.exists({ email: st.email })) continue
    merge(counts, await eraseStaff(st.email))
  }
  return uniq(gone)
}

// Pupils, parents, groups and everything the school kept about them. -> roster and group ids
async function removeRoster(counts, id, pseud) {
  const s = String(id)
  const m = (p) => require(`../../models/${p}`)
  const Student = m('admin/Student')
  const Batch = m('admin/Batch')
  const ManagedLearner = m('ManagedLearner')
  const Child = m('Child')
  const students = (await Student.find({ orgId: id }).select('_id').lean()).map((x) => String(x._id))
  const batches = (await Batch.find({ orgId: id }).select('_id').lean()).map((x) => String(x._id))

  // Children the school made (picture-password logins): kept if a family looks after them.
  const managed = await ManagedLearner.find({ orgId: s }).select('email').lean()
  const { eraseLearner } = require('../dataRights')
  for (const ml of managed) {
    if (await Child.exists({ email: ml.email })) await ManagedLearner.updateOne({ _id: ml._id }, { $set: { orgId: null, batchId: null } })
    else { await eraseLearner(ml.email); counts.managedLearnersErased = (counts.managedLearnersErased || 0) + 1 }
  }

  for (const [name, path, field] of [
    ['classMoves', 'admin/StudentMove', 'orgId'], ['teacherNotes', 'admin/TeacherNote', 'orgId'], ['schoolConsents', 'admin/ConsentRecord', 'orgId'],
    ['importSessions', 'admin/ImportSession', 'orgId'], ['studentMessages', 'comms/ClassNote', 'orgId'], ['schoolParents', 'admin/Parent', 'orgId'], ['schoolInvites', 'admin/ParentInvite', 'orgId'],
    ['testAttempts', 'tests/TestAttempt', 'orgId'], ['testAssignments', 'tests/TestAssignment', 'orgId'], ['tests', 'tests/Test', 'orgId'],
    ['collections', 'tests/QuestionCollection', 'orgId'], ['teamMatches', 'social/TeamMatch', 'orgId'], ['groups', 'admin/Batch', 'orgId'],
    ['units', 'admin/OrgUnit', 'orgId'], ['years', 'admin/AcademicYear', 'orgId'], ['subjects', 'admin/Subject', 'orgId'],
    ['policies', 'admin/OrgPolicy', 'orgId'], ['teacherProfiles', 'admin/TeacherProfile', 'orgId'], ['students', 'admin/Student', 'orgId'],
  ]) await tally(counts, name, m(path).deleteMany({ [field]: m(path).schema.path(field).instance === 'ObjectId' ? id : s }))

  // The learner's own records only lose the school's name on them.
  await tally(counts, 'linkRequests', m('LinkRequest').deleteMany({ $or: [{ orgId: s }, { groupId: { $in: batches } }] }))
  await m('comms/ConsentRecord').updateMany({ studentId: { $in: students } }, { $set: { studentId: '' } })
  await m('comms/ConsentRecord').updateMany({ orgId: s }, { $set: { orgId: '' } })
  await tally(counts, 'learningEventsDetached', m('analytics/LearningEvent').updateMany({ orgId: s }, { $unset: { orgId: '' } }))
  await m('DataRequest').updateMany({ orgId: s }, { $set: { orgId: pseud.id } })
  return [...students, ...batches]
}

// Messages, announcements, API keys, the organisation's own questions and uploaded files.
async function removeContent(counts, id, pseud) {
  const s = String(id)
  const Announcement = require('../../models/comms/Announcement')
  const AnnouncementReceipt = require('../../models/comms/AnnouncementReceipt')
  const ApiKey = require('../../models/comms/ApiKey')
  const QuestionRevision = require('../../models/QuestionRevision')
  const QuestionUploadBatch = require('../../models/superadmin/QuestionUploadBatch')
  const PublicQuestionSubmission = require('../../models/superadmin/PublicQuestionSubmission')
  await deleteThreads(counts, { orgId: s })
  const ann = (await Announcement.find({ orgId: s }).select('_id').lean()).map((a) => a._id)
  await tally(counts, 'announcementReceipts', AnnouncementReceipt.deleteMany({ announcementId: { $in: ann } }))
  await tally(counts, 'announcements', Announcement.deleteMany({ _id: { $in: ann } }))
  await tally(counts, 'apiKeys', ApiKey.deleteMany({ orgId: s }))

  for (const M of questionModelList()) {
    const rows = await M.find({ orgId: s }).lean()
    if (!rows.length) continue
    // Pictures uploaded for these questions (/uploads/question-images/...).
    const pics = JSON.stringify(rows).match(/\/uploads\/question-images\/[^"\\?#]+/g) || []
    counts.files = (counts.files || 0) + await removeUploads(pics)
    await tally(counts, 'questionRevisions', QuestionRevision.deleteMany({ questionId: { $in: rows.map((q) => String(q._id)) } }))
    await tally(counts, 'questions', M.deleteMany({ orgId: s }))
  }
  const uploads = await QuestionUploadBatch.find({ orgId: s }).select('originalFileUrl').lean()
  counts.files = (counts.files || 0) + await removeUploads(uploads.map((u) => u.originalFileUrl))
  await tally(counts, 'questionUploads', QuestionUploadBatch.deleteMany({ orgId: s }))
  // Questions offered to the public bank stay with Learnigo's content team, without the author.
  await tally(counts, 'publicSubmissionsPseudonymised', PublicQuestionSubmission.updateMany({ orgId: s }, { $set: { orgId: pseud.id, authorTutorId: pseud.id, authorName: FORMER, authorEmail: '' } }))
}

// The super admin's side: plan and invoices (kept, pseudonymised), "view as" sessions,
// sign-in days, feature switches and settings that name the organisation.
async function removePlatformSide(counts, s, saIds, pseud) {
  const Subscription = require('../../models/superadmin/Subscription')
  const ViewAsSession = require('../../models/superadmin/ViewAsSession')
  const ActorDay = require('../../models/superadmin/ActorDay')
  const FeatureFlag = require('../../models/superadmin/FeatureFlag')
  const GlobalSettings = require('../../models/superadmin/GlobalSettings')
  await tally(counts, 'subscriptionsPseudonymised', Subscription.updateMany({ $or: [{ ownerType: 'org', ownerId: s }, { saOrgId: { $in: saIds } }] }, { $set: { ownerId: pseud.id, saOrgId: '' } }))
  await tally(counts, 'viewAsSessions', ViewAsSession.deleteMany({ orgId: s }))
  await tally(counts, 'signInDays', ActorDay.deleteMany({ orgId: s }))
  const needles = [s, ...saIds]
  for (const key of needles) await FeatureFlag.updateMany({ [`orgs.${key}`]: { $exists: true } }, { $unset: { [`orgs.${key}`]: '' } })
  for (const g of await GlobalSettings.find().lean()) {
    if (!mentions(g.value, needles)) continue
    await GlobalSettings.updateOne({ _id: g._id }, { $set: { value: replaceDeep(dropKeys(g.value, needles), needles, pseud.id) } })
  }
}

// { <orgId>: 80, other: 70 } -> { other: 70 }: settings keyed by organisation lose its key.
function dropKeys(v, keys) {
  if (Array.isArray(v)) return v.map((x) => dropKeys(x, keys))
  if (v && typeof v === 'object' && !(v instanceof Date)) return Object.fromEntries(Object.entries(v).filter(([k]) => !keys.includes(k)).map(([k, x]) => [k, dropKeys(x, keys)]))
  return v
}

function merge(into, from) {
  for (const [k, v] of Object.entries(from || {})) into[k] = typeof v === 'number' ? (into[k] || 0) + v : v
  return into
}

module.exports = { eraseParent, eraseTeacher, eraseAdmin, eraseStaff, eraseOrganization }
