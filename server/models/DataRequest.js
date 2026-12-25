const mongoose = require('mongoose')

// A data-rights request (FND-071), shared by the Parent privacy centre (which
// creates them) and the Super Admin queue (which resolves them).
//   export: fulfilled straight away (the JSON download); kept here as the record.
//   delete: 30-day grace (`dueAt`). The guardian can cancel while it is pending.
//           The super admin approves it (status 'processing') or rejects it;
//           services/dataRights.js runDueDeletions() erases the learner once an
//           approved request is past dueAt, then marks it 'done'.
//
// Who is erased (CMP-001): `subjectType` says which kind of account, `subjectId` which one.
//   learner  subjectEmail is the learner's email (subjectId unused)
//   parent   subjectId is the ParentAccount id
//   teacher  subjectId is the teacher's email (every workspace they teach in)
//   admin    subjectId is the OrgAdmin id
//   staff    subjectId is the school staff member's email
//   org      subjectId is the organisation's id (admin database)
// subjectEmail is always the person's email so the queue can show it; after the
// erasure it is replaced by a pseudonym, so the request stays as proof without naming anyone.
const schema = new mongoose.Schema({
  // Required for learners (their key). A grown-up or an organisation is found by subjectId, and an
  // organisation's request may carry no email at all.
  subjectEmail: { type: String, required() { return (this.subjectType || 'learner') === 'learner' }, default: '', lowercase: true, trim: true, index: true },
  subjectName: { type: String, default: '' },
  subjectType: { type: String, enum: ['learner', 'parent', 'teacher', 'admin', 'staff', 'org'], default: 'learner', index: true },
  subjectId: { type: String, default: '' },
  requestedByRole: { type: String, required: true },
  requestedById: { type: String, required: true },
  orgId: { type: String, default: null },
  kind: { type: String, enum: ['export', 'delete'], required: true },
  status: { type: String, enum: ['pending', 'processing', 'done', 'rejected'], default: 'pending', index: true },
  dueAt: { type: Date, default: null },
  resolvedAt: { type: Date, default: null },
  resolvedBy: { type: String, default: '' },
  note: { type: String, default: '', maxlength: 500 },
  result: { type: mongoose.Schema.Types.Mixed, default: null }, // e.g. how many records were erased
  // The "what remains" check run straight after the erasure (services/erasure/remains.js), while
  // the subject's ids were still known: { checkedAt, collections, records, remaining, clean, sha256 }.
  // Collection names and counts only, no personal data. A delete request is only marked done
  // when it is clean; otherwise the request keeps the subject's email and id so it can run again.
  proof: { type: mongoose.Schema.Types.Mixed, default: null },
}, { timestamps: true })

module.exports = mongoose.models.DataRequest || mongoose.model('DataRequest', schema)
