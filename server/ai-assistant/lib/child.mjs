// What a child can reach through the teacher, and the one way a child's
// question is answered (AIX-001).
//
// - Topics: the subject areas listed in child-safety.json (all of them by
//   default), and every lesson pack, drafts included, unless LT_DRAFTS=off
//   (index.mjs). Questions about faith, philosophy and law are answered unless
//   child-safety.json "topicChecks" turns their check back on.
// - Answers: the safety rules look at the question first (lib/safety.mjs);
//   then the router answers from the rules and the lesson packs only. The
//   open sources (Wikipedia, open data, the language models) are not asked
//   in a child's session, so every answer is a lesson or a fixed line.
// - Videos: only from the approved channels in child-safety.json; none when
//   that list is empty.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { respond } from './router.mjs';
import { safetyPlan, guardOutput } from './safety.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SCOPE_FILE = path.join(ROOT, 'child-safety.json');

// { areas: Set of subject codes, channels: Set of channel names (lower case) }.
// A missing or broken file allows nothing, never everything.
export function loadScope(file = SCOPE_FILE) {
  let raw = {};
  try { raw = JSON.parse(fs.readFileSync(file, 'utf8')) || {}; } catch (e) { console.error(`child safety scope (${file}): ${e.message}; no topics or videos allowed`); }
  const list = (v) => (Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : []);
  return {
    areas: new Set(list(raw.topicAreas).map((a) => a.toUpperCase())),
    channels: new Set(list(raw.videoChannels).map((c) => c.toLowerCase())),
    // Topic checks switched on (faith, philosophy, law). A file that could not be read
    // keeps them all on, as it allows no topics at all.
    topicChecks: new Set(raw.topicAreas ? list(raw.topicChecks).map((c) => c.toLowerCase()) : ['faith', 'philosophy', 'law']),
  };
}

// A pack's subject area is the first part of its id (MATH in MATH-VEC-01).
export const areaOf = (pack) => String(pack?.id || '').split('-')[0].toUpperCase();

// The packs a child may reach: a new Map without the areas not listed.
export function withinScope(packs, scope) {
  const out = new Map();
  for (const [id, p] of packs) if (scope.areas.has(areaOf(p))) out.set(id, p);
  return out;
}

// Videos from approved channels only: a search's results are filtered by the
// channel's exact name. With no channels listed nothing is searched at all.
export function approvedVideos(videos, scope) {
  if (!videos || !scope.channels.size) return null;
  const ok = (v) => scope.channels.has(String(v?.channel || '').trim().toLowerCase());
  return { search: async (q) => (await videos.search(q)).filter(ok) };
}

// Every way an answer can come in a child's session. Rules, small talk,
// sums and shapes are fixed lines and fixed templates; packs and kb are the
// lesson packs; safety and miss are fixed lines; video is an approved channel.
export const CHILD_TIERS = new Set(['rules', 'talk', 'unclear', 'packs', 'kb', 'miss', 'safety', 'video']);

// One question, answered safely: the safety check first (a caught message
// gets its fixed line and nothing else happens), then the router with the
// child's sources, every event checked on its way out.
// -> { tier, category?, withheld? } (withheld: the question's words must not be logged).
export async function answerSafely(text, { safety, child = true, emit, ...options }) {
  const verdict = await safety.check(text, 'in');
  if (verdict) {
    emit({ type: 'plan', ...safetyPlan(verdict.category), tier: 'safety' });
    return { tier: 'safety', category: verdict.category, withheld: true };
  }
  const out = guardOutput(emit, safety);
  const sources = child ? { ...options, wiki: null, opendata: null, llm: null, fast: null } : options;
  let tier;
  try {
    tier = await respond(text, { ...sources, emit: out });
  } finally {
    await out.drain();
  }
  return out.spoiled ? { tier: 'safety', category: out.spoiled } : { tier };
}
