// Read-along: which word the teacher is saying now, so the captions and the
// question text can light it up as it is spoken (components/VoiceBar/ReadAlongText.jsx).
// Pure functions, no browser needed (tested in readAlong.test.mjs).
//
// Word timings have one shape wherever they come from:
//
//   { words: [{ text, start, end }], source }   start/end in seconds from the
//                                               start of the sentence's audio
//
//  - the browser's voice: no timings at all. Its SpeechSynthesisUtterance
//    "boundary" events say which word starts now (wordAtChar below); voices
//    that send none keep the whole-sentence highlight;
//  - the server's voice (narrator.js playClip): estimateTimings() below, from
//    the length of each word and the pauses its punctuation makes, fitted to the
//    clip as it really is: its duration, the silence before and after the
//    speech, and the pauses inside it (speechSpan(), read from the WAV itself).
//    Expected drift: see ESTIMATE_DRIFT below.
//  - REAL TIMINGS LATER: when the voice files are made ahead of time (SPD-009),
//    a forced aligner can write the same { words, source: "aligner" } next to
//    each clip. The narrator uses a sentence's own `timings` before any
//    estimate (narrator.js timingsFor), so they only need to reach the segment
//    (e.g. from the voice file's manifest, or a header of GET /tts).
//
// Words are counted the same way everywhere (tokenize): runs of non-space
// characters with at least one letter or digit, punctuation kept on the word.
// Languages written without spaces (Chinese, Japanese) are one "word" per
// sentence, so they keep the whole-sentence highlight.

// How far the estimate is expected to be from the voice, in seconds. Measured
// (Dec 2026) against Whisper base.en word timings on 86 clips of the server
// voice, each clip's start taken from the audio (exact: the voice's silence is
// digital zero): for one-sentence clips, as the narrator plays them, half the
// words start within 0.25 s of their estimate and 90% within 0.42 s (worst
// 0.69 s); long clips of many sentences drift more (90% within 0.64 s).
// Whisper's own word times are only good to about 0.1 to 0.2 s, so these are
// rough. Fitting to the pauses in the audio is what keeps the drift from
// adding up over a sentence (without it: 90% within 0.54 s on one sentence).
// Real aligner timings (see above) would bring this to the ~150 ms of the browser voice.
export const ESTIMATE_DRIFT = { median: 0.25, p90: 0.42, max: 0.69 };

/* ── Words ──────────────────────────────────────────────────────────────── */

const HAS_WORD = /[\p{L}\p{N}]/u;

/**
 * The text as tokens, spaces kept (so it can be shown exactly as written):
 *   [{ text, at (character index), word (0, 1, 2… or -1 for spaces and lone
 *   punctuation) }]
 */
export function tokenize(text) {
  const out = [];
  let w = 0;
  for (const m of String(text ?? "").matchAll(/\s+|\S+/g)) {
    const t = m[0];
    const isWord = !/^\s/.test(t) && HAS_WORD.test(t);
    out.push({ text: t, at: m.index, word: isWord ? w++ : -1 });
  }
  return out;
}

/** Just the words: [{ text, at }]. */
export function wordList(text) {
  return tokenize(text).filter((t) => t.word >= 0).map(({ text: tx, at }) => ({ text: tx, at }));
}

/** A word without the punctuation around it ("Hello," -> "Hello"), for saying it alone. */
export function bareWord(token) {
  return String(token || "").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
}

/** The word a character index falls in (a "boundary" event's charIndex), or -1. */
export function wordAtChar(text, charIndex) {
  const words = wordList(text);
  let found = -1;
  for (let i = 0; i < words.length; i += 1) {
    if (words[i].at <= charIndex) found = i;
    else break;
  }
  // A boundary on the space before a word means that word.
  if (found < words.length - 1) {
    const w = words[found];
    if (!w || charIndex >= w.at + w.text.length) found += 1;
  }
  return Math.min(found, words.length - 1);
}

// How long a word takes to say, in rough units (about 55 ms each at the
// teacher's usual speed): its letters, digits said as longer words, and a
// little for every word however short.
function weight(word) {
  const letters = (word.match(/\p{L}/gu) || []).length;
  const digits = (word.match(/\p{N}/gu) || []).length;
  return 1.6 + letters + digits * 2.5;
}

/**
 * The word in `to` that matches word `i` of `from`. The same text (or the same
 * number of words) maps one to one; when the voice said it differently (maths
 * made speakable: "7 − 2" said "seven minus two") the place is carried over by
 * how far through the sentence it is. Never goes backwards as `i` grows.
 */
export function mapWord(from, to, i) {
  if (i < 0) return -1;
  const a = wordList(from);
  const b = wordList(to);
  if (!b.length) return -1;
  if (a.length === b.length) return Math.min(i, b.length - 1);
  if (!a.length) return 0;
  const k = Math.min(i, a.length - 1);
  const wa = a.map((w) => weight(w.text));
  const totalA = wa.reduce((s, x) => s + x, 0);
  let before = 0;
  for (let j = 0; j < k; j += 1) before += wa[j];
  const frac = (before + wa[k] / 2) / totalA;
  const wb = b.map((w) => weight(w.text));
  const totalB = wb.reduce((s, x) => s + x, 0);
  let acc = 0;
  for (let j = 0; j < b.length; j += 1) {
    acc += wb[j];
    if (acc / totalB >= frac) return j;
  }
  return b.length - 1;
}

/**
 * Where `part`'s words start inside `whole`'s words (both as wordList), or -1.
 * Compared word by word, so a sentence still matches its paragraph when the
 * spaces or line breaks differ.
 */
export function findWords(whole, part) {
  if (!part.length || part.length > whole.length) return -1;
  outer: for (let s = 0; s + part.length <= whole.length; s += 1) {
    for (let j = 0; j < part.length; j += 1) {
      if (whole[s + j].text !== part[j].text) continue outer;
    }
    return s;
  }
  return -1;
}

/* ── Timings ────────────────────────────────────────────────────────────── */

const COMMA_PAUSE = 3.5; // units after , ; : — (about 0.2 s)
const STOP_PAUSE = 6; // units after . ! ? inside a clip (about 0.35 s)
// When nothing is known about the clip but its length: the server voice starts
// with about 0.45 s of quiet and ends with about 0.7 s (measured on its clips);
// these smaller guesses lean towards lighting a word a little late, not early.
const GUESS_LEAD = 0.25;
const GUESS_TAIL = 0.35;
// A pause in the audio this near (seconds) to where a break is expected is that break.
const ANCHOR_NEAR = 0.6;

function pauseAfter(word) {
  if (/[.!?…。！？]["”’»)\]]*$/.test(word)) return STOP_PAUSE;
  if (/[,;:—–]["”’»)\]]*$|\s-$/.test(word)) return COMMA_PAUSE;
  return 0;
}

// Spreads words over [from, to] by weight, with the pauses (in units) between.
function spread(words, from, to, withPauses) {
  const units = words.map((w, i) => ({ w: weight(w.text), gap: withPauses && i < words.length - 1 ? pauseAfter(w.text) : 0 }));
  const total = units.reduce((s, u) => s + u.w + u.gap, 0) || 1;
  const per = Math.max(0, to - from) / total;
  let t = from;
  return words.map((w, i) => {
    const start = t;
    const end = start + units[i].w * per;
    t = end + units[i].gap * per;
    return { text: w.text, start, end };
  });
}

/**
 * Estimated word timings for a sentence's audio:
 *   estimateTimings("Hello, my friend.", { duration: 2.1 })
 *   estimateTimings(text, speechSpan(wavBytes))   // fitted to the real clip
 * clip: { duration, start?, end?, pauses?: [{ start, end }] } in seconds.
 *  - start/end: where the speech begins and ends inside the clip (else a guess
 *    when only the duration is known);
 *  - pauses: silences inside the speech. Each punctuation break in the text
 *    takes the pause nearest to where it is expected (in order), and the words
 *    between are fitted between those pauses.
 * Returns { words: [{ text, start, end }], source: "estimate" }: in order,
 * never overlapping, inside [0, duration].
 */
export function estimateTimings(text, clip = {}) {
  const words = wordList(text);
  const duration = Number(clip.duration);
  if (!words.length || !(duration > 0)) return { words: [], source: "estimate" };
  const known = Number.isFinite(clip.start) && Number.isFinite(clip.end) && clip.end > clip.start;
  let from = known ? clip.start : Math.min(GUESS_LEAD, duration * 0.15);
  let to = known ? clip.end : duration - Math.min(GUESS_TAIL, duration * 0.2);
  from = Math.max(0, Math.min(from, duration));
  to = Math.max(from, Math.min(to, duration));

  // The punctuation breaks in the text (after word i, i < last).
  const breaks = [];
  words.forEach((w, i) => { if (i < words.length - 1 && pauseAfter(w.text)) breaks.push(i); });
  const pauses = (known && Array.isArray(clip.pauses) ? clip.pauses : [])
    .filter((p) => p && p.start > from && p.end < to && p.end > p.start);

  // Each break, in order, takes the pause in the audio nearest to where the
  // estimate expects it (from the last anchor on), if one is near enough; the
  // words between two anchors are spread between them. A break with no pause
  // near it keeps its estimated pause; a pause with no break (a breath) is passed over.
  const out = [];
  let first = 0;
  let t = from;
  let p = 0;
  for (const b of breaks) {
    if (p >= pauses.length) break;
    const rest = words.slice(first);
    const guess = spread(rest, t, to, true)[b - first].end;
    let best = -1;
    for (let k = p; k < pauses.length; k += 1) {
      if (pauses[k].start <= t) continue;
      if (best < 0 || Math.abs(pauses[k].start - guess) < Math.abs(pauses[best].start - guess)) best = k;
    }
    if (best < 0 || Math.abs(pauses[best].start - guess) > Math.max(ANCHOR_NEAR, (to - t) * 0.2)) continue;
    out.push(...spread(words.slice(first, b + 1), t, pauses[best].start, true));
    first = b + 1;
    t = pauses[best].end;
    p = best + 1;
  }
  out.push(...spread(words.slice(first), t, to, true));
  return { words: out, source: "estimate" };
}

/**
 * The word being said at `time` (seconds into the clip): the last word that
 * has started, or -1 before the first. Between two words (a pause) the one
 * just said stays lit, so the highlight never flickers off and on.
 */
export function wordAt(timings, time) {
  const words = timings?.words || [];
  let found = -1;
  for (let i = 0; i < words.length; i += 1) {
    if (words[i].start <= time) found = i;
    else break;
  }
  return found;
}

/* ── The clip itself (the server voice's WAV) ───────────────────────────── */

/**
 * Where the speech is in a WAV clip (16-bit PCM or 32-bit float, as the server
 * voice sends): { duration, start, end, pauses: [{ start, end }] } in seconds,
 * or null for anything else (another format: only its duration will be known).
 * Quiet is anything under 5% of the clip's loudest 10 ms; a pause is at least
 * 0.12 s of it between sounds.
 */
export function speechSpan(buffer) {
  try {
    const bytes = buffer instanceof ArrayBuffer ? buffer : buffer?.buffer;
    if (!bytes) return null;
    const view = new DataView(bytes, buffer.byteOffset || 0, buffer.byteLength);
    const tag = (o) => String.fromCharCode(view.getUint8(o), view.getUint8(o + 1), view.getUint8(o + 2), view.getUint8(o + 3));
    if (view.byteLength < 44 || tag(0) !== "RIFF" || tag(8) !== "WAVE") return null;
    let off = 12;
    let fmt = null;
    let data = null;
    while (off + 8 <= view.byteLength) {
      const id = tag(off);
      const size = view.getUint32(off + 4, true);
      if (id === "fmt ") fmt = { format: view.getUint16(off + 8, true), channels: view.getUint16(off + 10, true), rate: view.getUint32(off + 12, true), bits: view.getUint16(off + 22, true) };
      if (id === "data") { data = { at: off + 8, size: Math.min(size, view.byteLength - off - 8) }; break; }
      off += 8 + size + (size % 2);
    }
    if (!fmt || !data || !fmt.rate || !fmt.channels) return null;
    const pcm16 = fmt.format === 1 && fmt.bits === 16;
    const float32 = fmt.format === 3 && fmt.bits === 32;
    if (!pcm16 && !float32) return null;
    const step = (fmt.bits / 8) * fmt.channels;
    const n = Math.floor(data.size / step);
    const duration = n / fmt.rate;
    const sample = pcm16 ? (i) => view.getInt16(data.at + i * step, true) / 32768 : (i) => view.getFloat32(data.at + i * step, true);
    const win = Math.max(1, Math.round(fmt.rate * 0.01));
    const levels = [];
    for (let s = 0; s < n; s += win) {
      let sum = 0;
      const e = Math.min(n, s + win);
      for (let i = s; i < e; i += 1) sum += sample(i) ** 2;
      levels.push(Math.sqrt(sum / (e - s)));
    }
    const peak = Math.max(...levels, 0);
    if (!(peak > 0)) return { duration, start: 0, end: duration, pauses: [] };
    const quiet = Math.max(0.004, peak * 0.05);
    const loud = levels.map((l) => l >= quiet);
    const first = loud.indexOf(true);
    const last = loud.lastIndexOf(true);
    const sec = (k) => Math.min(duration, (k * win) / fmt.rate);
    const pauses = [];
    let runStart = -1;
    for (let k = first; k <= last; k += 1) {
      if (!loud[k]) { if (runStart < 0) runStart = k; continue; }
      if (runStart >= 0 && sec(k) - sec(runStart) >= 0.12) pauses.push({ start: sec(runStart), end: sec(k) });
      runStart = -1;
    }
    return { duration, start: sec(first), end: sec(last + 1), pauses };
  } catch {
    return null;
  }
}

/* ── Syllables ──────────────────────────────────────────────────────────── */

// Letter pairs said as one sound (kept together), and the consonants that can
// begin a syllable together ("ta-ble", "chil-dren", "mon-ster").
const VOWEL_TEAMS = new Set(["ai", "ay", "au", "aw", "ea", "ee", "ei", "ey", "eu", "ew", "ie", "oa", "oe", "oi", "oo", "ou", "ow", "oy", "ue", "ui", "uy", "ae"]);
const ONSETS = new Set([
  "bl", "br", "cl", "cr", "dr", "fl", "fr", "gl", "gr", "pl", "pr", "tr", "wr", "kn", "qu",
  "ch", "sh", "th", "ph", "wh",
  "sc", "sk", "sl", "sm", "sn", "sp", "st", "sw", "tw",
  "scr", "spl", "spr", "str", "squ", "thr", "shr", "chr", "sch",
  // the "sh" sound before -ion, -ious, -ial ("na-tion", "de-li-cious")
  "ti", "ci", "si", "xi", "sti", "cti", "nti", "rti",
]);
const S_BLENDS = new Set(["sc", "sk", "sl", "sm", "sn", "sp", "st", "sw"]);
// Common words the rules below get wrong.
const EXCEPTIONS = {
  people: ["peo", "ple"], quiet: ["qui", "et"], every: ["ev", "ery"], gorgeous: ["gor", "geous"],
  science: ["sci", "ence"], poem: ["po", "em"], create: ["cre", "ate"], area: ["ar", "e", "a"],
  idea: ["i", "de", "a"], ocean: ["o", "cean"], special: ["spe", "cial"], business: ["busi", "ness"],
  favourite: ["fa", "vou", "rite"], favorite: ["fa", "vo", "rite"], island: ["is", "land"],
  hundred: ["hun", "dred"], butterfly: ["but", "ter", "fly"],
};
// Words made of two words split there first ("some-times", "any-thing").
const COMPOUND_START = /^(some|every|any|no|with|in|out|up|over|under|after|class|home|play|sun|rain|snow|foot|base|basket|black|white|bed|tooth|birth|grand)(?=[a-z]{3,}$)/;
const COMPOUND_END = /(one|thing|body|where|times|time|day|room|ball|side|ground|self|book|work|way|out|house|bow|flake|man|fish|shine|light|bird|brush|board|stairs|ward|father|mother|parent)$/;

const isV = (c) => "aeiouy".includes(c);

// Which letters are sounded vowels: y at the start is a consonant, u after q
// is part of "qu", a silent e ("make", "jumped", "makes") is not a vowel, and
// the i of "-tion", "-cious", "-cial" belongs to the consonant before it.
function vowelMap(w) {
  const v = [...w].map((c, i) => isV(c) && !(c === "y" && i === 0) && !(c === "u" && w[i - 1] === "q"));
  const n = w.length;
  for (let i = 1; i < n - 1; i += 1) {
    if (w[i] === "i" && "tcsx".includes(w[i - 1]) && /^(on|ous|an|al|en)/.test(w.slice(i + 1)) && i > 1) v[i] = false;
  }
  const others = (upTo) => v.slice(0, upTo).some(Boolean);
  if (w.endsWith("e") && n > 2 && !isV(w[n - 2]) && !/[^aeiou]le$/.test(w) && others(n - 1)) v[n - 1] = false;
  if (/[^tde]ed$/.test(w) && others(n - 2)) v[n - 2] = false;
  if (/es$/.test(w) && !/(s|x|z|ch|sh|c|g)es$/.test(w) && !isV(w[n - 3]) && others(n - 2)) v[n - 2] = false;
  return v;
}

// The vowel sounds as [start, end) letter ranges; a run of vowels that is not
// a team is two sounds ("li-on", "pi-a-no").
function nuclei(w, v) {
  const out = [];
  let i = 0;
  while (i < w.length) {
    if (!v[i]) { i += 1; continue; }
    let s = i;
    while (i + 1 < w.length && v[i + 1]) {
      if (!VOWEL_TEAMS.has(w[i] + w[i + 1])) { out.push([s, i + 1]); s = i + 1; }
      i += 1;
    }
    out.push([s, i + 1]);
    i += 1;
  }
  return out;
}

// Where to cut the consonants between two vowel sounds: an index into `c`.
function cutIn(c, before) {
  if (c.length === 0) return 0;
  if (c.length === 1) {
    // "tax-i", "flow-er"; otherwise the consonant starts the next syllable ("ti-ger").
    return c === "x" || (c === "w" && before) ? 1 : 0;
  }
  if (/^(ck|ng)/.test(c)) return 2; // "chick-en", "sing-er"
  for (let len = Math.min(3, c.length); len >= 2; len -= 1) {
    const tail = c.slice(-len);
    if (!ONSETS.has(tail)) continue;
    if (len === c.length && (S_BLENDS.has(tail) || tail[0] === "s")) continue; // "mis-ter", "os-trich"
    return c.length - len;
  }
  return c.length - 1; // "rab-bit", "pen-cil", "pump-kin"
}

function splitCore(w) {
  const v = vowelMap(w);
  const nu = nuclei(w, v);
  if (nu.length < 2) return [w];
  const cuts = [];
  for (let k = 0; k < nu.length - 1; k += 1) {
    const from = nu[k][1];
    const to = nu[k + 1][0];
    cuts.push(from + cutIn(w.slice(from, to), from > 0 && "aeo".includes(w[from - 1])));
  }
  const parts = [];
  let s = 0;
  for (const c of cuts) { if (c > s) { parts.push(w.slice(s, c)); s = c; } }
  parts.push(w.slice(s));
  return parts.filter(Boolean);
}

const hasVowel = (s) => /[aeiouy]/.test(s);

// Endings split off before the rest ("jump-ing", "run-ning", "hope-ful", "ta-ble").
function splitLower(w) {
  if (EXCEPTIONS[w]) return EXCEPTIONS[w];
  const cp = w.match(COMPOUND_START);
  if (cp && COMPOUND_END.test(w.slice(cp[0].length)) && hasVowel(w.slice(cp[0].length))) {
    return [...splitLower(cp[0]), ...splitLower(w.slice(cp[0].length))];
  }
  const m = w.match(/^(.+?)(ing|ed|ly|ful|less|ness|ment)$/);
  // "-ly" after b, c, f, g, p is a blend, not an ending ("sim-ply", "ug-ly" stays whole-ish).
  const blendLy = m && m[2] === "ly" && /[bcfgp]$/.test(m[1]) && !/([bcfgp])\1$/.test(m[1]);
  if (m && !blendLy && hasVowel(m[1].replace(/^y/, "")) && m[1].length >= 2) {
    let [, stem, end] = m;
    const sounded = end !== "ed" || /[td]$/.test(stem);
    if (sounded) {
      // A doubled last letter goes with the ending ("run-ning", "ap-ply"); ll, ss… stay ("sell-ing").
      if (/([b-df-hj-km-rtv-z])\1$/.test(stem)) { end = stem.slice(-1) + end; stem = stem.slice(0, -1); }
      return [...splitLower(stem), end];
    }
  }
  const es = w.match(/^(.+(?:ch|sh|ss|x|z))(es)$/);
  if (es && hasVowel(es[1])) return [...splitLower(es[1]), es[2]];
  // A consonant and "le" at the end is its own syllable: "ta-ble", "lit-tle", "tick-le".
  const le = w.match(/^(.*?)(ck)?([b-df-hj-np-tv-z]?)(les?)$/);
  if (le && le[3] && hasVowel(le[1] + (le[2] || "")) && w.length > 4) {
    const rest = le[1] + (le[2] || "");
    return [...splitCore(rest), le[3] + le[4]];
  }
  if (le && le[2] && !le[3] && hasVowel(le[1])) return [...splitCore(le[1] + le[2]), le[4]];
  return splitCore(w);
}

/**
 * A word in syllables, for the "Syllable dots" comfort setting:
 *   syllables("butterfly", "en") -> ["but", "ter", "fly"]
 * English only, by rules (right for most words a child meets, not a
 * dictionary): other languages, short words and words with digits or
 * apostrophes come back whole. The parts always join back to the word.
 */
export function syllables(word, lang = "en") {
  const w = String(word ?? "");
  if (String(lang).slice(0, 2).toLowerCase() !== "en") return [w];
  if (w.length < 4 || !/^[A-Za-z]+$/.test(w)) return [w];
  const parts = splitLower(w.toLowerCase());
  // Back to the word's own letters (capitals kept).
  const out = [];
  let at = 0;
  for (const p of parts) { out.push(w.slice(at, at + p.length)); at += p.length; }
  if (at !== w.length || out.some((p) => !p)) return [w];
  // A part with no vowel sound is never a syllable: join it to the one before.
  return out.reduce((acc, p) => {
    if (acc.length && !/[aeiouy]/i.test(p)) acc[acc.length - 1] += p;
    else if (acc.length && !/[aeiouy]/i.test(acc[acc.length - 1])) acc[acc.length - 1] += p;
    else acc.push(p);
    return acc;
  }, []);
}

/**
 * A token ("Butterfly," or "well-known") as pieces to show, with a dot between
 * syllables: [{ text, dot }] where dot: true marks a syllable break before it.
 * Punctuation and hyphens stay as they are.
 */
export function syllablePieces(token, lang = "en") {
  const out = [];
  for (const m of String(token ?? "").matchAll(/[A-Za-z]+|[^A-Za-z]+/g)) {
    if (!/^[A-Za-z]/.test(m[0])) { out.push({ text: m[0], dot: false }); continue; }
    syllables(m[0], lang).forEach((p, i) => out.push({ text: p, dot: i > 0 }));
  }
  return out;
}
