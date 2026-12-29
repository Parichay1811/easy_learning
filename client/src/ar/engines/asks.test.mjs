// node --test client/src/ar/engines/asks.test.mjs
//
// The questions the touch games ask, checked the way tapEngine asks for them:
// at every level the journey allows, including the easiest settings, which are
// where the tester found answers being given away.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  askByAttribute, askByReading, askByListening, askMissing, askVanishing, askPhonics,
  askBeginningSound, askWhatsMissing, askScenario, askWordPicture, makeDeck,
} from './asks.js'
import { getSet, getSets, atLeastAsHard, DISTRACTOR_KINDS } from '../content/index.js'
import { SCENARIOS } from '../content/packs/index.js'
import { makeRng } from '../core/geometry.js'

/** Level settings from easiest to hardest, as resolveDifficulty hands them out. */
const LEVELS = [
  { choices: 2, distractors: 'none', memorySpan: 1 },
  { choices: 2, distractors: 'unrelated', memorySpan: 2 },
  { choices: 3, distractors: 'related', memorySpan: 3 },
  { choices: 4, distractors: 'similar', memorySpan: 4 },
  { choices: 6, distractors: 'confusable', memorySpan: 5 },
]

/** Calls a makeTrial the way tapEngine.buildTrial does, with a game's floors. */
function ask(makeTrial, level, { index = 0, rng, minChoices = 0, minDistractors } = {}) {
  return makeTrial({
    index,
    level,
    prompt: {},
    rng,
    choices: Math.max(level.choices, minChoices),
    distractorKind: atLeastAsHard(level.distractors, minDistractors),
  })
}

function basicChecks(trial, label) {
  assert.ok(trial, `${label}: no trial`)
  const ids = trial.options.map((o) => o.id)
  assert.ok(ids.includes(trial.targetId), `${label}: the answer is not on screen`)
  assert.equal(new Set(ids).size, ids.length, `${label}: an option appears twice`)
}

// ── the root cause: the easiest level had nothing to choose between ──────────
test('no touch question ever shows the answer by itself, even at the easiest setting', () => {
  const rng = makeRng(1)
  const games = {
    'Find & Touch': askByAttribute({ sets: ['colors'], attribute: 'color', noun: 'one' }),
    'Find the Shape': askByAttribute({ sets: ['shapes'], attribute: 'shape', noun: 'shape' }),
    'Read & Find': askByReading({ sets: ['shapes', 'colors'] }),
    'Listen & Find': askByListening({ sets: ['animals', 'food'] }),
    'Repair the Sequence': askMissing({ kind: 'digits' }),
    'Repair the Alphabet': askMissing({ kind: 'lettersUpper' }),
    'Vanishing Target': askVanishing({ sets: ['lettersUpper'] }),
    'Phonics Reach': askPhonics(),
    'Beginning Sound': askBeginningSound({ sets: ['words'] }),
    'Word & Picture': askWordPicture({ direction: 'wordToPicture' }),
  }
  for (const [name, makeTrial] of Object.entries(games)) {
    for (const level of LEVELS) {
      for (let k = 0; k < 40; k++) {
        const trial = ask(makeTrial, level, { rng })
        basicChecks(trial, name)
        assert.ok(trial.options.length >= 2, `${name} at ${level.distractors}: ${trial.options.length} option(s)`)
      }
    }
  }
})

test('the game floors: Read & Find and Listen & Find always offer four; the others at least three', () => {
  const rng = makeRng(2)
  const floors = [
    ['Read & Find', askByReading({ sets: ['shapes', 'colors'] }), { minChoices: 4 }, 4],
    ['Listen & Find', askByListening({ sets: ['animals', 'food'] }), { minChoices: 4 }, 4],
    ['Vanishing Target', askVanishing({ sets: ['lettersUpper'] }), { minChoices: 3, minDistractors: 'related' }, 3],
    ['Phonics Reach', askPhonics(), { minChoices: 3 }, 3],
    ['Beginning Sound', askBeginningSound({ sets: ['words'] }), { minChoices: 3 }, 3],
    ['Word & Picture', askWordPicture({ direction: 'wordToPicture' }), { minChoices: 3 }, 3],
    ['Repair the Sequence', askMissing({ kind: 'digits' }), {}, 3],
    ["What's Missing?", askWhatsMissing({ sets: ['school'] }), {}, 3],
  ]
  for (const [name, makeTrial, opts, min] of floors) {
    for (const level of LEVELS) {
      for (let k = 0; k < 30; k++) {
        const trial = ask(makeTrial, level, { rng, ...opts })
        basicChecks(trial, name)
        assert.ok(trial.options.length >= min, `${name}: ${trial.options.length} < ${min}`)
      }
    }
  }
})

test('atLeastAsHard raises an easy setting to the floor and leaves a harder one alone', () => {
  assert.equal(atLeastAsHard('none', 'related'), 'related')
  assert.equal(atLeastAsHard('similar', 'related'), 'similar')
  assert.equal(atLeastAsHard('none', undefined), 'none')
  assert.deepEqual(DISTRACTOR_KINDS, ['none', 'unrelated', 'related', 'similar', 'confusable'])
})

// ── Phonics Reach: "the letter on screen is always the right answer" ─────────
test('Phonics: wrong letters are on screen, and none of them makes the same sound', () => {
  const rng = makeRng(3)
  const makeTrial = askPhonics()
  const letters = new Map(getSet('lettersUpper').map((l) => [l.id, l]))
  let sawC = false
  for (let k = 0; k < 600; k++) {
    const trial = ask(makeTrial, LEVELS[k % LEVELS.length], { rng, minChoices: 3 })
    basicChecks(trial, 'Phonics')
    const target = letters.get(trial.targetId)
    for (const o of trial.options) {
      if (o.id === trial.targetId) continue
      assert.notEqual(o.attrs.sound, target.attrs.sound, `${o.text} also says /${target.attrs.sound}/`)
    }
    if (target.id === 'upper-c') {
      sawC = true
      assert.ok(!trial.options.some((o) => o.id === 'upper-k'), 'K offered beside C for /k/')
    }
    assert.ok(trial.phoneme, 'there is a sound to play')
    assert.ok(trial.speakText && !/🔊/.test(trial.speakText))
  }
  assert.ok(sawC, 'C came up at least once')
})

// ── Repair the Sequence / Alphabet ──────────────────────────────────────────
test('Repair: the missing item is offered among plausible neighbours, never among the run', () => {
  const rng = makeRng(4)
  for (const kind of ['digits', 'lettersUpper']) {
    const makeTrial = askMissing({ kind })
    const ordered = kind === 'digits' ? getSet(kind).slice(1) : getSet(kind)
    const pos = new Map(ordered.map((o, i) => [o.id, i]))
    for (let k = 0; k < 300; k++) {
      const trial = ask(makeTrial, LEVELS[k % LEVELS.length], { rng })
      basicChecks(trial, kind)
      const shownInRun = trial.promptText.split(/\s+/).filter((x) => x !== '?')
      // Close to the gap: among the nearest items that are not already showing.
      const hole = pos.get(trial.targetId)
      const nearest = ordered
        .filter((o) => o.id !== trial.targetId && !shownInRun.includes(o.text))
        .map((o) => Math.abs(pos.get(o.id) - hole))
        .sort((a, b) => a - b)
      const limit = nearest[Math.min(nearest.length - 1, trial.options.length - 1)]
      for (const o of trial.options) {
        if (o.id === trial.targetId) continue
        assert.ok(!shownInRun.includes(o.text), `${o.text} is already in "${trial.promptText}"`)
        const gap = Math.abs(pos.get(o.id) - hole)
        assert.ok(gap <= limit, `${o.text} is ${gap} places from the gap in "${trial.promptText}"`)
      }
    }
  }
})

// ── Vanishing Target ────────────────────────────────────────────────────────
test('Vanishing Target: real choices, and only one of them was on screen before', () => {
  const rng = makeRng(5)
  const makeTrial = askVanishing({ sets: ['lettersUpper'] })
  for (let k = 0; k < 300; k++) {
    const trial = ask(makeTrial, LEVELS[k % LEVELS.length], { rng, minChoices: 3, minDistractors: 'related' })
    basicChecks(trial, 'Vanishing')
    assert.equal(trial.recall, true)
    assert.ok(trial.options.length >= 3)
    const seen = new Set(trial.reveal.items.map((i) => i.id))
    const seenOnScreen = trial.options.filter((o) => seen.has(o.id))
    assert.deepEqual(seenOnScreen.map((o) => o.id), [trial.targetId])
  }
})

// ── What's Missing? ─────────────────────────────────────────────────────────
test("What's Missing: it has to be remembered, and every wrong choice is still in the bag", () => {
  const rng = makeRng(6)
  const makeTrial = askWhatsMissing({ sets: ['school'] })
  for (let k = 0; k < 300; k++) {
    const trial = ask(makeTrial, LEVELS[k % LEVELS.length], { rng })
    basicChecks(trial, "What's Missing")
    assert.equal(trial.recall, true, 'or the prompt stages would point at the answer')
    const { scene } = trial
    assert.equal(scene.kind, 'bag')
    assert.equal(scene.items[scene.hole].id, trial.targetId, 'the gap is where the missing thing was')
    const stillIn = new Set(scene.items.filter((_, i) => i !== scene.hole).map((i) => i.id))
    for (const o of trial.options) if (o.id !== trial.targetId) assert.ok(stillIn.has(o.id), `${o.label} was never in the bag, so it could be the answer too`)
    assert.ok(!stillIn.has(trial.targetId))
    assert.ok(trial.options.length >= 3 && trial.options.length <= 4)
    assert.match(trial.promptText, /bag/i)
  }
})

// ── Word & Picture: "telling the spelling, pronouncing it wrong" ─────────────
test('Word & Picture says the word itself, in lower case, never the capitals', () => {
  const rng = makeRng(7)
  const makeTrial = askWordPicture({ direction: 'wordToPicture' })
  for (let k = 0; k < 100; k++) {
    const trial = ask(makeTrial, LEVELS[k % LEVELS.length], { rng, minChoices: 3 })
    const word = getSet('words').find((w) => w.id === trial.targetId)
    assert.equal(trial.promptText, word.text.toUpperCase())
    assert.ok(trial.speakText.startsWith(`${word.label.toLowerCase()}.`), trial.speakText)
    assert.ok(!trial.speakText.includes(word.text.toUpperCase()), trial.speakText)
  }
})

test('Read & Find never reads the word aloud', () => {
  const rng = makeRng(8)
  const makeTrial = askByReading({ sets: ['shapes', 'colors'] })
  for (let k = 0; k < 200; k++) {
    const trial = ask(makeTrial, LEVELS[k % LEVELS.length], { rng, minChoices: 4 })
    assert.ok(trial.speakText, 'there is a spoken instruction')
    assert.ok(!trial.speakText.toLowerCase().includes(trial.promptText.toLowerCase()), trial.speakText)
  }
})

// ── What Should I Do? / Ask For Help / Stop, Think, Do ───────────────────────
test('a scenario never comes round again in a round until every one has been asked', () => {
  const rng = makeRng(9)
  for (const kind of ['social', 'help', 'safety', 'emotion']) {
    const pool = Object.values(SCENARIOS).filter((s) => s.kind === kind)
    const makeTrial = askScenario({ kinds: [kind] })
    for (let round = 0; round < 5; round++) {
      const asked = []
      for (let index = 0; index < pool.length; index++) {
        const trial = ask(makeTrial, LEVELS[0], { rng, index })
        asked.push(trial.promptText)
      }
      assert.equal(new Set(asked).size, pool.length, `${kind}: ${asked.join(' | ')}`)
    }
  }
})

test('the three judgement games have enough situations for a whole round each', () => {
  const ROUND = { social: 10, help: 8, safety: 8 }
  for (const [kind, trials] of Object.entries(ROUND)) {
    const n = Object.values(SCENARIOS).filter((s) => s.kind === kind).length
    assert.ok(n >= trials, `${kind}: ${n} situations for a ${trials}-turn round`)
  }
})

test('every scenario follows the content rules', () => {
  const optionIds = new Set()
  for (const sc of Object.values(SCENARIOS)) {
    assert.equal(sc.options.filter((o) => o.correct).length, 1, `${sc.id}: one right answer`)
    assert.ok(sc.options.length >= 3 && sc.options.length <= 4, `${sc.id}: 3-4 options`)
    assert.equal(new Set(sc.options.map((o) => o.emoji)).size, sc.options.length, `${sc.id}: a picture repeats`)
    for (const o of sc.options) {
      assert.ok(o.why && o.label && o.emoji, `${sc.id}/${o.id}`)
      assert.ok(!/['’]/.test(o.label), `${o.id}: an apostrophe in "${o.label}"`)
      assert.ok(!optionIds.has(o.id), `option id ${o.id} is used twice`)
      optionIds.add(o.id)
    }
    assert.ok(!/['’]/.test(sc.prompt), `${sc.id}: an apostrophe in the prompt`)
  }
})

test('makeDeck: no repeats inside a pass, and never the same card twice running', () => {
  const rng = makeRng(10)
  const pool = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
  const deck = makeDeck()
  const drawn = []
  for (let i = 0; i < 300; i++) drawn.push(deck.draw(pool, rng).id)
  for (let i = 0; i < drawn.length; i += 3) assert.equal(new Set(drawn.slice(i, i + 3)).size, 3)
  for (let i = 1; i < drawn.length; i++) assert.notEqual(drawn[i], drawn[i - 1])
})

// ── the find games still ask about one thing only ────────────────────────────
test('Find & Touch still has exactly one option of the colour asked for', () => {
  const rng = makeRng(11)
  const makeTrial = askByAttribute({ sets: ['colors'], attribute: 'color', noun: 'one' })
  const pool = getSets(['colors'])
  for (let k = 0; k < 200; k++) {
    const trial = ask(makeTrial, LEVELS[k % LEVELS.length], { rng })
    const want = pool.find((p) => p.id === trial.targetId).attrs.color
    assert.equal(trial.options.filter((o) => o.attrs.color === want).length, 1)
  }
})
