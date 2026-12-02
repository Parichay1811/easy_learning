// Area stars (0-3) per module and subject, from the scores of the learner's sessions
// (StudentActivity.sessions). One rule, used by /api/dashboard/module-stars and by
// /api/learn/player (LOOP-001): average score >= 84 -> 3, >= 66 -> 2, >= 33 -> 1.
function moduleStars(activity) {
  const totals = {}
  for (const day of activity || []) {
    for (const s of day.sessions || []) {
      // A round with nothing to score (every question unheard by the microphone) has no score: left out.
      if (s.score === null) continue
      const key = s.subject && s.subject !== 'general' ? `${s.module}_${s.subject}` : s.module
      if (!totals[key]) totals[key] = { sum: 0, count: 0 }
      totals[key].sum += s.score || 0
      totals[key].count += 1
    }
  }
  const stars = {}
  for (const [key, { sum, count }] of Object.entries(totals)) {
    const avg = sum / count
    stars[key] = avg >= 84 ? 3 : avg >= 66 ? 2 : avg >= 33 ? 1 : 0
  }
  return stars
}

module.exports = { moduleStars }
