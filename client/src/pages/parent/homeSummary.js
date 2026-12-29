// What the parent's Home page says first, worked out from data the server already sends
// (GET /children/:id/insights?days=7 and /analytics/overview). Plain functions, no React:
// homeSummary.test.mjs.

export const MOOD = (days) => (days >= 5 ? "great" : days >= 3 ? "good" : days >= 1 ? "some" : "quiet");

// Answers without a skill of their own are kept as "<subject>.general" ("Practice"): that says
// nothing to a parent, so the subject is named instead.
const named = (k) => !/\.general$/.test(String(k.id));
const allSkills = (insights) => (insights?.skills?.subjects || []).flatMap((g) => (g.skills || []).map((k) => ({ ...k, subject: k.subject || g.subject }))).filter(named);
const pick = (k) => ({ type: "skill", id: k.id, name: k.name, subject: k.subject });
const share = (x) => (x.attempts ? x.correct / x.attempts : 0);
const newest = (a, b) => String(b.lastAt || "").localeCompare(String(a.lastAt || ""));

// { english: { listen: { answered, correct } } } -> [{ subject, answered, share }]
function bySubject(matrix) {
  return Object.entries(matrix || {}).map(([subject, mods]) => {
    const cells = Object.values(mods || {});
    const answered = cells.reduce((n, c) => n + (c.answered || 0), 0);
    const correct = cells.reduce((n, c) => n + (c.correct || 0), 0);
    return { subject, answered, share: answered ? correct / answered : 0 };
  }).filter((x) => x.answered);
}

// One thing the child is best at: a skill they just learned, a skill they know well, or the
// subject with the most right answers this week. null: too early to say.
export function bestAt(insights, matrix) {
  const won = (insights?.findings || []).find((f) => f.id === "mastered" && f.skill && named(f.skill));
  if (won) return pick(won.skill);
  const skills = allSkills(insights);
  const known = skills.filter((k) => k.state === "secure" || k.state === "review").sort(newest)[0];
  if (known) return pick(known);
  const strong = skills.filter((k) => k.attempts >= 4 && share(k) >= 0.8 && k.state !== "practise").sort((a, b) => share(b) - share(a) || b.attempts - a.attempts)[0];
  if (strong) return pick(strong);
  const top = bySubject(matrix).filter((x) => x.answered >= 5 && x.share >= 0.6).sort((a, b) => b.share - a.share || b.answered - a.answered)[0];
  return top ? { type: "subject", subject: top.subject } : null;
}

// One thing that is hard right now, never the same as `best`. null: nothing stands out.
export function needsHelp(insights, matrix, best) {
  const other = (k) => !(best?.type === "skill" && best.id === k.id);
  const found = (insights?.findings || []).find((f) => String(f.id).startsWith("practise:") && f.skill && named(f.skill) && other(f.skill));
  if (found) return pick(found.skill);
  const hard = allSkills(insights).filter((k) => k.state === "practise" && other(k)).sort((a, b) => share(a) - share(b))[0];
  if (hard) return pick(hard);
  const low = bySubject(matrix).filter((x) => x.answered >= 10 && x.share < 0.7 && !(best?.type === "subject" && best.subject === x.subject)).sort((a, b) => a.share - b.share)[0];
  return low ? { type: "subject", subject: low.subject } : null;
}

// The ONE thing to do next.
export function nextStep({ waiting, setupDue, help, days, hasGoal }) {
  if (waiting) return "requests";
  if (setupDue) return "setup";
  if (help) return "help";
  if (!days) return "quiet";
  if (!hasGoal) return "goal";
  return "praise";
}

// "4A" or "5" reads better as "Class 4A"; "Grade 4" or "Year 3 Blue" stays as the school wrote it.
export const isShortClass = (name) => /^\d{1,2}\s?[-/]?\s?[a-z]?$/i.test(String(name || "").trim());
