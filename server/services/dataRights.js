// Data rights (FND-071, PAR-090, CMP-001): export everything we hold about a learner,
// and erase a learner, a parent, a teacher, a school admin or staff member, or a whole
// organisation across all three databases after a 30-day grace period.
//
//   exportLearner(email)                 -> a JSON-able object (no secrets, no hashes)
//   requestDeletion({ email, name, by, subjectType, subjectId }) -> DataRequest (kind 'delete', pending, dueAt +30 d)
//   cancelDeletion(id, by)               -> while still pending
//   (the super admin queue, SUP-060, approves and rejects: controllers/superadmin/supportController.js)
//   runDueDeletions(now)                 -> erases everyone whose approved request is due, and
//                                           marks it done only when nothing is left
//   eraseSubject(request)                -> the right cascade for the request's subjectType
//   eraseAndVerify(request)              -> the cascade, then the "what remains" check
//                                           (services/erasure/remains.js) -> { counts, proof, footprint }
//   eraseLearner(email)                  -> the learner cascade itself; returns counts
// Adults and organisations: services/erasure/accounts.js. Every collection, and what an
// erasure does to it: docs/DATA-MAP.md. test/integration/erasure.test.js proves nothing is left.
//
// The AI Teacher's question log (ai-assistant data/asks.jsonl and its in-memory list of
// recent questions) records the lesson, how it was answered and how long it took, but
// neither the child's words nor who asked: the API never forwards the learner to the assistant. There is nothing in
// it to find by a learner, so an erasure leaves it alone.
const mongoose = require('mongoose')
const DataRequest = require('../models/DataRequest')
const { pseudonym, tally, escapeRx, scrubActor, redactAudit } = require('./erasure/common')

const GRACE_DAYS = 30
const lower = (s) => String(s || '').trim().toLowerCase()

// Every collection keyed by the learner's email, in the main database.
function mainCollections() {
  return {
    learnerDays: require('../models/analytics/LearnerDay'),
    learningEvents: require('../models/analytics/LearningEvent'),
    answers: require('../models/StudentAnswer'),
    rounds: require('../models/StudentRound'),
    activity: require('../models/StudentActivity'),
    achievements: require('../models/StudentAchievement'),
    arSessions: require('../models/ARSession'),
    linkCodes: require('../models/LinkCode'),
    teacherMessages: require('../models/comms/ClassNote'), // what their teachers wrote to them
    // Adaptive learning (services/learning): levels, settings, goals, per-skill mastery, the decision log.
    learningProfile: require('../models/learning/LearnerProfile'),
    skillMastery: require('../models/learning/SkillMastery'),
    learningDecisions: require('../models/learning/LearningDecision'),
    puppy: require('../models/learning/PuppyState'), // the puppy's story (PUP-001)
    player: require('../models/learning/PlayerState'), // the kept earlier XP (LOOP-001)
    // Learning together and Shorts (services/social, services/shorts): the player card, prizes, interests.
    playerCard: require('../models/social/PlayerCard'),
    socialAwards: require('../models/social/SocialAward'),
    shortsInterest: require('../models/social/ShortsInterest'),
  }
}

async function exportLearner(email) {
  const e = lower(email)
  const Child = require('../models/Child')
  const ManagedLearner = require('../models/ManagedLearner')
  const Cheer = require('../models/Cheer')
  const ReportShare = require('../models/ReportShare')
  const Student = require('../models/admin/Student')
  const Organization = require('../models/admin/Organization')
  const cols = mainCollections()
  const out = { format: 'learnigo-learner-export/1', exportedAt: new Date().toISOString(), learnerEmail: e }

  const managed = await ManagedLearner.findOne({ email: e }).select('-loginCodeHash -pictureHash -failedLogins -lockedUntil').lean()
  if (managed) out.managedAccount = managed
  out.guardians = (await Child.find({ email: e }).select('-__v').lean()).map((c) => ({
    linkId: String(c._id), name: c.name, age: c.age, grade: c.grade, linkStatus: c.linkStatus, verifiedBy: c.verifiedBy, verifiedAt: c.verifiedAt,
    role: c.guardianRole, weeklyGoal: c.weeklyGoal, healthyUse: c.healthyUse, consentHistory: c.consentHistory, createdAt: c.createdAt,
  }))
  const schoolRows = await Student.find({ email: e }).lean()
  const orgs = await Organization.find({ _id: { $in: schoolRows.map((s) => s.orgId) } }).select('name').lean()
  const orgName = Object.fromEntries(orgs.map((o) => [String(o._id), o.name]))
  out.schools = schoolRows.map((s) => ({ school: orgName[String(s.orgId)] || '', name: s.name, grade: s.grade, status: s.status, since: s.createdAt }))

  for (const [key, M] of Object.entries(cols)) {
    let qry = M.find({ email: e }).select('-__v')
    if (key === 'linkCodes') qry = qry.select('-codeHash')
    out[key] = await qry.lean()
  }
  out.cheers = await Cheer.find({ learnerEmail: e }).select('-voice -__v').lean()
  out.together = await togetherExport(e)
  out.reportShares = await ReportShare.find({ learnerEmail: e }).select('-tokenHash -__v').lean()
  out.dataRequests = await DataRequest.find({ subjectEmail: e }).select('-__v').lean()
  out.counts = Object.fromEntries(Object.entries(out).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, v.length]))
  return out
}

// Learning together: what this learner did with others. Other learners are never named
// by email here (it is this learner's export, not theirs): only "with a friend".
async function togetherExport(e) {
  const Friendship = require('../models/social/Friendship')
  const BuddyMatch = require('../models/social/BuddyMatch')
  const TeamMatch = require('../models/social/TeamMatch')
  const PeerCheer = require('../models/social/PeerCheer')
  const [friendships, rounds, teamRows, sent, received] = await Promise.all([
    Friendship.find({ emails: e }).select('status since createdAt requestedBy').lean(),
    BuddyMatch.find({ emails: e }).select('kind subject module status players createdAt doneAt').lean(),
    TeamMatch.find({ emails: e }).select('title kind startsAt endsAt status teams.key teams.members').lean(),
    PeerCheer.find({ from: e }).select('sticker line createdAt').lean(),
    PeerCheer.find({ to: e }).select('sticker line createdAt seenAt').lean(),
  ])
  return {
    friendships: friendships.map((f) => ({ status: f.status, since: f.since, askedAt: f.createdAt, askedByMe: f.requestedBy === e })),
    rounds: rounds.map((m) => {
      const mine = m.players.find((p) => p.email === e)
      return { kind: m.kind, subject: m.subject, module: m.module, status: m.status, createdAt: m.createdAt, playedAt: mine?.playedAt || null, stars: mine?.stars ?? null, outOf: mine?.total ?? null }
    }),
    teams: teamRows.map((t) => ({ title: t.title, kind: t.kind, startsAt: t.startsAt, endsAt: t.endsAt, status: t.status, team: t.teams.find((x) => x.members.includes(e))?.key || null })),
    cheersSent: sent.map((c) => ({ sticker: c.sticker, line: c.line, at: c.createdAt })),
    cheersReceived: received.map((c) => ({ sticker: c.sticker, line: c.line, at: c.createdAt, seenAt: c.seenAt })),
  }
}

// ...and its erasure: friendships, rounds and cheers go; the learner leaves every team.
async function togetherErase(e) {
  const Friendship = require('../models/social/Friendship')
  const BuddyMatch = require('../models/social/BuddyMatch')
  const TeamMatch = require('../models/social/TeamMatch')
  const PeerCheer = require('../models/social/PeerCheer')
  const [f, m, c] = await Promise.all([
    Friendship.deleteMany({ emails: e }), BuddyMatch.deleteMany({ emails: e }), PeerCheer.deleteMany({ $or: [{ from: e }, { to: e }] }),
  ])
  const t = await TeamMatch.updateMany({ emails: e }, { $pull: { emails: e, 'teams.$[].members': e } })
  return { friendships: f.deletedCount, roundsTogether: m.deletedCount, peerCheers: c.deletedCount, teamsLeft: t.modifiedCount }
}

// How many records of each kind we hold (for the privacy centre), without loading them.
async function countLearner(email) {
  const e = lower(email)
  const out = {}
  for (const [key, M] of Object.entries(mainCollections())) out[key] = await M.countDocuments({ email: e })
  out.cheers = await require('../models/Cheer').countDocuments({ learnerEmail: e })
  return out
}

// The cascade. Learning data and the learner's own account go; the school's
// roster row is detached (the school keeps a record that a pupil existed only
// as an anonymised row, so its own counts don't silently break), and a teacher's
// record of a test keeps its scores but loses the child's name, email and answers.
// `ids` adds sign-in ids we cannot find from the email (a Google learner's uid).
async function eraseLearner(email, { ids: extraIds = [] } = {}) {
  const e = lower(email)
  if (!e) throw new Error('No learner')
  const pseud = pseudonym()
  const Child = require('../models/Child')
  const ManagedLearner = require('../models/ManagedLearner')
  const users = mongoose.models.User || require('../models/User')
  // Who the learner is, before their rows go: account ids and their guardians' link rows.
  const [user, managed, links] = await Promise.all([
    users.findOne({ email: e }).select('_id').lean(), ManagedLearner.find({ email: e }).select('_id').lean(), Child.find({ email: e }).select('_id').lean(),
  ])
  const ids = [user?._id, ...managed.map((m) => m._id), ...extraIds].filter(Boolean).map(String)
  const childIds = links.map((c) => String(c._id))

  const counts = {}
  for (const [key, M] of Object.entries(mainCollections())) counts[key] = (await M.deleteMany({ email: e })).deletedCount
  const Cheer = require('../models/Cheer')
  const ReportShare = require('../models/ReportShare')
  const GuardianInvite = require('../models/GuardianInvite')
  const IdempotencyKey = require('../models/IdempotencyKey')
  const LinkRequest = require('../models/LinkRequest')
  const ConsentRecord = require('../models/comms/ConsentRecord')
  const Thread = require('../models/comms/Thread')
  counts.cheers = (await Cheer.deleteMany({ learnerEmail: e })).deletedCount
  Object.assign(counts, await togetherErase(e))
  counts.reportShares = (await ReportShare.deleteMany({ learnerEmail: e })).deletedCount
  counts.guardianInvites = (await GuardianInvite.deleteMany({ $or: [{ learnerEmail: e }, { fromChildId: { $in: childIds } }] })).deletedCount
  counts.guardianLinks = (await Child.deleteMany({ email: e })).deletedCount
  counts.managedAccount = (await ManagedLearner.deleteMany({ email: e })).deletedCount
  counts.account = (await users.deleteMany({ email: e })).deletedCount
  // Requests the app may send twice are remembered for 72 hours under "<email>|<route>|<id>".
  counts.retryKeys = (await IdempotencyKey.deleteMany({ key: new RegExp(`^${escapeRx(e)}\\|`) })).deletedCount
  await tally(counts, 'linkRequests', LinkRequest.deleteMany({ childId: { $in: childIds } }))
  counts.consentRecords = (await ConsentRecord.deleteMany({ $or: [{ subjectEmail: e }, { childId: { $in: childIds } }] })).deletedCount
  // A grown-ups' conversation about the child stays theirs, without saying which child.
  await tally(counts, 'threadsDetached', Thread.updateMany({ childId: { $in: childIds } }, { $set: { childId: '', childName: '' } }))
  Object.assign(counts, await schoolErase(e, pseud))

  await scrubActor(counts, { role: 'student', ids: [...ids, e], emails: [e] }, pseud)
  await redactAudit(counts, [e, ...ids, ...childIds], pseud.email)
  return counts
}

// The school side: notes, moves and consent records about the pupil go, groups and teachers
// let go of them, the roster row is anonymised, and test attempts keep only their scores.
async function schoolErase(e, pseud) {
  const Student = require('../models/admin/Student')
  const Parent = require('../models/admin/Parent')
  const Batch = require('../models/admin/Batch')
  const Tutor = require('../models/admin/Tutor')
  const TeacherNote = require('../models/admin/TeacherNote')
  const StudentMove = require('../models/admin/StudentMove')
  const AdminConsent = require('../models/admin/ConsentRecord')
  const TestAssignment = require('../models/tests/TestAssignment')
  const Thread = require('../models/comms/Thread')
  const counts = { testAttemptsAnonymised: await anonymiseAttempts(e, pseud) }

  const schoolRows = await Student.find({ $or: [{ email: e }, { pendingEmail: e }] }).select('_id')
  const ids = schoolRows.map((s) => s._id)
  if (ids.length) {
    const strIds = ids.map(String)
    await Parent.updateMany({ studentIds: { $in: ids } }, { $pull: { studentIds: { $in: ids }, links: { studentId: { $in: ids } } } })
    await Batch.updateMany({ studentIds: { $in: ids } }, { $pull: { studentIds: { $in: ids } } })
    await Tutor.updateMany({ studentIds: { $in: ids } }, { $pull: { studentIds: { $in: ids } } })
    await TestAssignment.updateMany({ $or: [{ studentIds: { $in: strIds } }, { excludedStudentIds: { $in: strIds } }] }, { $pull: { studentIds: { $in: strIds }, excludedStudentIds: { $in: strIds } } })
    counts.teacherNotes = (await TeacherNote.deleteMany({ studentId: { $in: ids } })).deletedCount
    counts.classMoves = (await StudentMove.deleteMany({ studentId: { $in: ids } })).deletedCount
    counts.schoolConsents = (await AdminConsent.deleteMany({ studentId: { $in: ids } })).deletedCount
    await Thread.updateMany({ studentId: { $in: strIds } }, { $set: { studentId: '', childName: '' } })
    await Student.updateMany({ _id: { $in: ids } }, {
      $set: {
        name: 'Deleted learner', email: '', pendingEmail: '', pendingSince: null, externalId: '', age: null, leaveReason: '',
        status: 'inactive', batchIds: [], parentIds: [], tutorIds: [], accommodations: {},
      },
    })
  }
  counts.schoolRowsAnonymised = ids.length
  return counts
}

// A teacher's record of a test keeps its totals and per-question scores (so the class's
// results don't change) but not who sat it: no email, no name, no typed answers, no
// teacher's comment about them, no accommodations, no tab-switch log.
async function anonymiseAttempts(e, pseud) {
  const TestAttempt = require('../models/tests/TestAttempt')
  const rows = await TestAttempt.find({ studentEmail: e }).select('items').lean()
  for (const a of rows) {
    const items = (a.items || []).map((it) => {
      const rest = { ...it }
      delete rest.response
      delete rest.responseKey
      return rest.manual ? { ...rest, manual: { ...rest.manual, comment: '' } } : rest
    })
    await TestAttempt.collection.updateOne({ _id: a._id }, { $set: { studentEmail: pseud.email, studentName: 'Deleted learner', items, accommodations: null, events: [] } })
  }
  return rows.length
}

// One open deletion per subject: a learner by email, anyone else by their kind and id.
async function requestDeletion({ email, name, byRole, byId, orgId = null, note = '', subjectType = 'learner', subjectId = '' }) {
  const e = lower(email)
  const who = subjectType === 'learner'
    ? { subjectEmail: e, subjectType: { $in: ['learner', null] } }
    : { subjectType, subjectId: String(subjectId) }
  const open = await DataRequest.findOne({ ...who, kind: 'delete', status: { $in: ['pending', 'processing'] } })
  if (open) return { request: open, existing: true }
  const request = await DataRequest.create({
    subjectEmail: e, subjectName: name || '', subjectType, subjectId: String(subjectId || ''), requestedByRole: byRole, requestedById: String(byId), orgId,
    kind: 'delete', status: 'pending', dueAt: new Date(Date.now() + GRACE_DAYS * 86400000), note: String(note || '').slice(0, 500),
  })
  return { request, existing: false }
}

async function cancelDeletion(id, byId) {
  const r = await DataRequest.findOne({ _id: id, kind: 'delete', status: 'pending' })
  if (!r) return null
  r.status = 'rejected'
  r.resolvedAt = new Date()
  r.resolvedBy = String(byId)
  const who = (r.subjectType || 'learner') === 'learner' ? 'the guardian' : 'the account holder'
  r.note = `${r.note ? `${r.note} · ` : ''}Cancelled by ${who} during the grace period`.slice(0, 500)
  await r.save()
  return r
}

// The cascade a delete request asks for (requests made before subjectType existed are learners).
function eraseSubject(r) {
  const accounts = require('./erasure/accounts')
  switch (r.subjectType || 'learner') {
    case 'learner': return eraseLearner(r.subjectEmail)
    case 'parent': return accounts.eraseParent(r.subjectId)
    case 'teacher': return accounts.eraseTeacher(r.subjectId || r.subjectEmail)
    case 'admin': return accounts.eraseAdmin(r.subjectId)
    case 'staff': return accounts.eraseStaff(r.subjectId || r.subjectEmail)
    case 'org': return accounts.eraseOrganization(r.subjectId)
    default: throw new Error(`Unknown subject type ${r.subjectType}`)
  }
}

// The cascade, then the "what remains" check (services/erasure/remains.js) with the subject's
// emails and ids read BEFORE the cascade (it pseudonymises the request itself). When something
// is left, the request gets its subject back so the check and the erasure can run again.
//   -> { counts, proof, footprint } (footprint: every collection checked, with its count)
async function eraseAndVerify(r) {
  const remains = require('./erasure/remains')
  const subject = await remains.resolveSubject(r)
  const before = { subjectEmail: r.subjectEmail, subjectId: r.subjectId || '', subjectName: r.subjectName || '' }
  const counts = await eraseSubject(r)
  const footprint = await remains.whatRemains(subject, { excludeRequestId: r._id })
  const proof = remains.summarise(footprint)
  if (!proof.clean) await DataRequest.updateOne({ _id: r._id }, { $set: before })
  return { counts, proof, footprint }
}

const remainingText = (proof) => proof.remaining.map((x) => `${x.db}.${x.collection} (${x.count})`).join(', ')
const proofLine = (proof) => `Proof of deletion: 0 records in ${proof.collections} collections, checked ${proof.checkedAt}, sha256 ${proof.sha256.slice(0, 16)}`

// Run by a daily job (scripts/process-data-requests.js) or the super admin queue. One request
// that cannot run (an admin who still runs an organisation) is noted and the others still run.
// A request is only marked done when nothing is left; otherwise it stays 'processing' with a
// note saying where data remains, and the next run tries again.
async function runDueDeletions(now = new Date()) {
  const due = await DataRequest.find({ kind: 'delete', status: 'processing', dueAt: { $lte: now } })
  const done = []
  for (const r of due) {
    let out
    try { out = await eraseAndVerify(r) } catch (err) {
      if (!String(r.note || '').includes(err.message)) await DataRequest.updateOne({ _id: r._id }, { $set: { note: `${r.note ? `${r.note} · ` : ''}Erasure stopped: ${err.message}`.slice(0, 500) } })
      continue
    }
    r.result = out.counts
    r.proof = out.proof
    if (!out.proof.clean) {
      r.note = `${r.note ? `${r.note} · ` : ''}Erasure incomplete, data remains in ${remainingText(out.proof)}`.slice(0, 500)
      await r.save()
      continue
    }
    r.status = 'done'; r.resolvedAt = new Date()
    r.note = [r.note, proofLine(out.proof)].filter(Boolean).join('\n').slice(-500)
    await r.save()
    done.push({ id: String(r._id), type: r.subjectType || 'learner', counts: out.counts })
  }
  return done
}

module.exports = { GRACE_DAYS, exportLearner, countLearner, eraseLearner, eraseSubject, eraseAndVerify, proofLine, remainingText, requestDeletion, cancelDeletion, runDueDeletions }
