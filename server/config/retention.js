// How long we keep things that had no limit before (CMP-001). Every period is in days.
// docs/DATA-MAP.md lists every collection with its period and why; the owner confirms
// these numbers there. Changing a TTL period later needs the old index dropped first
// (MongoDB refuses a second TTL index on the same field with another period).
//
//   answers         StudentAnswer: every raw answer (question, what the child typed, right or not).
//                   2 years, the same as the raw LearningEvent log. The per-day rollups
//                   (LearnerDay) and per-skill state (SkillMastery) keep the long view.
//   cameraSessions  ARSession: every camera-game round with its movement measures.
//                   2 years. The child's journey (levels cleared) is rebuilt from these, so
//                   a child away for longer than this starts the camera journey again.
//   contactMessages ContactMessage (and its attachment file): 2 years after it was sent.
//                   Removed by the daily job `retention.sweep` (services/consoleJobs.js),
//                   not a TTL index, because the attachment file on disk must go too.
const DAY = 86400

module.exports = {
  answersDays: 730,
  cameraSessionsDays: 730,
  contactMessagesDays: 730,
  seconds: (days) => days * DAY,
}
