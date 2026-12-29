// "Nothing left" (CMP-001). For a learner, a parent, a teacher and an organisation: build a
// small world where every kind of record mentions them, ask for the deletion the way a person
// does (API), let the super admin approve it, run the due deletions, and then read EVERY
// document in all three databases looking for their email, ids or sign-in ids.
//
// Two guards keep this honest as the code grows:
//   - every model registered on the three connections is either seeded with the person in
//     the world below or listed in NOT_ABOUT with a reason. A new model fails this test
//     until somebody decides whether it can hold a person, and teaches the erasure about it.
//   - the scan reads every collection of every database, not a list we keep by hand.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const mongoose = require('mongoose')
const { start } = require('./harness')

let app
let conns // { main, admin, superadmin }: the in-process mongoose connections the models live on
const SERVER = path.join(__dirname, '..', '..')
const { EJSON } = mongoose.mongo.BSON
const files = [] // every file the worlds wrote, removed at the end in any case

test.before(async () => {
  app = await start()
  const base = `mongodb://${app.db.main.host}:${app.db.main.port}`
  Object.assign(process.env, { MONGODB_URI: `${base}/main`, ADMIN_MONGODB_URI: `${base}/admin`, SUPERADMIN_MONGODB_URI: `${base}/superadmin` })
  await mongoose.connect(process.env.MONGODB_URI)
  requireEveryModel(path.join(SERVER, 'models'))
  conns = { main: mongoose.connection, admin: require('../../db/adminDb'), superadmin: require('../../db/superAdminDb') }
  await Promise.all([conns.admin.asPromise(), conns.superadmin.asPromise()])
})
test.after(async () => {
  for (const f of files) fs.rmSync(f, { force: true })
  await mongoose.disconnect()
  await Promise.all([conns?.admin.close(), conns?.superadmin.close()])
  await app?.stop()
})

function requireEveryModel(dir) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name)
    if (f.isDirectory()) requireEveryModel(p)
    else if (f.name.endsWith('.js')) require(p)
  }
}

// Every model on every connection, as "<db>.<Model>" -> collection name.
function registered() {
  const out = {}
  for (const [db, c] of Object.entries(conns)) for (const [name, M] of Object.entries(c.models)) out[`${db}.${name}`] = M.collection.collectionName
  return out
}

// Documents anywhere that still mention any needle: ["<db>.<collection> <_id>: <needle>"].
async function leftovers(needles) {
  const low = needles.filter(Boolean).map((n) => String(n).toLowerCase())
  const cols = new Set(Object.entries(registered()).map(([k, c]) => `${k.split('.')[0]}.${c}`))
  for (const [db, c] of Object.entries(app.db)) for (const x of await c.db.listCollections().toArray()) cols.add(`${db}.${x.name}`)
  const hits = []
  for (const key of cols) {
    const [db, col] = key.split('.')
    for await (const d of app.db[db].collection(col).find()) {
      const text = EJSON.stringify(d).toLowerCase()
      const n = low.find((x) => text.includes(x))
      if (n) hits.push(`${key} ${d._id}: ${n}`)
    }
  }
  return hits
}

// Which registered models hold the person before the erasure, so none can be forgotten.
async function modelsHolding(needles) {
  const hits = await leftovers(needles)
  const reg = registered()
  return Object.keys(reg).filter((k) => hits.some((h) => h.startsWith(`${k.split('.')[0]}.${reg[k]} `)))
}

// ── What cannot hold whom (and why) ──────────────────────────────────────────
const QUESTION_BANKS = ['ListenEnglish', 'ListenMaths', 'ListenScience', 'ReadEnglish', 'ReadMaths', 'ReadScience', 'SpeakEnglish', 'SpeakMaths', 'SpeakScience', 'WriteEnglish', 'WriteMaths', 'WriteScience'].map((n) => `main.${n}`)
const PLATFORM = [ // Learnigo's own settings and staff: never about a customer by email or id
  'main.Counter', 'main.SiteVisitDay', 'superadmin.Incident', 'superadmin.PlanOverride', 'superadmin.Staff', 'superadmin.StaffSession', 'superadmin.JobRun',
  'superadmin.PlatformWeek', // weekly platform counts (OPS-008): numbers only, no email or id (platform-weeks.test.js checks)
]
const LEARNER_ONLY = [ // keyed by a learner's email; no adult or school id in them
  'main.User', 'main.EmailCode', 'main.IdempotencyKey', 'main.LearnerDay', 'main.StudentAnswer', 'main.StudentRound', 'main.StudentActivity',
  'main.StudentAchievement', 'main.ARSession', 'main.LinkCode', 'main.LearnerProfile', 'main.SkillMastery', 'main.LearningDecision', 'main.PuppyState',
  'main.PlayerState', 'main.PlayerCard', 'main.SocialAward', 'main.ShortsInterest', 'main.PeerCheer', 'main.BuddyMatch', 'main.LearningEvent',
]
const NOT_ABOUT = {
  // A learner is in a school only through their roster row (Student), whose id is kept,
  // anonymised; groups, notes, moves, assignments and parents point at that row, not at the child.
  learner: [...QUESTION_BANKS, ...PLATFORM, 'main.QuestionRevision', 'main.ParentAccount', 'superadmin.ParentChatMessage', 'superadmin.ChatMessage',
    'main.Announcement', 'main.ApiKey', 'main.Message', 'main.MessageFlag', 'main.JobRun', 'admin.AcademicYear', 'admin.OrgUnit', 'admin.OrgPolicy',
    'admin.Organization', 'superadmin.Organization', 'admin.OrgAdmin', 'admin.OrgStaff', 'admin.Subject', 'admin.Tutor', 'admin.TeacherProfile',
    'admin.Test', 'admin.QuestionCollection', 'admin.Batch', 'admin.Parent', 'admin.ParentInvite', 'admin.StudentMove', 'admin.TeacherNote',
    'admin.ConsentRecord', 'admin.TestAssignment', 'superadmin.FeatureFlag', 'superadmin.GlobalSettings', 'superadmin.PublicQuestionSubmission',
    'superadmin.QuestionUploadBatch', 'superadmin.Subscription', 'superadmin.SupportThread', 'superadmin.ViewAsSession'],
  // ClassNote: a teacher's message to a learner; parents only read it, nothing names them.
  parent: [...QUESTION_BANKS, ...PLATFORM, ...LEARNER_ONLY, 'main.ClassNote', 'main.QuestionRevision', 'main.Announcement', 'main.ApiKey', 'main.TeamMatch',
    'admin.AcademicYear', 'admin.OrgUnit', 'admin.OrgPolicy', 'admin.Organization', 'superadmin.Organization', 'admin.OrgAdmin', 'admin.OrgStaff',
    'admin.Subject', 'admin.Tutor', 'admin.TeacherProfile', 'admin.Test', 'admin.TestAssignment', 'admin.TestAttempt', 'admin.QuestionCollection',
    'admin.Batch', 'admin.Student', 'admin.StudentMove', 'admin.TeacherNote', 'admin.ConsentRecord', 'superadmin.ChatMessage', 'superadmin.FeatureFlag',
    'superadmin.GlobalSettings', 'superadmin.PublicQuestionSubmission', 'superadmin.QuestionUploadBatch'],
  // ReadEnglish is seeded with a teacher's question; the other banks have the same schema.
  teacher: [...QUESTION_BANKS.filter((m) => m !== 'main.ReadEnglish'), ...PLATFORM, ...LEARNER_ONLY, 'main.ParentAccount', 'main.Child', 'main.Cheer',
    'main.ReportShare', 'main.GuardianInvite', 'main.ConsentRecord', 'superadmin.ParentChatMessage', 'superadmin.ChatMessage', 'admin.AcademicYear',
    'admin.OrgUnit', 'admin.OrgPolicy', 'admin.Subject', 'admin.ParentInvite', 'admin.ConsentRecord', 'admin.StudentMove',
    'superadmin.FeatureFlag', 'superadmin.GlobalSettings', 'superadmin.SupportThread', 'admin.OrgStaff', 'main.ApiKey'],
  org: [...QUESTION_BANKS.filter((m) => m !== 'main.ReadEnglish'), ...PLATFORM, ...LEARNER_ONLY, 'main.ParentAccount', 'main.Child', 'main.Cheer',
    'main.ReportShare', 'main.GuardianInvite', 'superadmin.ParentChatMessage', 'main.MessageFlag', 'main.Message'],
}

// ── The world ────────────────────────────────────────────────────────────────
const r = (p) => require(`../../models/${p}`)
const oid = () => new mongoose.Types.ObjectId()
const later = () => new Date(Date.now() + 7 * 86400_000)

function writeFile(dir, name) {
  const p = path.join(SERVER, dir, name)
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, 'x')
  files.push(p)
  return p
}
const uploadUrl = (folder, name) => { writeFile(path.join('uploads', folder), name); return `http://localhost:5000/uploads/${folder}/${name}` }

async function seedWorld(k) {
  const L = `learner.${k}@kids.test`; const F = `friend.${k}@kids.test`; const P = `parent.${k}@home.test`; const Q = `co.${k}@home.test`
  const T = `teacher.${k}@school.test`; const A = `admin.${k}@school.test`; const ST = `staff.${k}@school.test`
  const uid = (x) => `uid-${x}-${k}-firebase`
  const f = {
    contact: uploadUrl('contact-attachments', `${k}-contact.pdf`), logo: uploadUrl('avatars', `${k}-logo.png`), avatar: uploadUrl('avatars', `${k}-admin.png`),
    sheet: uploadUrl('question-uploads', `${k}-sheet.xlsx`), picture: uploadUrl('question-images', `${k}-pic.png`),
    attachment: writeFile(path.join('private', 'message-attachments'), `${k}-attach.pdf`),
  }

  // The school, its people and its Solo neighbour (the teacher's own workspace).
  const S = await r('admin/Organization').create({ name: `School ${k}`, adminEmail: A, adminUid: uid('a'), status: 'approved', logoUrl: f.logo })
  const so = String(S._id)
  const saS = await r('superadmin/Organization').create({ name: `School ${k}`, adminEmail: A, adminUid: uid('a'), adminOrgId: so })
  const admin = await r('admin/OrgAdmin').create({ uid: uid('a'), email: A, orgId: S._id, photoURL: f.avatar })
  const staffSignIn = await r('admin/OrgAdmin').create({ uid: uid('st'), email: ST })
  const staff = await r('admin/OrgStaff').create({ orgId: S._id, email: ST, role: 'office', invitedBy: A, uid: uid('st') })
  await r('admin/OrgPolicy').create({ orgId: S._id })
  const unit = await r('admin/OrgUnit').create({ orgId: S._id, type: 'campus', name: 'Main', path: '/u/' })
  await r('admin/AcademicYear').create({ orgId: S._id, name: '2026', start: '2026-09-01', end: '2027-07-01' })
  const subject = await r('admin/Subject').create({ orgId: S._id, name: 'Maths' })
  const tutor = await r('admin/Tutor').create({ name: 'Tess', email: T, orgId: S._id, uid: uid('t') })
  const solo = await r('admin/Organization').create({ kind: 'solo', name: `Solo ${k}`, adminEmail: T, adminUid: uid('t'), status: 'approved' })
  await r('superadmin/Organization').create({ kind: 'solo', name: `Solo ${k}`, adminEmail: T, adminUid: uid('t'), adminOrgId: String(solo._id) })
  const soloAdmin = await r('admin/OrgAdmin').create({ uid: uid('t'), email: T, orgId: solo._id })
  const soloTutor = await r('admin/Tutor').create({ name: 'Tess', email: T, orgId: solo._id, uid: uid('t') })
  await r('admin/TeacherProfile').create({ orgId: S._id, tutorId: tutor._id, bio: 'Maths' })

  // Families and the learner.
  const parent = await r('ParentAccount').create({ uid: uid('p'), email: P, name: 'Pat' })
  const coParent = await r('ParentAccount').create({ uid: uid('q'), email: Q, name: 'Quinn' })
  const user = await r('User').create({ name: 'Lea', email: L, passwordHash: 'x', emailVerified: true })
  const childP = await r('Child').create({ parentId: parent._id, name: 'Lea', age: 9, email: L, linkStatus: 'verified', consentHistory: [{ action: 'guardian_consent', by: P }] })
  const childQ = await r('Child').create({ parentId: coParent._id, name: 'Lea', age: 9, email: L, linkStatus: 'verified', guardianRole: 'co', invitedByParentId: parent._id, consentHistory: [{ action: 'co_guardian_linked', by: P }] })
  const mlEmail = `ml-${k}@managed.learnigo.invalid`
  const mlP = await r('ManagedLearner').create({ name: 'Mo', email: mlEmail, loginCodeHash: `code-p-${k}`, pictureHash: 'x', createdByRole: 'parent', createdById: String(parent._id) })
  const childMl = await r('Child').create({ parentId: parent._id, name: 'Mo', age: 6, email: mlEmail, linkStatus: 'verified', managedLearnerId: mlP._id })
  // As if Lea also had a picture-password login, made by her teacher in the school.
  const mlL = await r('ManagedLearner').create({ name: 'Lea', email: L, loginCodeHash: `code-l-${k}`, pictureHash: 'x', createdByRole: 'teacher', createdById: String(tutor._id), orgId: so })

  // The school's roster, groups, notes, moves, consents, an import and tests.
  const parS = await r('admin/Parent').create({ name: 'Pat', email: P, orgId: S._id, invitedByTutorId: tutor._id })
  const stu = await r('admin/Student').create({ name: 'Lea', email: L, orgId: S._id, tutorIds: [tutor._id], parentIds: [parS._id], externalId: 'S1', accommodations: { note: 'needs breaks' } })
  const stuPending = await r('admin/Student').create({ name: 'Lea', pendingEmail: L, orgId: S._id })
  await r('admin/Parent').updateOne({ _id: parS._id }, { studentIds: [stu._id] })
  const batch = await r('admin/Batch').create({ name: 'Class', orgId: S._id, directTutorIds: [tutor._id], tutorIds: [tutor._id], subjects: [{ subject: subject._id, teacherIds: [tutor._id] }], studentIds: [stu._id], createdByTutorId: tutor._id, unitId: unit._id })
  await r('admin/Tutor').updateOne({ _id: tutor._id }, { studentIds: [stu._id], batchIds: [batch._id] })
  await r('admin/ParentInvite').create({ orgId: S._id, parentId: parS._id, email: P })
  await r('admin/StudentMove').create({ orgId: S._id, studentId: stu._id, kind: 'move', by: A })
  await r('admin/TeacherNote').create({ orgId: S._id, tutorId: tutor._id, studentId: stu._id, body: 'Lea reads well' })
  await r('comms/ClassNote').create({ sendId: `s-${k}`, orgId: so, orgName: `School ${k}`, tutorId: String(tutor._id), teacherName: 'Tess', groupId: String(batch._id), groupName: 'Class', studentId: String(stu._id), email: L, body: 'Well done' })
  await r('admin/ConsentRecord').create({ orgId: S._id, studentId: stu._id, basis: 'guardian', givenBy: 'Pat', recordedBy: A })
  await r('admin/ImportSession').create({ orgId: S._id, createdBy: A, headers: ['name', 'email', 'parent', 'teacher'], rows: [['Lea', L.toUpperCase(), P, T]] })
  const exam = await r('tests/Test').create({ orgId: so, ownerTutorId: String(tutor._id), ownerName: 'Tess', title: 'Quiz' })
  await r('tests/TestAssignment').create({ orgId: so, testId: String(exam._id), ownerTutorId: String(tutor._id), batchIds: [String(batch._id)], studentIds: [String(stu._id)] })
  await r('tests/TestAttempt').create({
    orgId: so, testId: String(exam._id), studentId: String(stu._id), studentEmail: L, studentName: 'Lea', score: 1, maxScore: 2, percent: 50, accommodations: { note: 'x' },
    items: [{ itemId: 'i1', response: 'my name is Lea', responseKey: 'lea', score: 1, manual: { score: 1, comment: 'Well done Lea', markedBy: String(tutor._id), markedByName: 'Tess' } }],
  })
  await r('tests/QuestionCollection').create({ orgId: so, ownerTutorId: String(tutor._id), name: 'Set' })

  // Messages, announcements, keys, a school question and its history, a team match.
  const thread = await r('comms/Thread').create({
    orgId: so, pairKey: `pair-${k}`, childId: String(childP._id), studentId: String(stu._id), childName: 'Lea', startedBy: `parent:${parent._id}`,
    participants: [{ key: `parent:${parent._id}`, role: 'parent', id: String(parent._id), name: 'Pat' }, { key: `teacher:${tutor._id}`, role: 'teacher', id: String(tutor._id), name: 'Tess' }],
  })
  const msg = await r('comms/Message').create({ threadId: thread._id, orgId: so, senderKey: `parent:${parent._id}`, senderRole: 'parent', body: 'Hello', attachments: [{ name: 'a.pdf', file: path.basename(f.attachment), type: 'application/pdf', size: 1 }] })
  await r('comms/MessageFlag').create({ messageId: msg._id, threadId: thread._id, orgId: so, reporterKey: `teacher:${tutor._id}`, senderKey: `parent:${parent._id}` })
  await r('comms/Message').create({ threadId: thread._id, orgId: so, senderKey: `teacher:${tutor._id}`, senderRole: 'teacher', body: 'Hello Pat' })
  const ann = await r('comms/Announcement').create({ authorKey: `teacher:${tutor._id}`, authorRole: 'teacher', authorName: 'Tess', orgId: so, audience: { type: 'group', ids: [String(batch._id)] }, title: 'Hi', body: 'Hello' })
  for (const to of [`parent:${parent._id}`, `student:${L}`, `admin:${admin._id}`, `teacher:${tutor._id}`]) await r('comms/AnnouncementReceipt').create({ announcementId: ann._id, to, role: to.split(':')[0] })
  await r('comms/ApiKey').create({ orgId: so, name: 'key', prefix: `pk-${k}`, hash: 'h', createdBy: `admin:${admin._id}` })
  const q = await r('ReadEnglish').collection.insertOne({ id: `q-${k}`, question: 'What?', orgId: so, submittedBy: tutor._id, authorName: 'Tess', image: f.picture })
  await r('QuestionRevision').create({ module: 'read', subject: 'english', questionId: String(q.insertedId), version: 1, editedBy: String(tutor._id), editedByRole: 'teacher' })
  const team = await r('social/TeamMatch').create({ orgId: S._id, batchId: batch._id, createdByTutorId: tutor._id, title: 'Quest', kind: 'quest', startsAt: new Date(), endsAt: later(), starsPerDayCap: 5, teams: [{ key: 'a', members: [L], goal: 5 }], emails: [L] })

  // Link requests between everyone.
  const lr = { expiresAt: later(), purgeAt: later() }
  await r('LinkRequest').create({ ...lr, kind: 'family', fromRole: 'parent', fromId: String(parent._id), fromEmail: P, toRole: 'student', toEmail: L, childId: String(childP._id) })
  await r('LinkRequest').create({ ...lr, kind: 'class', fromRole: 'teacher', fromId: String(tutor._id), fromEmail: T, toRole: 'student', toEmail: L, orgId: so, groupId: String(batch._id) })
  await r('LinkRequest').create({ ...lr, kind: 'enrol', fromRole: 'admin', fromId: String(admin._id), fromEmail: A, toRole: 'student', toEmail: L, orgId: so })
  await r('LinkRequest').create({ ...lr, kind: 'staff', fromRole: 'admin', fromId: String(admin._id), fromEmail: A, toRole: 'teacher', toEmail: T, orgId: so })

  // Family things.
  await r('Cheer').create({ learnerEmail: L, fromParentId: parent._id, fromName: 'Pat', sticker: 'star' })
  await r('ReportShare').create({ tokenHash: `share-${k}`, childId: childP._id, parentId: parent._id, learnerEmail: L, from: '2026-01-01', to: '2026-02-01', expiresAt: later() })
  await r('GuardianInvite').create({ learnerEmail: L, fromChildId: childP._id, fromParentId: parent._id, email: `new.${k}@home.test`, tokenHash: `inv-${k}`, expiresAt: later() })
  await r('GuardianInvite').create({ learnerEmail: `other.${k}@kids.test`, fromChildId: childQ._id, fromParentId: coParent._id, email: P, tokenHash: `inv2-${k}`, expiresAt: later() })

  // What every signed-in account leaves behind.
  const keys = { student: `student:${L}`, parent: `parent:${parent._id}`, teacher: `teacher:${tutor._id}`, admin: `admin:${admin._id}`, staff: `staff:${staffSignIn._id}` }
  for (const to of Object.values(keys)) await r('Notification').create({ to, kind: 'test', title: 'Hello' })
  for (const owner of [`student:${user._id}`, keys.parent, keys.teacher, keys.admin]) await r('comms/NotificationPref').create({ owner })
  for (const recipient of [keys.parent, keys.teacher, keys.admin]) await r('comms/JobRun').create({ kind: 'send', job: 'digest', period: '2026-W48', recipient })
  for (const to of [L, P, T, A, ST]) await r('Outbox').create({ to, subject: 'Hi' })
  await r('EmailCode').create({ email: L, purpose: 'verify', codeHash: 'x', expiresAt: later() })
  await r('IdempotencyKey').create({ key: `${L}|answer|abcdefgh`, route: 'answer' })
  await r('comms/ConsentRecord').create({ subjectEmail: L, subjectName: 'Lea', childId: String(childP._id), studentId: String(stu._id), orgId: so, purpose: 'learning', status: 'given', policyVersion: '1', byRole: 'parent', byId: String(parent._id), byName: 'Pat' })
  await r('DataRequest').create({ subjectEmail: L, subjectName: 'Lea', requestedByRole: 'parent', requestedById: String(parent._id), orgId: so, kind: 'export', status: 'done' })
  await r('DataRequest').create({ subjectEmail: F, subjectName: 'Fin', requestedByRole: 'teacher', requestedById: String(tutor._id), orgId: so, kind: 'export', status: 'done' })

  // Learning, together, the camera games.
  const cfg = require('../../config/social')
  const [a, b] = [L, F].sort()
  await r('social/Friendship').create({ a, b, emails: [L, F], requestedBy: L, status: 'active', approvals: [{ learner: L, byRole: 'parent', byId: String(parent._id) }, { learner: F, byRole: 'teacher', byId: String(tutor._id) }] })
  await r('social/BuddyMatch').create({ kind: 'buddy', subject: 'maths', module: 'read', emails: [L, F], players: [{ email: L }, { email: F }], createdBy: L, expiresAt: later() })
  await r('social/PeerCheer').create({ from: L, to: F, sticker: cfg.CHEER_STICKERS[0], line: cfg.CHEER_LINES[0], day: '2026-12-01' })
  await r('social/SocialAward').create({ email: L, kind: 'trophy', sourceType: 'team', sourceId: String(team._id) })
  await r('social/PlayerCard').create({ email: L, nickA: cfg.NICK_A[0], nickN: cfg.NICK_N[0], avatar: cfg.AVATARS[0], code: `CODE${k}`.toUpperCase() })
  for (const p of ['social/ShortsInterest', 'learning/PuppyState', 'learning/PlayerState', 'learning/LearnerProfile']) await r(p).create({ email: L })
  await r('learning/SkillMastery').create({ email: L, skill: 'maths.add', subject: 'maths' })
  await r('learning/LearningDecision').create({ email: L, type: 'level_up', reason: 'steady' })
  await r('analytics/LearnerDay').create({ email: L, date: '2026-12-01' })
  await r('analytics/LearningEvent').create({ email: L, kind: 'test', orgId: so })
  await r('StudentAnswer').create({ email: L.toUpperCase(), module: 'read', correct: true })
  await r('StudentRound').create({ email: L, module: 'read' })
  await r('StudentActivity').create({ email: L, date: new Date() })
  await r('StudentAchievement').create({ email: L, achievementId: 'first' })
  await r('ARSession').create({ email: L, clientSessionId: `cam-${k}`, gameId: 'pop', startedAt: new Date() })
  await r('LinkCode').create({ email: L, codeHash: 'x', expiresAt: later() })

  // The super admin's side.
  const day = '2026-12-01'
  const actors = [['student', String(user._id), ''], ['parent', String(parent._id), ''], ['teacher', String(tutor._id), so], ['admin', String(admin._id), so]]
  for (const [role, id, orgId] of actors) {
    await r('superadmin/ActorDay').create({ role, id, orgId, date: day })
    await r('superadmin/SessionRevocation').create({ role, id, before: new Date(Date.now() - 86400_000) })
  }
  const contacts = []
  for (const [email, role] of [[L, 'student'], [P, 'parent'], [T, 'teacher'], [A, 'admin']]) {
    contacts.push(await r('ContactMessage').create({ name: 'Someone', email, role, subject: 'Help', message: 'Please', attachmentUrl: email === L ? f.contact : '' }))
  }
  for (const c of contacts) await r('superadmin/SupportThread').create({ kind: 'contact', ref: String(c._id) })
  await r('superadmin/SupportThread').create({ kind: 'parent_chat', ref: uid('p') })
  await r('superadmin/SupportThread').create({ kind: 'admin_chat', ref: uid('a') })
  await r('ParentChatMessage').create({ parentUid: uid('p'), parentName: 'Pat', senderRole: 'parent', message: 'Hi' })
  await r('superadmin/ChatMessage').create({ adminUid: uid('a'), orgName: `School ${k}`, senderRole: 'admin', message: 'Hi' })
  for (const [targetRole, targetId, targetEmail, orgId] of [['parent', String(parent._id), P, ''], ['teacher', String(tutor._id), T, so], ['admin', String(admin._id), A, so]]) {
    await r('superadmin/ViewAsSession').create({ staffEmail: 'support@learnigo.test', targetRole, targetId, targetEmail, orgId, reason: 'help', expiresAt: later() })
  }
  await r('superadmin/Subscription').create({ ownerType: 'parent', ownerId: String(parent._id), plan: 'family_plus', invoices: [{ number: `INV-${k}-1`, amountCents: 500 }] })
  await r('superadmin/Subscription').create({ ownerType: 'org', ownerId: so, saOrgId: String(saS._id), plan: 'school' })
  await r('superadmin/Subscription').create({ ownerType: 'org', ownerId: String(solo._id), plan: 'solo_free' })
  await r('superadmin/QuestionUploadBatch').create({
    module: 'read', subject: 'english', submittedByTutorId: String(tutor._id), submittedByName: 'Tess', submittedByEmail: T, orgId: so, orgName: `School ${k}`,
    originalFilename: 'q.xlsx', originalFileUrl: f.sheet, rowCount: 1, reviewNotes: [{ by: A, text: 'ok' }], reviewedBy: A,
  })
  await r('superadmin/PublicQuestionSubmission').create({ module: 'read', subject: 'english', questionId: String(q.insertedId), orgId: so, authorTutorId: String(tutor._id), authorName: 'Tess', authorEmail: T })
  await r('superadmin/FeatureFlag').create({ key: `flag-${k}`, orgs: { [so]: 'on' } })
  await r('superadmin/GlobalSettings').create({ key: `ops.orgHealth.${k}`, value: { [so]: 80, other: 70 } })

  // The audit log, written the way the app writes it.
  const { audit } = require('../../utils/audit')
  await audit({ actor: { role: 'student', id: String(user._id), email: L } }, 'auth.signin')
  await audit({ actor: { role: 'parent', id: String(parent._id), email: P } }, 'learner.export', { targetType: 'learner', targetId: String(childP._id), meta: { email: L } })
  await audit({ actor: { role: 'teacher', id: String(tutor._id), email: T, orgId: so } }, 'grade.change', { targetType: 'learner', targetId: L })
  await audit({ actor: { role: 'admin', id: String(admin._id), email: A, orgId: so } }, 'staff.add', { targetType: 'staff', targetId: String(staff._id), meta: { email: ST } })

  return {
    L, P, T, A, ST, F, files: f, so,
    ids: { user, parent, coParent, childP, childQ, childMl, mlP, mlL, tutor, soloTutor, soloAdmin, solo, admin, staff, staffSignIn, stu, stuPending, batch, exam, S, saS },
    // A contact message's id is what the support desk's notes on it (SupportThread.ref) point at.
    needles: {
      learner: [L, user._id, mlL._id, childP._id, childQ._id, contacts[0]._id],
      parent: [P, parent._id, uid('p'), childP._id, childMl._id, mlEmail, parS._id, contacts[1]._id],
      teacher: [T, tutor._id, soloTutor._id, soloAdmin._id, solo._id, uid('t'), contacts[2]._id],
      org: [so, saS._id, A, admin._id, uid('a'), ST, staff._id, staffSignIn._id, uid('st'), tutor._id, stu._id, stuPending._id, batch._id, `School ${k}`, contacts[3]._id],
    },
  }
}

// The coverage guard: before erasing, every registered model either holds the person or is
// listed in NOT_ABOUT[kind].
async function assertCovered(kind, needles) {
  const holding = new Set(await modelsHolding(needles))
  const missing = Object.keys(registered()).filter((m) => !holding.has(m) && !NOT_ABOUT[kind].includes(m)).sort()
  assert.deepEqual(missing, [], `models that neither hold the ${kind} in this test's world nor are listed in NOT_ABOUT.${kind}`)
}

// The queue's "what remains" check (services/erasure/remains.js), before the erasure: it finds
// the subject in exactly the collections where the full scan finds them (the request itself
// aside), so the check can neither miss a collection nor block a request for nothing.
async function assertCheckMatchesScan(requestId, needles) {
  const v = await app.call('GET', `/api/superadmin/data-requests/${requestId}`, { token: app.tokens.superadmin() })
  assert.equal(v.status, 200, JSON.stringify(v.body))
  const found = new Set(v.body.footprint.filter((x) => x.count > 0).map((x) => `${x.db}.${x.collection}`))
  const holding = new Set((await leftovers(needles)).filter((h) => !h.includes(` ${requestId}:`)).map((h) => h.split(' ')[0]))
  assert.deepEqual([...holding].filter((c) => !found.has(c)).sort(), [], 'collections holding the subject that the queue check misses')
  assert.deepEqual([...found].filter((c) => !holding.has(c)).sort(), [], 'collections the queue check flags although nothing there holds the subject')
  assert.ok(v.body.remaining > 0)
}

// The queue's audit events name the subject by its kind and account or organisation id, never by email.
async function assertAuditTarget(requestId, targetType, targetIds) {
  const events = await app.db.main.collection('auditevents').find({ action: /^data_rights\./, 'meta.requestId': String(requestId) }).toArray()
  assert.ok(events.length >= 1)
  for (const e of events) {
    assert.equal(e.targetType, targetType, e.action)
    assert.ok(targetIds.map(String).includes(e.targetId), `${e.action} target ${e.targetId}`)
    assert.ok(!e.targetId.includes('@'), 'no email as the target')
  }
}

// Approve, move the grace period into the past, and run the due deletions, as the daily job does.
// `expect` ({ type, ids, needles }) also checks the queue's view and audit before the erasure,
// and its proof after.
async function approveAndRun(requestId, expect) {
  const sa = app.tokens.superadmin()
  if (expect) await assertCheckMatchesScan(requestId, expect.needles)
  const ok = await app.call('PATCH', `/api/superadmin/data-requests/${requestId}`, { token: sa, body: { status: 'processing' } })
  assert.equal(ok.status, 200, JSON.stringify(ok.body))
  if (expect) await assertAuditTarget(requestId, expect.type, expect.ids)
  await app.db.main.collection('datarequests').updateOne({ _id: new mongoose.Types.ObjectId(requestId) }, { $set: { dueAt: new Date(Date.now() - 1000) } })
  const run = await app.call('POST', '/api/superadmin/data-requests/run-due', { token: sa })
  assert.equal(run.status, 200, JSON.stringify(run.body))
  assert.equal(run.body.erased, 1)
  const after = await app.call('GET', `/api/superadmin/data-requests/${requestId}`, { token: sa })
  assert.equal(after.body.request.status, 'done')
  assert.equal(after.body.proof.clean, true, JSON.stringify(after.body.proof))
  assert.deepEqual(after.body.proof.remaining, [])
  assert.ok(after.body.proof.collections >= 20, 'the check looked at the collections that can hold this subject')
  assert.equal(after.body.erased, true)
  assert.match(after.body.request.note, /Proof of deletion: 0 records/)
  return run.body.done[0]
}

const toStrings = (list) => list.map(String)
const exists = (p) => fs.existsSync(p)
const filePath = (url) => path.join(SERVER, 'uploads', ...url.split('/uploads/')[1].split('/'))

// ── The tests ────────────────────────────────────────────────────────────────
test('a learner: after erasure nothing anywhere holds their email or ids; school test totals stay', async () => {
  const w = await seedWorld('lw')
  const needles = toStrings(w.needles.learner)
  await assertCovered('learner', needles)

  const asked = await app.call('POST', `/api/parent/children/${w.ids.childP._id}/delete-request`, { token: app.tokens.parent(String(w.ids.parent._id), w.P), body: { confirm: 'Lea' } })
  assert.equal(asked.status, 201, JSON.stringify(asked.body))
  await approveAndRun(asked.body.request.id, { type: 'learner', ids: [w.ids.user._id], needles })

  assert.deepEqual(await leftovers(needles), [])
  assert.equal(exists(filePath(w.files.contact)), false, 'the contact attachment file is gone')
  // The school keeps an anonymised roster row and the test's totals, nothing that says who.
  const row = await app.db.admin.collection('students').findOne({ _id: w.ids.stu._id })
  assert.equal(row.name, 'Deleted learner')
  assert.equal(row.externalId, '')
  const attempt = await app.db.admin.collection('testattempts').findOne({ testId: String(w.ids.exam._id) })
  assert.equal(attempt.score, 1)
  assert.equal(attempt.items[0].score, 1)
  assert.equal(attempt.items[0].response, undefined)
  assert.equal(attempt.items[0].manual.comment, '')
  assert.equal(attempt.studentName, 'Deleted learner')
  for (const c of ['teachernotes', 'studentmoves', 'consentrecords']) assert.equal(await app.db.admin.collection(c).countDocuments({ studentId: w.ids.stu._id }), 0, c)
  // Other people keep their accounts and their own things.
  assert.ok(await app.db.main.collection('parentaccounts').findOne({ _id: w.ids.parent._id }))
  assert.ok(await app.db.main.collection('threads').findOne({ pairKey: 'pair-lw' }), 'the grown-ups keep their conversation')
  await assertAuditChainHolds()
})

test('a parent: their account, links, messages and support chats go; children with other ways in stay', async () => {
  const w = await seedWorld('pw')
  const needles = toStrings(w.needles.parent)
  await assertCovered('parent', needles)

  const token = app.tokens.parent(String(w.ids.parent._id), w.P)
  assert.equal((await app.call('POST', '/api/account/deletion', { token, body: { confirm: 'someone@else.test' } })).status, 400)
  const asked = await app.call('POST', '/api/account/deletion', { token, body: { confirm: w.P, reason: 'leaving' } })
  assert.equal(asked.status, 201, JSON.stringify(asked.body))
  const st = await app.call('GET', '/api/account/deletion', { token })
  assert.equal(st.body.account.id, asked.body.request.id)
  const done = await approveAndRun(asked.body.request.id, { type: 'parent', ids: [w.ids.parent._id], needles })
  assert.equal(done.counts.managedLearnersErased, 1, 'the picture-login child only this parent looked after')

  assert.deepEqual(await leftovers(needles), [])
  assert.equal(exists(path.join(SERVER, 'private', 'message-attachments', 'pw-attach.pdf')), false)
  // Lea has a co-guardian and a school: her account stays. The invoice stays, unnamed.
  assert.ok(await app.db.main.collection('users').findOne({ email: w.L }))
  assert.ok(await app.db.main.collection('children').findOne({ _id: w.ids.childQ._id }))
  assert.equal(await app.db.superadmin.collection('subscriptions').countDocuments({ 'invoices.number': 'INV-pw-1' }), 1)
  await assertAuditChainHolds()
})

test('a teacher: every workspace; the Solo one goes whole, the school keeps their tests as "Former teacher"', async () => {
  const w = await seedWorld('tw')
  const needles = toStrings(w.needles.teacher)
  await assertCovered('teacher', needles)

  const token = app.tokens.teacher(String(w.ids.tutor._id), w.so, w.T)
  const asked = await app.call('POST', '/api/account/deletion', { token, body: { confirm: w.T.toUpperCase() } })
  assert.equal(asked.status, 201, JSON.stringify(asked.body))
  await approveAndRun(asked.body.request.id, { type: 'teacher', ids: [w.ids.tutor._id, w.ids.soloTutor._id], needles })

  assert.deepEqual(await leftovers(needles), [])
  const exam = await app.db.admin.collection('tests').findOne({ _id: w.ids.exam._id })
  assert.equal(exam.ownerName, 'Former teacher')
  const batch = await app.db.admin.collection('batches').findOne({ _id: w.ids.batch._id })
  assert.deepEqual([batch.tutorIds.length, batch.directTutorIds.length, batch.subjects[0].teacherIds.length], [0, 0, 0])
  assert.ok(await app.db.admin.collection('students').findOne({ _id: w.ids.stu._id, name: 'Lea' }), 'pupils stay')
  await assertAuditChainHolds()
})

test('an organisation: both databases, roster, groups, tests, uploads, its admin and staff; learners keep their accounts', async () => {
  const w = await seedWorld('ow')
  const needles = toStrings(w.needles.org)
  await assertCovered('org', needles)

  const token = app.tokens.admin(String(w.ids.admin._id), w.so, 'uid-a-ow-firebase')
  // The admin who runs it deletes the organisation, not just their own account.
  const own = await app.call('POST', '/api/account/deletion', { token, body: { scope: 'account', confirm: 'uid-a-ow-firebase@school.test' } })
  assert.equal(own.status, 409)
  assert.equal(own.body.code, 'ORG_OWNER')
  assert.equal((await app.call('POST', '/api/account/deletion', { token, body: { scope: 'organisation', confirm: 'Wrong name' } })).status, 400)
  const asked = await app.call('POST', '/api/account/deletion', { token, body: { scope: 'organisation', confirm: 'school ow' } })
  assert.equal(asked.status, 201, JSON.stringify(asked.body))
  const st = await app.call('GET', '/api/account/deletion', { token })
  assert.equal(st.body.organisation.id, asked.body.request.id)
  assert.equal(st.body.runsOrganisation.name, 'School ow')
  await approveAndRun(asked.body.request.id, { type: 'org', ids: [w.so], needles })

  assert.deepEqual(await leftovers(needles), [])
  for (const u of [w.files.logo, w.files.avatar, w.files.sheet, w.files.picture]) assert.equal(exists(filePath(u)), false, u)
  assert.ok(await app.db.main.collection('users').findOne({ email: w.L }), 'the learner keeps their own account')
  assert.ok(await app.db.main.collection('managedlearners').findOne({ _id: w.ids.mlP._id }), 'a family\'s picture-login child stays')
  assert.equal(await app.db.admin.collection('tutors').countDocuments({ email: w.T }), 1, 'the teacher keeps their Solo workspace')
  await assertAuditChainHolds()
})

test('a school admin who does not run the school, and a staff member: nothing left', async () => {
  const w = await seedWorld('aw')
  const uid2 = 'uid-a2-aw-firebase'
  const A2 = `${uid2}@school.test` // the test token's email
  const admin2 = await r('admin/OrgAdmin').create({ uid: uid2, email: A2, orgId: w.ids.S._id, photoURL: uploadUrl('avatars', 'aw-admin2.png') })
  await r('Notification').create({ to: `admin:${admin2._id}`, kind: 'test', title: 'Hello' })
  await r('comms/NotificationPref').create({ owner: `admin:${admin2._id}` })
  await r('Outbox').create({ to: A2, subject: 'Hi' })
  await r('superadmin/ActorDay').create({ role: 'admin', id: String(admin2._id), orgId: w.so, date: '2026-12-01' })
  const c2 = await r('ContactMessage').create({ name: 'Ada', email: A2, role: 'admin', subject: 'Help', message: 'Please' })
  await r('superadmin/SupportThread').create({ kind: 'contact', ref: String(c2._id) })
  await r('superadmin/ChatMessage').create({ adminUid: uid2, orgName: 'School aw', senderRole: 'admin', message: 'Hi' })

  const adminNeedles = toStrings([A2, admin2._id, uid2, c2._id])
  const tokenA = app.tokens.admin(String(admin2._id), w.so, uid2)
  const askedA = await app.call('POST', '/api/account/deletion', { token: tokenA, body: { confirm: A2 } })
  assert.equal(askedA.status, 201, JSON.stringify(askedA.body))
  await approveAndRun(askedA.body.request.id, { type: 'admin', ids: [admin2._id], needles: adminNeedles })
  assert.deepEqual(await leftovers(adminNeedles), [])
  assert.ok(await app.db.admin.collection('organizations').findOne({ _id: w.ids.S._id }), 'the school stays')

  const staffNeedles = toStrings([w.ST, w.ids.staff._id, w.ids.staffSignIn._id, 'uid-st-aw-firebase'])
  const tokenS = app.tokens.staff(String(w.ids.staffSignIn._id), w.so, String(w.ids.staff._id), 'office', w.ST)
  const askedS = await app.call('POST', '/api/account/deletion', { token: tokenS, body: { confirm: w.ST } })
  assert.equal(askedS.status, 201, JSON.stringify(askedS.body))
  await approveAndRun(askedS.body.request.id, { type: 'staff', ids: [w.ids.staff._id, w.ids.staffSignIn._id], needles: staffNeedles })
  assert.deepEqual(await leftovers(staffNeedles), [])
  await assertAuditChainHolds()
})

test('a delete request cannot be closed while anything remains: an organisation with no email, and grown-ups', async () => {
  const w = await seedWorld('cw')
  const sa = app.tokens.superadmin()
  const requests = app.db.main.collection('datarequests')
  const closeEarly = async (id, where) => {
    const res = await app.call('PATCH', `/api/superadmin/data-requests/${id}`, { token: sa, body: { status: 'done', note: 'All gone' } })
    assert.equal(res.status, 409, JSON.stringify(res.body))
    assert.equal(res.body.code, 'DATA_REMAINS')
    for (const c of where) assert.ok(res.body.message.includes(c), `${c} in: ${res.body.message}`)
    assert.notEqual((await requests.findOne({ _id: new mongoose.Types.ObjectId(String(id)) })).status, 'done')
  }

  // An organisation's request as older code could store it: no email at all.
  const { insertedId: orgReq } = await requests.insertOne({
    subjectEmail: '', subjectName: 'School cw', subjectType: 'org', subjectId: w.so, requestedByRole: 'admin', requestedById: String(w.ids.admin._id), orgId: w.so,
    kind: 'delete', status: 'processing', dueAt: new Date(Date.now() - 1000), note: '', createdAt: new Date(), updatedAt: new Date(),
  })
  await closeEarly(orgReq, ['admin.organizations', 'superadmin.organizations', 'admin.students', 'admin.tutors', 'main.threads', 'superadmin.subscriptions'])
  const view = await app.call('GET', `/api/superadmin/data-requests/${orgReq}`, { token: sa })
  assert.ok(view.body.remaining > 0)
  assert.equal(view.body.erased, false)
  await assertAuditTarget(orgReq, 'org', [w.so])

  // Grown-ups asking for their own account, before anything was erased.
  const ask = async (token, confirm) => {
    const res = await app.call('POST', '/api/account/deletion', { token, body: { confirm } })
    assert.equal(res.status, 201, JSON.stringify(res.body))
    return res.body.request.id
  }
  await closeEarly(await ask(app.tokens.parent(String(w.ids.parent._id), w.P), w.P), ['main.parentaccounts', 'main.children', 'superadmin.parentchatmessages'])
  await closeEarly(await ask(app.tokens.teacher(String(w.ids.tutor._id), w.so, w.T), w.T), ['admin.tutors', 'admin.organizations', 'admin.tests'])
  await closeEarly(await ask(app.tokens.staff(String(w.ids.staffSignIn._id), w.so, String(w.ids.staff._id), 'office', w.ST), w.ST), ['admin.orgstaffs', 'admin.orgadmins', 'main.outboxes'])

  // Once the organisation is erased, the check is clean and the request closes with its proof.
  const ran = await app.call('POST', `/api/superadmin/data-requests/${orgReq}/run-deletion`, { token: sa })
  assert.equal(ran.status, 200, JSON.stringify(ran.body))
  assert.equal(ran.body.proof.clean, true, JSON.stringify(ran.body.proof))
  assert.equal(ran.body.footprint.reduce((n, x) => n + x.count, 0), 0)
  const done = await app.call('PATCH', `/api/superadmin/data-requests/${orgReq}`, { token: sa, body: { status: 'done', note: 'Erased' } })
  assert.equal(done.status, 200, JSON.stringify(done.body))
  assert.match(done.body.request.note, /Proof of deletion: 0 records/)
  const closed = await app.db.main.collection('auditevents').findOne({ action: 'data_rights.done', 'meta.requestId': String(orgReq) })
  assert.equal(closed.targetType, 'org')
  assert.ok(closed.targetId.startsWith('erased-'), 'after the erasure the event names the pseudonym, not the organisation')
  await assertAuditChainHolds()
})

test('a due deletion that leaves data behind is not marked done, keeps its subject, and runs again', async () => {
  const rights = require('../../services/dataRights')
  const accounts = require('../../services/erasure/accounts')
  const DataRequest = r('DataRequest')
  const P = oid()
  const email = 'left.behind@home.test'
  await app.db.main.collection('parentaccounts').insertOne({ _id: P, uid: 'uid-left-behind', email, name: 'L' })
  await r('Notification').create({ to: `parent:${P}`, kind: 'test', title: 'Hello' })
  await r('Outbox').create({ to: email, subject: 'Hi' })
  const { request } = await rights.requestDeletion({ email, name: 'L', byRole: 'parent', byId: String(P), subjectType: 'parent', subjectId: String(P) })
  await DataRequest.updateOne({ _id: request._id }, { $set: { status: 'processing', dueAt: new Date(Date.now() - 1000) } })

  // An erasure that pseudonymises the request but forgets everything else.
  const real = accounts.eraseParent
  accounts.eraseParent = async (id) => {
    await DataRequest.updateMany({ subjectId: String(id) }, { $set: { subjectId: 'erased-0000', subjectEmail: 'erased-0000@erased.invalid' } })
    return { account: 0 }
  }
  let first
  try { first = await rights.runDueDeletions() } finally { accounts.eraseParent = real }
  assert.ok(!first.some((d) => d.id === String(request._id)))
  let row = await DataRequest.findById(request._id).lean()
  assert.equal(row.status, 'processing')
  assert.equal(row.proof.clean, false)
  assert.deepEqual(row.proof.remaining.map((x) => `${x.db}.${x.collection}`).sort(), ['main.notifications', 'main.outboxes', 'main.parentaccounts'])
  assert.match(row.note, /Erasure incomplete, data remains in main\.parentaccounts \(1\)/)
  assert.equal(row.subjectId, String(P), 'the request still names its subject, so it can run again')
  assert.equal(row.subjectEmail, email)
  assert.equal((await app.call('PATCH', `/api/superadmin/data-requests/${request._id}`, { token: app.tokens.superadmin(), body: { status: 'done' } })).status, 409)

  const second = await rights.runDueDeletions()
  assert.ok(second.some((d) => d.id === String(request._id) && d.type === 'parent'))
  row = await DataRequest.findById(request._id).lean()
  assert.equal(row.status, 'done')
  assert.equal(row.proof.clean, true)
  assert.notEqual(row.subjectId, String(P))
  assert.deepEqual(await leftovers([email, String(P), 'uid-left-behind']), [])
})

test('a deletion can be cancelled during the grace period, and only by its owner', async () => {
  const P = oid()
  await app.db.main.collection('parentaccounts').insertOne({ _id: P, uid: 'uid-cancel', email: 'cancel@home.test', name: 'C' })
  const token = app.tokens.parent(String(P), 'cancel@home.test')
  const asked = await app.call('POST', '/api/account/deletion', { token, body: { confirm: 'cancel@home.test' } })
  assert.equal(asked.status, 201)
  const again = await app.call('POST', '/api/account/deletion', { token, body: { confirm: 'cancel@home.test' } })
  assert.equal(again.status, 200)
  assert.equal(again.body.existing, true)
  const other = app.tokens.parent(String(oid()), 'other@home.test')
  assert.equal((await app.call('DELETE', `/api/account/deletion/${asked.body.request.id}`, { token: other })).status, 404)
  assert.equal((await app.call('DELETE', `/api/account/deletion/${asked.body.request.id}`, { token })).status, 200)
  assert.equal((await app.call('GET', '/api/account/deletion', { token })).body.account, undefined)
  assert.equal((await app.call('GET', '/api/account/deletion', { token: app.tokens.student('kid@kids.test') })).status, 403)
})

test('time limits: TTL indexes on answers and camera rounds, the daily sweep for contact messages', async () => {
  const retention = require('../../config/retention')
  await Promise.all([r('StudentAnswer').init(), r('ARSession').init()])
  const ttl = async (col, field) => (await app.db.main.collection(col).indexes()).find((i) => i.key[field] === 1 && i.expireAfterSeconds != null)?.expireAfterSeconds
  assert.equal(await ttl('studentanswers', 'timestamp'), retention.answersDays * 86400)
  assert.equal(await ttl('arsessions', 'startedAt'), retention.cameraSessionsDays * 86400)

  const ContactMessage = r('ContactMessage')
  const url = uploadUrl('contact-attachments', 'old-contact.pdf')
  const old = await ContactMessage.create({ name: 'Old', email: 'old@x.test', role: 'other', subject: 's', message: 'm', attachmentUrl: url })
  await ContactMessage.collection.updateOne({ _id: old._id }, { $set: { createdAt: new Date(Date.now() - (retention.contactMessagesDays + 1) * 86400_000) } })
  const fresh = await ContactMessage.create({ name: 'New', email: 'new@x.test', role: 'other', subject: 's', message: 'm' })
  const swept = await require('../../services/erasure/common').sweepRetention()
  assert.ok(swept.contactMessages >= 1)
  assert.equal(await ContactMessage.countDocuments({ _id: old._id }), 0)
  assert.equal(await ContactMessage.countDocuments({ _id: fresh._id }), 1)
  assert.equal(exists(filePath(url)), false)
})

test('migration: answer and round emails are lower-cased (dry run first, --apply writes)', async () => {
  const m = require('../../scripts/migrations/2026-12-02-lowercase-answer-emails')
  await app.db.main.collection('studentanswers').insertOne({ email: ' Mixed.Case@Kids.test', module: 'read', correct: true })
  await app.db.main.collection('studentrounds').insertOne({ email: 'Mixed.Case@Kids.test', module: 'read' })
  const plan = await m.plan(app.db.main.db)
  assert.ok(plan.studentanswers >= 1 && plan.studentrounds >= 1)
  assert.equal(await app.db.main.collection('studentrounds').countDocuments({ email: 'Mixed.Case@Kids.test' }), 1, 'a dry run writes nothing')
  await m.apply(app.db.main.db)
  assert.equal(await app.db.main.collection('studentanswers').countDocuments({ email: 'mixed.case@kids.test' }), 1)
  assert.equal(await app.db.main.collection('studentrounds').countDocuments({ email: 'mixed.case@kids.test' }), 1)
  assert.deepEqual(await m.plan(app.db.main.db), { studentanswers: 0, studentrounds: 0 })
})

// The audit log still verifies end to end: redacted events keep their links.
async function assertAuditChainHolds() {
  const v = await app.call('GET', '/api/superadmin/audit/verify', { token: app.tokens.superadmin() })
  assert.equal(v.status, 200)
  assert.equal(v.body.ok, true, JSON.stringify(v.body.firstBreak))
}
