/**
 * The content library.
 *
 * Games in this platform are engines + content. "Touch the correct target" runs
 * shapes, colours, letters, numbers, groceries, hygiene items, road signs,
 * coins and emotions without a line of new game code — which is the only way a
 * catalogue this size stays maintainable, and it is what lets a therapist build
 * a new activity from the same primitives.
 *
 * ── Item shape ───────────────────────────────────────────────────────────────
 *   {
 *     id: 'apple',
 *     label: 'Apple',              // English; `labelKey` overrides via i18n
 *     emoji: '🍎',                 // OR text / shape / quantity
 *     set: 'food',
 *     cats: ['fruit', 'food', 'grocery'],
 *     attrs: { color: 'red', size: 'small', initial: 'a', store: 'fridge' },
 *     confusable: ['tomato'],      // things a child may genuinely mix this up with
 *     speak: 'apple',              // what TTS should say, if not `label`
 *   }
 *
 * Distractor *similarity* is the difficulty dimension that matters most for
 * visual discrimination, so it is computed from `cats`, `attrs` and an explicit
 * `confusable` list rather than guessed.
 */
// Explicit file extensions here and in ./packs/index.js so the content library
// can be imported by plain `node --test` (see content.test.mjs) as well as Vite.
import { shuffle, pick } from '../core/geometry.js'
import { SETS } from './packs/index.js'

const index = new Map()
for (const [setName, items] of Object.entries(SETS)) {
  for (const item of items) {
    if (index.has(item.id)) {
      console.warn(`[ar/content] duplicate item id "${item.id}" (sets ${index.get(item.id).set} / ${setName})`)
      continue
    }
    index.set(item.id, { ...item, set: item.set || setName })
  }
}

export const ALL_SETS = Object.keys(SETS)

/** @returns {Array<object>} a copy, so callers can safely sort/filter. */
export function getSet(name) {
  const items = SETS[name]
  if (!items) {
    console.warn(`[ar/content] unknown set "${name}"`)
    return []
  }
  return items.map((i) => ({ ...i, set: i.set || name }))
}

/** Union of several sets, de-duplicated. */
export function getSets(names = []) {
  const seen = new Set()
  const out = []
  for (const n of names) {
    for (const item of getSet(n)) {
      if (seen.has(item.id)) continue
      seen.add(item.id)
      out.push(item)
    }
  }
  return out
}

export function getItem(id) {
  return index.get(id) || null
}

export function getItems(ids = []) {
  return ids.map(getItem).filter(Boolean)
}

/** Items in a set (or the whole library) matching every attr in `where`. */
export function query(setNames, where = {}) {
  const pool = setNames ? (Array.isArray(setNames) ? getSets(setNames) : getSet(setNames)) : [...index.values()]
  const entries = Object.entries(where)
  if (!entries.length) return pool
  return pool.filter((item) =>
    entries.every(([k, v]) => {
      const actual = k === 'cat' ? item.cats : (item.attrs?.[k] ?? item[k])
      if (Array.isArray(v)) {
        return Array.isArray(actual) ? actual.some((a) => v.includes(a)) : v.includes(actual)
      }
      return Array.isArray(actual) ? actual.includes(v) : actual === v
    })
  )
}

/** How mixable-up two items are, 0 (nothing in common) → 1 (explicitly confusable). */
export function similarity(a, b) {
  if (!a || !b || a.id === b.id) return 1
  if (a.confusable?.includes(b.id) || b.confusable?.includes(a.id)) return 1

  const catsA = new Set(a.cats || [])
  const catsB = new Set(b.cats || [])
  const shared = [...catsA].filter((c) => catsB.has(c)).length
  const union = new Set([...catsA, ...catsB]).size || 1
  let score = (shared / union) * 0.6

  const attrsA = a.attrs || {}
  const attrsB = b.attrs || {}
  const keys = new Set([...Object.keys(attrsA), ...Object.keys(attrsB)])
  let attrHits = 0
  let attrTotal = 0
  for (const k of keys) {
    if (attrsA[k] === undefined || attrsB[k] === undefined) continue
    attrTotal++
    if (attrsA[k] === attrsB[k]) attrHits++
  }
  if (attrTotal) score += (attrHits / attrTotal) * 0.4
  if (a.set === b.set) score = Math.min(1, score + 0.12)
  return Math.min(1, score)
}

/**
 * Chooses wrong answers at a controlled level of confusability.
 *
 * `'none'` is the easiest setting, and it still means wrong answers: the ones
 * least like the answer. It used to mean *no* wrong answers at all, so at level
 * 1 (and at prompt stages A and B, which shift the setting down) every touch
 * game put the answer on screen by itself. A child could not choose wrongly,
 * and a tester saw Phonics, Repair the Sequence and Vanishing Target "always
 * right". How many options appear is the `choices` dimension's job, not this.
 *
 * @param {object} cfg
 * @param {object} cfg.target the correct item
 * @param {Array<object>} cfg.pool candidate items (already includes the target)
 * @param {number} cfg.count how many distractors
 * @param {'none'|'unrelated'|'related'|'similar'|'confusable'} cfg.kind
 * @param {Function} cfg.rng
 * @param {(item:object)=>boolean} [cfg.exclude] extra veto (e.g. same answer twice)
 */
export function pickDistractors({ target, pool, count, kind = 'related', rng = Math.random, exclude }) {
  if (count <= 0) return []
  const candidates = pool.filter(
    (i) => i.id !== target.id && !exclude?.(i)
  )
  if (!candidates.length) return []

  const scored = candidates.map((i) => ({ item: i, s: similarity(target, i) }))

  const bands = {
    // The easiest: nothing in common with the answer, so the choice is clear.
    none: (s) => s < 0.12,
    unrelated: (s) => s < 0.2,
    related: (s) => s >= 0.15 && s < 0.55,
    similar: (s) => s >= 0.45 && s < 0.9,
    confusable: (s) => s >= 0.7,
  }
  const band = bands[kind] || bands.related

  const inBand = scored.filter((x) => band(x.s))
  // Fall back outward from the requested band rather than returning too few
  // choices — a trial with one option teaches nothing.
  const easy = kind === 'none' || kind === 'unrelated'
  const ordered = easy
    ? [...inBand, ...scored.filter((x) => !band(x.s)).sort((a, b) => a.s - b.s)]
    : [...inBand, ...scored.filter((x) => !band(x.s)).sort((a, b) => b.s - a.s)]

  const chosen = []
  const used = new Set()
  for (const { item } of shuffleBandThenRest(inBand, ordered, rng)) {
    if (used.has(item.id)) continue
    used.add(item.id)
    chosen.push(item)
    if (chosen.length >= count) break
  }
  return chosen
}

function shuffleBandThenRest(inBand, ordered, rng) {
  const bandIds = new Set(inBand.map((x) => x.item.id))
  const band = shuffle(inBand, rng)
  const rest = ordered.filter((x) => !bandIds.has(x.item.id))
  return [...band, ...rest]
}

/** The distractor settings, easiest first (the `distractors` difficulty dimension). */
export const DISTRACTOR_KINDS = ['none', 'unrelated', 'related', 'similar', 'confusable']

/**
 * The harder of a distractor setting and a game's floor for it — so a memory
 * game can insist that its wrong answers are plausible ('related') even at the
 * levels and prompt stages that would otherwise make them obviously wrong.
 */
export function atLeastAsHard(kind, floor) {
  if (!floor) return kind
  const i = Math.max(DISTRACTOR_KINDS.indexOf(kind), DISTRACTOR_KINDS.indexOf(floor))
  return DISTRACTOR_KINDS[i] ?? kind
}

/**
 * A complete choice array for one trial: the answer plus distractors, shuffled.
 * @returns {{target: object, options: Array<object>, distractors: Array<object>}}
 */
export function buildChoiceSet({ pool, target, choices, distractorKind, rng = Math.random, exclude }) {
  const answer = target || pick(pool, rng)
  const distractors = pickDistractors({
    target: answer,
    pool,
    count: Math.max(0, choices - 1),
    kind: distractorKind,
    rng,
    exclude,
  })
  return {
    target: answer,
    distractors,
    options: shuffle([answer, ...distractors], rng),
  }
}

/**
 * The items in `pool` that are the same *kind* of thing as `target` — that is,
 * drawn from the same content set.
 *
 * Needed wherever one screen could otherwise mix sets whose pictures overlap.
 * The case that bit: a colour swatch is a plain circle named "Red", and the
 * circle *shape* is itself red — so with `shapes` and `colors` on screen
 * together, one red circle answers to both CIRCLE and RED. A turn is about one
 * kind of word, so its options come from one set.
 */
export function sameSetAs(pool, target) {
  if (!target?.set) return pool
  const same = pool.filter((i) => i.set === target.set)
  return same.length ? same : pool
}

/** Is this item a colour swatch (named for its fill, not for its outline)? */
export function isSwatch(item) {
  return (item?.cats || []).includes('colour')
}

/**
 * A colour swatch drawn as a drop of paint instead of a disc, for any screen
 * where the *word* is what the child is answering: a disc is a circle, and a
 * child shown one under the word RED is being told a circle is called red.
 */
export function asSwatch(item) {
  return isSwatch(item) ? { ...item, sprite: { kind: 'shape', value: 'drop' } } : item
}

/**
 * `buildChoiceSet`, with every option the same kind of thing as the answer.
 * Use it when a game draws on more than one set whose pictures overlap.
 * @returns {{target: object, options: Array<object>, distractors: Array<object>}}
 */
export function buildSameKindChoiceSet({ pool, target, choices, distractorKind, rng = Math.random, exclude }) {
  const answer = target || pick(pool, rng)
  return buildChoiceSet({
    pool: sameSetAs(pool, answer),
    target: answer,
    choices,
    distractorKind,
    rng,
    exclude,
  })
}

/** What TTS should say for an item. */
export function spokenName(item) {
  return item?.speak || item?.label || item?.text || ''
}
