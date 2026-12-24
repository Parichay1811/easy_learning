// node --test client/src/ar/core/bodyChecks.test.mjs
//
// There is no camera in a test, so these build made-up children: a stick body
// facing the camera, in body units (1 = shoulder width), dropped into a stage
// of a given shape exactly as the tracker would report it (mirrored, so the
// child's left is on the left of the screen, and each axis 0..1 of its own side).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  matchPosture, posture, postureHint, framing, actionDone, ActionMemory, bodyOf, bodyCentre,
  sidesNeedSwap, swapSides, landmarksFor, MATCH, StillnessMeter, mirrorPosture,
} from './bodyChecks.js'
import { POSE } from './landmarks.js'
import { SETS } from '../content/packs/index.js'
import { makeRng } from './geometry.js'

const rad = (d) => (d * Math.PI) / 180
// A limb direction: degrees from straight down, positive = away from the midline.
const dir = (side, deg) => ({ x: (side === 'left' ? -1 : 1) * Math.sin(rad(deg)), y: Math.cos(rad(deg)) })

function makeBody({
  left = [8, 5], right = [8, 5], upper = 0.62, fore = 0.62, sw = 0.2, cx = 0.5, cy = 0.4,
  aspect = 16 / 9, seated = false, hide = [], noise = 0, rng = Math.random,
} = {}) {
  const B = {
    [POSE.NOSE]: { x: 0, y: -0.62 },
    [POSE.LEFT_SHOULDER]: { x: -0.5, y: 0 },
    [POSE.RIGHT_SHOULDER]: { x: 0.5, y: 0 },
    [POSE.LEFT_HIP]: { x: -0.33, y: 1.45 },
    [POSE.RIGHT_HIP]: { x: 0.33, y: 1.45 },
    [POSE.LEFT_KNEE]: seated ? { x: -0.33, y: 1.55 } : { x: -0.33, y: 2.35 },
    [POSE.RIGHT_KNEE]: seated ? { x: 0.33, y: 1.55 } : { x: 0.33, y: 2.35 },
  }
  for (const [side, [ua, fa]] of [['left', left], ['right', right]]) {
    const S = B[side === 'left' ? POSE.LEFT_SHOULDER : POSE.RIGHT_SHOULDER]
    const u = dir(side, ua)
    const f = dir(side, fa)
    const E = { x: S.x + u.x * upper, y: S.y + u.y * upper }
    const W = { x: E.x + f.x * fore, y: E.y + f.y * fore }
    B[side === 'left' ? POSE.LEFT_ELBOW : POSE.RIGHT_ELBOW] = E
    B[side === 'left' ? POSE.LEFT_WRIST : POSE.RIGHT_WRIST] = W
    B[side === 'left' ? POSE.LEFT_INDEX : POSE.RIGHT_INDEX] = { x: W.x + f.x * 0.14, y: W.y + f.y * 0.14 }
  }
  const ax = aspect >= 1 ? aspect : 1
  const ay = aspect >= 1 ? 1 : 1 / aspect
  const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.05 }))
  const jitter = () => (noise ? (rng() + rng() + rng() - 1.5) * noise : 0)
  for (const [i, p] of Object.entries(B)) {
    lm[i] = {
      x: (cx * ax + (p.x + jitter()) * sw) / ax,
      y: (cy * ay + (p.y + jitter()) * sw) / ay,
      visibility: hide.includes(Number(i)) ? 0.1 : 0.95,
    }
  }
  return { lm, aspect, visible: 1 }
}

/** Each gesture as a child makes it: [upper arm, forearm] in degrees from straight down. */
const MADE = {
  'wave-hello': { right: [140, 175] },
  'thumbs-up': { right: [12, 160] },
  'point-finger': { right: [118, 120] },
  'clap-hands': { left: [12, -125], right: [12, -125] },
  'open-palm': { right: [95, 180] },
  'arms-up': { left: [172, 176], right: [172, 176] },
  'arms-out': { left: [92, 92], right: [92, 92] },
  'hands-on-head': { left: [140, -120], right: [140, -120] },
  'one-arm-up': { right: [172, 176] },
  'arms-crossed': { left: [-10, -95], right: [-10, -95] },
}
const GESTURES = SETS.gestures
const ASPECTS = [16 / 9, 4 / 3, 3 / 4]

// ── 1. measured the same whatever the shape of the camera picture ───────────
test('a posture measures the same on a 16:9 laptop, a 4:3 webcam and an upright phone', () => {
  const ref = posture(makeBody({ ...MADE['arms-out'], aspect: 1 }))
  for (const aspect of ASPECTS) {
    const p = posture(makeBody({ ...MADE['arms-out'], aspect }))
    for (const k of Object.keys(ref)) assert.ok(Math.abs(p[k] - ref[k]) < 1e-6, `${k} at ${aspect}: ${p[k]} vs ${ref[k]}`)
  }
  // A straight arm held out sideways is ~1.7 shoulder widths out, not ~1.0.
  assert.ok(ref.rightWristSpread > 1.6 && ref.leftWristSpread < -1.6, JSON.stringify(ref))
})

// ── 2. every gesture is recognised when made, at rest nothing is ─────────────
test('every gesture is recognised when a child makes it, on every camera shape', () => {
  for (const aspect of ASPECTS) {
    for (const g of GESTURES) {
      const m = matchPosture(makeBody({ ...MADE[g.id], aspect }), g.posture)
      assert.ok(m.matched, `${g.id} at ${aspect.toFixed(2)}: ${m.score.toFixed(2)} ${JSON.stringify(m.perJoint)}`)
    }
  }
})

test('standing with arms hanging matches no gesture', () => {
  for (const aspect of ASPECTS) {
    const rest = makeBody({ aspect })
    for (const g of GESTURES) assert.ok(!matchPosture(rest, g.posture).matched, `rest passed as ${g.id}`)
  }
})

test('the clearly different gestures are never taken for one another', () => {
  // Pairs a child could not mistake, which a looser matcher must still keep apart.
  const apart = [
    ['arms-up', 'arms-out'], ['arms-out', 'arms-up'], ['arms-up', 'clap-hands'], ['arms-out', 'hands-on-head'],
    ['clap-hands', 'arms-crossed'], ['arms-crossed', 'clap-hands'], ['point-finger', 'arms-up'],
    ['open-palm', 'arms-out'], ['one-arm-up', 'arms-up'], ['arms-up', 'one-arm-up'],
  ]
  for (const [made, asked] of apart) {
    const g = GESTURES.find((x) => x.id === asked)
    const m = matchPosture(makeBody(MADE[made]), g.posture)
    assert.ok(!m.matched, `${made} passed as ${asked} (${m.score.toFixed(2)})`)
  }
})

test('with real wobble and different children, gestures are still recognised and rest still is not', () => {
  const rng = makeRng(42)
  for (const g of GESTURES) {
    let hits = 0
    const N = 150
    for (let i = 0; i < N; i++) {
      const vary = (deg) => deg + (rng() - 0.5) * 24 // ±12° off the ideal
      const made = Object.fromEntries(Object.entries(MADE[g.id]).map(([k, [u, f]]) => [k, [vary(u), vary(f)]]))
      const body = makeBody({
        ...made,
        upper: 0.55 + rng() * 0.15,
        fore: 0.52 + rng() * 0.18,
        noise: 0.05,
        rng,
        aspect: ASPECTS[i % ASPECTS.length],
      })
      if (matchPosture(body, g.posture).matched) hits++
    }
    assert.ok(hits / N >= 0.8, `${g.id}: recognised ${hits}/${N}`)
  }
  for (let i = 0; i < 300; i++) {
    const rest = makeBody({ left: [rng() * 20, rng() * 20], right: [rng() * 20, rng() * 20], noise: 0.05, rng })
    for (const g of GESTURES) assert.ok(!matchPosture(rest, g.posture).matched, `wobbly rest passed as ${g.id}`)
  }
})

// ── 3. left and right ────────────────────────────────────────────────────────
test('"one arm up" wants the arm on the side the figure raises, the child\'s right', () => {
  const g = GESTURES.find((x) => x.id === 'one-arm-up')
  assert.ok(matchPosture(makeBody({ right: [172, 176] }), g.posture).matched, 'right arm up')
  assert.ok(!matchPosture(makeBody({ left: [172, 176] }), g.posture).matched, 'left arm up')
})

test('a child in a wheelchair, seen from the waist up, can make every gesture', () => {
  const below = [POSE.LEFT_HIP, POSE.RIGHT_HIP, POSE.LEFT_KNEE, POSE.RIGHT_KNEE]
  for (const g of GESTURES.filter((x) => MADE[x.id])) {
    // The arm that is not used rests on the lap or an armrest, not hanging straight down.
    const pose = makeBody({ left: [15, -70], ...MADE[g.id], seated: true, hide: below })
    assert.ok(matchPosture(pose, g.posture).matched, g.id)
    assert.ok(framing(pose, landmarksFor(g.posture)).ok, `${g.id}: nothing below the waist is asked for`)
    // The same, made with the left arm by a child who only plays with the left.
    if (!Object.keys(g.posture).some((k) => k.startsWith('left'))) {
      const other = makeBody({ left: MADE[g.id].right, right: [15, -70], seated: true, hide: below })
      assert.ok(matchPosture(other, mirrorPosture(g.posture)).matched, `${g.id}, left arm`)
    }
  }
  const oneUp = GESTURES.find((g) => g.id === 'one-arm-up').posture
  assert.ok(!matchPosture(makeBody(MADE['arms-up']), oneUp).matched, 'both arms up is not one arm up')
})

test('sides come from the body: a skeleton named the other way round is put right', () => {
  const body = makeBody(MADE['one-arm-up'])
  assert.equal(sidesNeedSwap(body.lm), false, 'named as the child sees it: no swap')
  const named = swapSides(body.lm)
  assert.equal(sidesNeedSwap(named), true, 'named the mirror way: swap')
  // Side-on (shoulders on top of each other): keep whatever was decided before.
  const sideOn = body.lm.map((p) => ({ ...p }))
  sideOn[POSE.LEFT_SHOULDER] = { ...sideOn[POSE.LEFT_SHOULDER], x: 0.5 }
  sideOn[POSE.RIGHT_SHOULDER] = { ...sideOn[POSE.RIGHT_SHOULDER], x: 0.505 }
  sideOn[POSE.LEFT_HIP] = { ...sideOn[POSE.LEFT_HIP], x: 0.5 }
  sideOn[POSE.RIGHT_HIP] = { ...sideOn[POSE.RIGHT_HIP], x: 0.505 }
  assert.equal(sidesNeedSwap(sideOn, true), true)
  assert.equal(sidesNeedSwap(sideOn, false), false)
})

// ── 4. what the camera cannot see ────────────────────────────────────────────
test('a wrist out of the picture is not scored from a guess; the game asks the child to step back', () => {
  const g = GESTURES.find((x) => x.id === 'arms-up')
  const body = makeBody({ ...MADE['arms-up'], hide: [POSE.LEFT_WRIST, POSE.RIGHT_WRIST] })
  const m = matchPosture(body, g.posture)
  assert.ok(m.unseen.includes('leftWristRise') && m.unseen.includes('rightElbow'))
  assert.equal(m.matched, false)
  assert.deepEqual(framing(body, landmarksFor(g.posture)), { ok: false, tip: 'arms' })
})

test('framing names what is missing', () => {
  assert.deepEqual(framing(null), { ok: false, tip: 'body' })
  assert.equal(framing(makeBody({ hide: [POSE.LEFT_SHOULDER] })).tip, 'shoulders')
  assert.equal(framing(makeBody({ hide: [POSE.RIGHT_ELBOW] }), 'arms').tip, 'arms')
  assert.equal(framing(makeBody({ hide: [POSE.LEFT_HIP, POSE.RIGHT_HIP] }), 'torso').tip, 'hips')
  assert.equal(framing(makeBody({ sw: 0.03 })).tip, 'tooFar')
  assert.deepEqual(framing(makeBody(), 'arms'), { ok: true, tip: null })
  // Close to the camera: shoulders at the edges, arms off the bottom.
  const close = makeBody({ sw: 0.5, cy: 0.55 })
  assert.equal(framing(close, 'arms').tip, 'arms')
  // A one-arm gesture does not need the other, resting arm in the picture.
  const wave = GESTURES.find((x) => x.id === 'wave-hello')
  assert.ok(framing(makeBody({ ...MADE['wave-hello'], hide: [POSE.LEFT_WRIST] }), landmarksFor(wave.posture)).ok)
})

// ── 5. hints ─────────────────────────────────────────────────────────────────
test('a near miss gets one plain instruction for the joint furthest off', () => {
  const g = GESTURES.find((x) => x.id === 'arms-up')
  const m = matchPosture(makeBody({ left: [172, 176], right: [100, 100] }), g.posture)
  const hint = postureHint(m.perJoint)
  assert.equal(hint.side, 'right')
  assert.match(hint.text, /right (hand|arm)/)
  assert.equal(postureHint(matchPosture(makeBody(MADE['arms-up']), g.posture).perJoint), null)
})

// ── 6. Follow Two / Three Things: the actions ────────────────────────────────
test('hands up: left, right and both are told apart, the right way round', () => {
  const left = makeBody({ left: [172, 176] })
  const right = makeBody({ right: [172, 176] })
  const both = makeBody(MADE['arms-up'])
  assert.ok(actionDone('raiseLeft', { pose: left }) && !actionDone('raiseRight', { pose: left }))
  assert.ok(actionDone('raiseRight', { pose: right }) && !actionDone('raiseLeft', { pose: right }))
  assert.ok(actionDone('raiseBoth', { pose: both }))
  assert.ok(!actionDone('raiseBoth', { pose: left }))
  assert.ok(!actionDone('raiseBoth', { pose: makeBody() }))
  // Hands up out of the top of the picture still count, from the elbows.
  const high = makeBody({ ...MADE['arms-up'], cy: 0.3, sw: 0.24, hide: [POSE.LEFT_WRIST, POSE.RIGHT_WRIST] })
  high.lm[POSE.LEFT_WRIST].visibility = 0.35
  high.lm[POSE.RIGHT_WRIST].visibility = 0.35
  assert.ok(actionDone('raiseBoth', { pose: high }))
})

test('"stand up tall": standing passes without feet in the picture; sitting and no hips do not', () => {
  assert.ok(actionDone('stand', { pose: makeBody() }), 'standing, knees seen, no ankles anywhere')
  assert.ok(actionDone('stand', { pose: makeBody({ hide: [POSE.LEFT_KNEE, POSE.RIGHT_KNEE] }) }), 'knees out of the picture')
  assert.ok(!actionDone('stand', { pose: makeBody({ seated: true }) }), 'sitting on a chair')
  assert.ok(!actionDone('stand', { pose: makeBody({ hide: [POSE.LEFT_HIP, POSE.RIGHT_HIP] }) }), 'hips not seen')
})

test('arms out wide passes on a wide laptop camera too', () => {
  for (const aspect of ASPECTS) assert.ok(actionDone('armsOut', { pose: makeBody({ ...MADE['arms-out'], aspect }) }), String(aspect))
  assert.ok(!actionDone('armsOut', { pose: makeBody(MADE['arms-up']) }))
})

test('clap, touch your head, touch your tummy', () => {
  assert.ok(actionDone('clap', { pose: makeBody(MADE['clap-hands']) }))
  assert.ok(!actionDone('clap', { pose: makeBody() }))
  assert.ok(actionDone('touchHead', { pose: makeBody(MADE['hands-on-head']) }))
  assert.ok(!actionDone('touchHead', { pose: makeBody(MADE['arms-up']) }), 'straight arms up are not on the head')
  const tummy = makeBody({ right: [10, -150] })
  assert.ok(actionDone('touchTummy', { pose: tummy }))
  assert.ok(!actionDone('touchTummy', { pose: makeBody(MADE['arms-up']) }))
})

test('a wave is a raised hand moving side to side; a still raised hand is not', () => {
  const memory = new ActionMemory()
  for (let i = 0; i < 40; i++) {
    const swing = 150 + Math.sin(i / 3) * 25
    const pose = makeBody({ right: [140, swing] })
    memory.step(bodyOf(pose), i * 33)
  }
  assert.ok(actionDone('wave', { pose: makeBody({ right: [140, 160] }), memory }))
  const still = new ActionMemory()
  for (let i = 0; i < 40; i++) still.step(bodyOf(makeBody({ right: [140, 160] })), i * 33)
  assert.ok(!actionDone('wave', { pose: makeBody({ right: [140, 160] }), memory: still }))
})

test('turning round: shoulders narrowing against their facing width', () => {
  const memory = new ActionMemory()
  memory.step(bodyOf(makeBody({ sw: 0.2 })), 0)
  assert.ok(!actionDone('spin', { pose: makeBody({ sw: 0.19 }), memory }))
  assert.ok(actionDone('spin', { pose: makeBody({ sw: 0.09 }), memory }))
})

// ── 7. My Space Bubble ──────────────────────────────────────────────────────
test('the body centre is the chest, found with or without the hips in the picture', () => {
  for (const aspect of ASPECTS) {
    const c = bodyCentre(makeBody({ aspect, cx: 0.5, cy: 0.4 }))
    assert.ok(Math.abs(c.x - 0.5) < 1e-6, `${aspect}: x ${c.x}`)
    assert.ok(c.y > 0.4 && c.y < 0.6, `${aspect}: y ${c.y}`)
    const noHips = bodyCentre(makeBody({ aspect, hide: [POSE.LEFT_HIP, POSE.RIGHT_HIP] }))
    assert.ok(Math.abs(noHips.y - c.y) < 0.05, `${aspect}: ${noHips.y} vs ${c.y}`)
  }
  // Stepping sideways moves it sideways.
  assert.ok(bodyCentre(makeBody({ cx: 0.2 })).x < 0.25)
})

test('the matcher settings are the forgiving ones the tests were written for', () => {
  assert.ok(MATCH.stay < MATCH.enter, 'holding on is easier than getting there')
  assert.ok(MATCH.angleTol >= 40 && MATCH.offsetTol >= 0.7)
})

// ── Red Light, Green Light: is the child frozen? ────────────────────────────
test('a frozen child with a wobbling tracker reads as still; marching reads as moving', () => {
  const rng = makeRng(8)
  const frozen = new StillnessMeter(600)
  let maxFrozen = 0
  for (let i = 0; i < 90; i++) {
    // Every landmark wobbles by up to ±2 % of a shoulder width, every frame.
    const v = frozen.step(makeBody({ left: [20, 25], right: [20, 25], noise: 0.04, rng }), i * 33)
    if (i > 20) maxFrozen = Math.max(maxFrozen, v)
  }
  assert.ok(maxFrozen < 0.2, `frozen read as ${maxFrozen.toFixed(2)} shoulder widths a second`)
  const marching = new StillnessMeter(600)
  let minMarch = Infinity
  for (let i = 0; i < 90; i++) {
    const swing = Math.sin(i / 5) * 40
    const v = marching.step(makeBody({ left: [30 + swing, 40 + swing], right: [30 - swing, 40 - swing], noise: 0.04, rng }), i * 33)
    if (i > 20) minMarch = Math.min(minMarch, v)
  }
  assert.ok(minMarch > 0.5, `marching read as ${minMarch.toFixed(2)}`)
})
