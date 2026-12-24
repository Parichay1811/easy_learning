/**
 * Reading the child's body: which side is which, whether enough of them is in
 * the picture, how close they are to a posture, and whether they did an action
 * ("put your right hand up", "clap", "stand up tall").
 *
 * Pure — no DOM, no MediaPipe, no clock of its own — so every check can be
 * tested with made-up bodies (bodyChecks.test.mjs), which is the only way to
 * test them without a camera.
 *
 * Four things here were why Mirror Me, Copy My Gesture, My Space Bubble and
 * Follow Three "could not recognise the gestures":
 *
 *  1. Measurements were taken in stage space, where x and y are each 0..1 of
 *     their own side. On a 16:9 laptop camera one unit of x is 1.78 units of y,
 *     so a wrist held out sideways measured barely half as far out as it was,
 *     every diagonal limb measured at the wrong angle, and "arms out wide" could
 *     never be wide enough. Everything is now measured in square units: 1 is
 *     the stage's shorter side, on both axes (`squarePoints`).
 *  2. Left and right of the body were swapped. MediaPipe names pose landmarks
 *     after the person's own left and right; the tracker then swapped them
 *     again, as if the pose model shared the hand model's mirrored convention.
 *     A child copying "one arm up" with the arm the figure raised was told it
 *     was the wrong arm. The sides are now taken from the body itself
 *     (`orientSides`): facing the camera in the mirrored picture, the child's
 *     left shoulder is the one on the left of the screen.
 *  3. A joint the camera could not see (a wrist above the top of the picture,
 *     a hand below the bottom) was still scored, from wherever the model
 *     guessed it was. Unseen joints are now left out, and when too many are
 *     unseen the game says what to do ("Step back so I can see your arms")
 *     instead of scoring a guess (`framing`).
 *  4. The tolerances were tight enough that a child had to hold a posture
 *     almost exactly. They are wider now (`MATCH`), and checked against every
 *     gesture so that wider still never confuses one with another, or with
 *     arms hanging at rest.
 */
import { clamp, angleAt } from './geometry.js'
import { POSE } from './landmarks.js'

/** A landmark counts as seen at or above this visibility. */
export const SEEN = 0.5

/**
 * How forgiving a posture match is.
 *   angleTol   degrees off at which a joint angle scores zero
 *   offsetTol  shoulder widths off at which a wrist position scores zero
 *   enter      score needed to count as "holding it"
 *   stay       score needed to *keep* holding it once there (hysteresis, so a
 *              wobble at the edge does not restart the hold)
 *   jointFloor no single joint may score below this: the average can hide one
 *              arm being somewhere else entirely (arms hanging at rest scored
 *              0.65 against "one arm up", because the resting arm matched)
 */
export const MATCH = { angleTol: 42, offsetTol: 0.75, enter: 0.66, stay: 0.52, jointFloor: 0.15 }

/** Stage-space landmarks → square units (1 = the stage's shorter side). */
export function squarePoints(pose) {
  const lm = pose?.lm
  if (!lm) return null
  const a = pose.aspect > 0 ? pose.aspect : 1
  const ax = a >= 1 ? a : 1
  const ay = a >= 1 ? 1 : 1 / a
  return lm.map((p) =>
    p
      ? {
          x: p.x * ax,
          y: p.y * ay,
          visibility: p.visibility ?? 1,
          inFrame: p.x >= 0.005 && p.x <= 0.995 && p.y >= 0.005 && p.y <= 0.995,
        }
      : null
  )
}

const seen = (p) => Boolean(p && p.visibility >= SEEN && p.inFrame)

/** One stage-space point in square units. */
function toSquare(p, aspect) {
  const a = aspect > 0 ? aspect : 1
  return { x: p.x * (a >= 1 ? a : 1), y: p.y * (a >= 1 ? 1 : 1 / a) }
}
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

/**
 * The body in square units, with the measures every check needs.
 * @returns {null | {pts, sw, shoulderMid, hipMid, hipsSeen, seen:(i:number)=>boolean}}
 */
export function bodyOf(pose) {
  const pts = squarePoints(pose)
  if (!pts) return null
  const ls = pts[POSE.LEFT_SHOULDER]
  const rs = pts[POSE.RIGHT_SHOULDER]
  if (!ls || !rs) return null
  const sw = Math.max(dist(ls, rs), 0.02)
  const shoulderMid = mid(ls, rs)
  const lh = pts[POSE.LEFT_HIP]
  const rh = pts[POSE.RIGHT_HIP]
  const hipsSeen = seen(lh) && seen(rh)
  // Without hips in the picture, a hip midpoint is estimated straight below
  // the shoulders at a child's usual torso length.
  const hipMid = hipsSeen ? mid(lh, rh) : { x: shoulderMid.x, y: shoulderMid.y + sw * 1.5 }
  return { pts, sw, shoulderMid, hipMid, hipsSeen, seen: (i) => seen(pts[i]) }
}

// ── which side is which ──────────────────────────────────────────────────────
const PAIRS = [
  [1, 4], [2, 5], [3, 6], [7, 8], [9, 10],
  [11, 12], [13, 14], [15, 16], [17, 18], [19, 20], [21, 22],
  [23, 24], [25, 26], [27, 28], [29, 30], [31, 32],
]

/** Swaps every left/right landmark pair. */
export function swapSides(pts) {
  const out = pts.slice()
  for (const [a, b] of PAIRS) {
    const t = out[a]
    out[a] = out[b]
    out[b] = t
  }
  return out
}

/**
 * Should the landmarks be swapped so that LEFT_* is the child's left?
 *
 * In stage space (mirrored, x grows to the child's right) a child facing the
 * camera has their left shoulder at the smaller x. Decided from the shoulders,
 * or the hips when the shoulders are not both seen. When neither pair gives a
 * clear answer (side-on, or half out of the picture) the previous decision is
 * kept, so the labels do not flicker.
 *
 * @param {Array} lm stage-space landmarks, as the model named them
 * @param {boolean|null} previous the last decision (null: none yet)
 * @returns {boolean}
 */
export function sidesNeedSwap(lm, previous = null) {
  const pairs = [
    [POSE.LEFT_SHOULDER, POSE.RIGHT_SHOULDER],
    [POSE.LEFT_HIP, POSE.RIGHT_HIP],
  ]
  for (const [l, r] of pairs) {
    const a = lm?.[l]
    const b = lm?.[r]
    if (!a || !b) continue
    if ((a.visibility ?? 1) < 0.4 || (b.visibility ?? 1) < 0.4) continue
    const dx = b.x - a.x
    if (Math.abs(dx) < 0.025) continue
    return dx < 0
  }
  return previous ?? false
}

// ── posture ──────────────────────────────────────────────────────────────────
/** Which landmarks each posture measure is made from. */
const NEEDS = {
  leftElbow: [POSE.LEFT_SHOULDER, POSE.LEFT_ELBOW, POSE.LEFT_WRIST],
  rightElbow: [POSE.RIGHT_SHOULDER, POSE.RIGHT_ELBOW, POSE.RIGHT_WRIST],
  leftShoulder: [POSE.LEFT_SHOULDER, POSE.LEFT_ELBOW],
  rightShoulder: [POSE.RIGHT_SHOULDER, POSE.RIGHT_ELBOW],
  leftWristRise: [POSE.LEFT_WRIST],
  rightWristRise: [POSE.RIGHT_WRIST],
  leftWristSpread: [POSE.LEFT_WRIST],
  rightWristSpread: [POSE.RIGHT_WRIST],
}

/** The landmarks a posture spec depends on (always both shoulders). */
export function landmarksFor(spec) {
  const out = new Set([POSE.LEFT_SHOULDER, POSE.RIGHT_SHOULDER])
  for (const joint of Object.keys(spec || {})) for (const i of NEEDS[joint] || []) out.add(i)
  if (spec?.wristsCrossed != null) [POSE.LEFT_WRIST, POSE.RIGHT_WRIST].forEach((i) => out.add(i))
  return [...out]
}

/**
 * The child's posture in the units the gesture specs use (see the gestures in
 * content/packs/community.js): angles in degrees, wrist offsets in shoulder
 * widths. The shoulder angle is measured from straight down rather than from
 * the hip, so it needs no hips in the picture.
 */
export function posture(pose) {
  const b = bodyOf(pose)
  if (!b) return null
  const { pts, sw, shoulderMid } = b
  const out = {}
  const side = (name, S, E, W) => {
    const s = pts[S]
    const e = pts[E]
    const w = pts[W]
    if (s && e && w) out[`${name}Elbow`] = angleAt(s, e, w)
    if (s && e) out[`${name}Shoulder`] = angleAt({ x: s.x, y: s.y + 1 }, s, e)
    if (w) {
      out[`${name}WristRise`] = (shoulderMid.y - w.y) / sw
      out[`${name}WristSpread`] = (w.x - shoulderMid.x) / sw
    }
  }
  side('left', POSE.LEFT_SHOULDER, POSE.LEFT_ELBOW, POSE.LEFT_WRIST)
  side('right', POSE.RIGHT_SHOULDER, POSE.RIGHT_ELBOW, POSE.RIGHT_WRIST)
  return out
}

/** The same posture made with the other arm (a child who plays with the left hand only). */
export function mirrorPosture(spec) {
  const other = (side) => (side === 'left' ? 'right' : 'left')
  const out = {}
  for (const [k, v] of Object.entries(spec || {})) {
    if (k === 'resting') out.resting = other(v)
    else if (/^(left|right)/.test(k)) {
      const key = k.replace(/^(left|right)/, other)
      const flip = (n) => (k.endsWith('Spread') ? -n : n)
      out[key] = typeof v === 'number' ? flip(v) : { ...v, value: flip(v.value) }
    } else out[k] = v
  }
  return out
}

/**
 * How close the child is to a posture spec.
 *
 * @param {object} pose tracker pose (stage space, with `aspect`)
 * @param {object} target joint name -> number | {value, tol}
 * @param {{threshold?:number, angleTol?:number, offsetTol?:number}} [opts]
 * @returns {{score:number, matched:boolean, perJoint:object, unseen:string[], measured:number}}
 *   `unseen` lists the joints the camera could not see; they are left out of
 *   the score, and with more than a third unseen nothing is matched.
 */
export function matchPosture(pose, target, opts = {}) {
  const threshold = opts.threshold ?? MATCH.enter
  const angleTol = opts.angleTol ?? MATCH.angleTol
  const offsetTol = opts.offsetTol ?? MATCH.offsetTol
  const b = bodyOf(pose)
  const cur = b ? posture(pose) : null
  if (!cur) return { score: 0, matched: false, perJoint: {}, unseen: Object.keys(target || {}), measured: 0 }
  const perJoint = {}
  const unseen = []
  let total = 0
  let n = 0
  let lowest = 1
  // `wristsCrossed: true` is a condition, not a measure: the left wrist has to
  // be on the child's right of the right wrist. Seen from the front, crossed
  // arms and clapping hands are otherwise almost the same picture.
  // `resting: 'left'` is one too: that hand is not up. Where it rests (at the side, on a
  // lap, on a wheelchair's armrest, out of the picture) is the child's business.
  const { wristsCrossed, resting, ...measures } = target || {}
  let gateOk = true
  if (wristsCrossed != null) {
    const lw = b.pts[POSE.LEFT_WRIST]
    const rw = b.pts[POSE.RIGHT_WRIST]
    if (b.seen(POSE.LEFT_WRIST) && b.seen(POSE.RIGHT_WRIST)) gateOk = (lw.x > rw.x) === Boolean(wristsCrossed)
  }
  if (resting && handUp(b, resting)) gateOk = false
  const joints = Object.entries(measures)
  for (const [joint, spec] of joints) {
    const needs = NEEDS[joint] || []
    if (cur[joint] == null || !needs.every((i) => b.seen(i))) {
      unseen.push(joint)
      continue
    }
    const want = typeof spec === 'number' ? spec : spec.value
    const offset = joint.includes('Rise') || joint.includes('Spread')
    const tol = typeof spec === 'number' ? (offset ? offsetTol : angleTol) : spec.tol
    const err = Math.abs(cur[joint] - want)
    const s = clamp(1 - err / tol, 0, 1)
    perJoint[joint] = { current: Math.round(cur[joint] * 100) / 100, want, score: Math.round(s * 100) / 100 }
    total += s
    lowest = Math.min(lowest, s)
    n++
  }
  const score = n ? total / n : 0
  const enough = joints.length ? n / joints.length >= 0.66 : false
  const floor = opts.jointFloor ?? MATCH.jointFloor
  return {
    score,
    matched: enough && gateOk && lowest >= floor && score >= threshold,
    perJoint,
    unseen,
    measured: n,
  }
}

/**
 * One plain instruction for the joint that is furthest off, so "copy this" is
 * a thing a child can fix rather than a percentage. Null when nothing stands
 * out (every joint is close, or none could be measured).
 * @returns {null | {key:string, side:'left'|'right', template:string, text:string}}
 */
export function postureHint(perJoint) {
  let worst = null
  for (const [joint, j] of Object.entries(perJoint || {})) {
    if (j.score >= 0.75) continue
    if (!worst || j.score < worst.j.score) worst = { joint, j }
  }
  if (!worst) return null
  const side = worst.joint.startsWith('left') ? 'left' : 'right'
  const { current, want } = worst.j
  let key
  if (worst.joint.endsWith('WristRise')) key = current < want ? 'handHigher' : 'handLower'
  else if (worst.joint.endsWith('WristSpread')) {
    // Spread is measured towards the child's right, so "out" depends on the side.
    const outward = side === 'right' ? want > current : want < current
    key = outward ? 'handOut' : 'handIn'
  } else if (worst.joint.endsWith('Elbow')) key = current < want ? 'armStraighter' : 'armBend'
  else key = current < want ? 'armUp' : 'armDown'
  const template = HINT_TEXT[key]
  return { key, side, template, text: template.replace('{{side}}', side) }
}

/** The hints, with `{{side}}` for left or right (translation keys `ar.play.hint.*`). */
export const HINT_TEXT = {
  handHigher: 'Lift your {{side}} hand higher',
  handLower: 'Bring your {{side}} hand down a little',
  handOut: 'Move your {{side}} hand further out',
  handIn: 'Bring your {{side}} hand in closer',
  armStraighter: 'Make your {{side}} arm straighter',
  armBend: 'Bend your {{side}} arm more',
  armUp: 'Lift your {{side}} arm higher',
  armDown: 'Lower your {{side}} arm a little',
}

// ── is enough of the child in the picture? ───────────────────────────────────
/**
 * What the camera needs to see for a game, and what to tell the child when it
 * cannot.
 *
 * @param {object|null} pose tracker pose
 * @param {number[]|'upper'|'arms'|'torso'|'legs'} need landmark indices, or a
 *   named region
 * @returns {{ok:boolean, tip:null|'body'|'shoulders'|'arms'|'hips'|'legs'|'tooFar'}}
 *   tip — body: nobody in the picture; shoulders/arms/hips/legs: step back so
 *   that part is in the picture; tooFar: come a little closer
 */
export function framing(pose, need = 'upper') {
  const b = bodyOf(pose)
  if (!b) return { ok: false, tip: 'body' }
  if (!b.seen(POSE.LEFT_SHOULDER) || !b.seen(POSE.RIGHT_SHOULDER)) return { ok: false, tip: 'shoulders' }
  // So small that hands and the face are a few pixels: come closer.
  if (b.sw < 0.05) return { ok: false, tip: 'tooFar' }
  const ARMS = [POSE.LEFT_ELBOW, POSE.RIGHT_ELBOW, POSE.LEFT_WRIST, POSE.RIGHT_WRIST]
  const HIPS = [POSE.LEFT_HIP, POSE.RIGHT_HIP]
  const KNEES = [POSE.LEFT_KNEE, POSE.RIGHT_KNEE]
  const named = {
    upper: [],
    arms: ARMS,
    torso: HIPS,
    legs: [...HIPS, ...KNEES],
  }
  const list = Array.isArray(need) ? need : named[need] || []
  const missing = list.filter((i) => !b.seen(i))
  if (!missing.length) return { ok: true, tip: null }
  if (missing.some((i) => ARMS.includes(i) || (i >= 15 && i <= 22))) return { ok: false, tip: 'arms' }
  if (missing.some((i) => HIPS.includes(i))) return { ok: false, tip: 'hips' }
  if (missing.some((i) => KNEES.includes(i) || i >= 27)) return { ok: false, tip: 'legs' }
  return { ok: false, tip: 'shoulders' }
}

/** What to say for a framing tip. */
export const FRAMING_TEXT = {
  body: { main: 'Come into the picture', sub: 'Sit or stand where the camera can see you' },
  shoulders: { main: 'Move back so I can see you', sub: 'I need to see both your shoulders' },
  arms: { main: 'Move back so I can see your arms', sub: 'Both hands need to be in the picture' },
  hips: { main: 'Move back so I can see your body', sub: 'I need to see you down to your hips' },
  legs: { main: 'Move back so I can see your legs', sub: 'I need to see you down to your knees' },
  tooFar: { main: 'Come a little closer', sub: 'You are very small in the picture' },
}

// ── actions ("put your right hand up", "clap") ──────────────────────────────
/** The best point for a hand: the index finger when seen, else the wrist. */
function handPoint(b, side) {
  const finger = b.pts[side === 'left' ? POSE.LEFT_INDEX : POSE.RIGHT_INDEX]
  if (seen(finger)) return finger
  const wrist = b.pts[side === 'left' ? POSE.LEFT_WRIST : POSE.RIGHT_WRIST]
  return wrist && wrist.visibility >= 0.3 ? wrist : null
}

/**
 * A hand is up when the wrist is above its shoulder. A wrist that has left the
 * top of the picture is up too (the model still places it, above the frame).
 */
function handUp(b, side) {
  const s = b.pts[side === 'left' ? POSE.LEFT_SHOULDER : POSE.RIGHT_SHOULDER]
  const w = b.pts[side === 'left' ? POSE.LEFT_WRIST : POSE.RIGHT_WRIST]
  const e = b.pts[side === 'left' ? POSE.LEFT_ELBOW : POSE.RIGHT_ELBOW]
  if (!s || !w) return false
  if (w.visibility >= 0.3 && w.y < s.y - b.sw * 0.1) return true
  // Wrist lost above the frame: an elbow at shoulder height or higher is enough.
  return Boolean(e && e.visibility >= 0.4 && e.y < s.y + b.sw * 0.05 && w.y < s.y)
}

function elbowAngle(b, side) {
  const S = b.pts[side === 'left' ? POSE.LEFT_SHOULDER : POSE.RIGHT_SHOULDER]
  const E = b.pts[side === 'left' ? POSE.LEFT_ELBOW : POSE.RIGHT_ELBOW]
  const W = b.pts[side === 'left' ? POSE.LEFT_WRIST : POSE.RIGHT_WRIST]
  return S && E && W ? angleAt(S, E, W) : 180
}

/**
 * Remembers recent wrist positions, for the actions that are movements rather
 * than positions (a wave, a turn).
 */
export class ActionMemory {
  constructor() {
    this.wrists = { left: [], right: [] }
    this.maxSw = 0
  }
  /**
   * Forgets recent movement (between steps). The facing shoulder width is
   * kept: a child who starts turning while the instruction is still being
   * said must not have their turned width taken as their facing width.
   */
  reset() {
    this.wrists = { left: [], right: [] }
  }
  /** Call once per frame with the body (bodyOf) and game time. */
  step(b, now) {
    if (!b) return
    for (const side of ['left', 'right']) {
      const w = b.pts[side === 'left' ? POSE.LEFT_WRIST : POSE.RIGHT_WRIST]
      const list = this.wrists[side]
      if (w && w.visibility >= 0.3) list.push({ t: now, x: w.x / b.sw, up: handUp(b, side) })
      while (list.length && now - list[0].t > 1500) list.shift()
    }
    // Shoulder width while facing the camera: the yardstick for "turned round".
    const facing = b.seen(POSE.NOSE)
    this.maxSw = facing ? Math.max(this.maxSw * 0.999, b.sw) : this.maxSw
  }
  /** A raised hand moved side to side: at least one change of direction, or a long sweep. */
  waved() {
    for (const side of ['left', 'right']) {
      const up = this.wrists[side].filter((p) => p.up)
      if (up.length < 4) continue
      let travel = 0
      let turns = 0
      let lastSign = 0
      for (let i = 1; i < up.length; i++) {
        const dx = up[i].x - up[i - 1].x
        travel += Math.abs(dx)
        const sign = Math.abs(dx) > 0.02 ? Math.sign(dx) : 0
        if (sign && lastSign && sign !== lastSign) turns++
        if (sign) lastSign = sign
      }
      if ((turns >= 1 && travel > 0.35) || travel > 0.9) return true
    }
    return false
  }
}

/**
 * Has the child done this action? Forgiving by design: an instruction-following
 * game is about remembering and doing the steps, not about form.
 *
 * @param {string} check one of: raiseLeft, raiseRight, raiseBoth, clap,
 *   touchHead, touchTummy, armsOut, wave, spin, stand
 * @param {{pose:object, hands?:Array, memory?:ActionMemory, now?:number}} ctx
 *   `hands` are tracker hands (stage space); `memory` is stepped by the caller
 */
export function actionDone(check, { pose, hands = [], memory = null } = {}) {
  const b = bodyOf(pose)
  if (!b) return false
  const { pts, sw, shoulderMid, hipMid } = b
  const nose = pts[POSE.NOSE]

  switch (check) {
    case 'raiseLeft':
      return handUp(b, 'left')
    case 'raiseRight':
      return handUp(b, 'right')
    case 'raiseBoth':
      return handUp(b, 'left') && handUp(b, 'right')
    case 'clap': {
      // Two tracked hands close together, or the two wrists (or fingers) of
      // the body together in front of the chest. Clapping hands overlap, and
      // the hand model often loses one of them, so the body is enough.
      if (hands.length === 2) {
        const d = dist(toSquare(hands[0].palm, pose.aspect), toSquare(hands[1].palm, pose.aspect))
        if (d < Math.max(hands[0].span || 0.1, hands[1].span || 0.1) * 1.7) return true
      }
      const l = handPoint(b, 'left')
      const r = handPoint(b, 'right')
      if (!l || !r) return false
      const together = dist(l, r) < sw * 0.7
      const inFront = (l.y + r.y) / 2 < hipMid.y + sw * 0.3
      return together && inFront
    }
    case 'touchHead': {
      if (!nose) return false
      // The top of the head, and a bent arm: a straight arm held up beside the
      // head is "hand up", not "hand on head".
      const head = { x: nose.x, y: nose.y - sw * 0.35 }
      return ['left', 'right'].some((side) => {
        const h = handPoint(b, side)
        return h && dist(h, head) < sw * 0.85 && elbowAngle(b, side) < 135
      })
    }
    case 'touchTummy': {
      const tummy = { x: (shoulderMid.x + hipMid.x) / 2, y: shoulderMid.y + (hipMid.y - shoulderMid.y) * 0.62 }
      return ['left', 'right'].some((side) => {
        const h = handPoint(b, side)
        return h && dist(h, tummy) < sw * 0.85
      })
    }
    case 'armsOut': {
      const lw = pts[POSE.LEFT_WRIST]
      const rw = pts[POSE.RIGHT_WRIST]
      if (!lw || !rw) return false
      const wide = rw.x - lw.x > sw * 2.0
      const level = Math.abs(lw.y - shoulderMid.y) < sw * 0.8 && Math.abs(rw.y - shoulderMid.y) < sw * 0.8
      return wide && level
    }
    case 'wave':
      // A raised hand moving side to side, or an open hand held up above the
      // shoulders (the hand model sees the open palm before the body sees a wave).
      if (memory?.waved()) return true
      return hands.some((h) => h.gesture === 'open' && toSquare(h.palm, pose.aspect).y < shoulderMid.y)
    case 'spin': {
      // A single camera cannot see a whole turn. Shoulders narrowing to under
      // 60 % of their facing width, or the face disappearing while the
      // shoulders are still there (facing away), means they turned.
      const ref = memory?.maxSw || 0
      const narrow = ref > 0 && sw < ref * 0.6
      const awayFace = nose && nose.visibility < 0.3 && b.seen(POSE.LEFT_SHOULDER)
      return Boolean(narrow || awayFace)
    }
    case 'stand': {
      // Standing, not sitting: upright, with the hips in the picture. When the
      // knees are seen too, they must be well below the hips (a seated child's
      // thighs are level). Ankles are not needed: a laptop camera rarely sees them.
      if (!b.hipsSeen) return false
      const upright = hipMid.y - shoulderMid.y > sw * 0.8
      if (!upright) return false
      const knees = [POSE.LEFT_KNEE, POSE.RIGHT_KNEE].filter((i) => b.seen(i)).map((i) => pts[i])
      if (!knees.length) return true
      return knees.every((k) => k.y - hipMid.y > sw * 0.55)
    }
    default:
      return false
  }
}

/**
 * How much the child is moving, in shoulder widths per second, measured so
 * that tracker wobble does not count — for judging a freeze.
 *
 * The motion meter the games used adds up every frame-to-frame jump of every
 * joint. A child standing perfectly still still has landmarks that wobble a
 * little each frame, and added up thirty times a second that wobble alone
 * read as moving: on red, the freeze could never be held, and red lasted until
 * the game gave up. This compares where each joint is on average in the first
 * half of a short window with where it is in the second half. Averaging a
 * handful of frames cancels the wobble; a real movement survives it.
 */
export class StillnessMeter {
  /** @param {number} windowMs how much recent movement to look at */
  constructor(windowMs = 600) {
    this.windowMs = windowMs
    this.samples = []
  }
  reset() {
    this.samples = []
  }
  /** @returns {number} shoulder widths per second (0 = a statue) */
  step(pose, now) {
    const b = bodyOf(pose)
    if (b) {
      const joints = [POSE.NOSE, POSE.LEFT_SHOULDER, POSE.RIGHT_SHOULDER, POSE.LEFT_ELBOW, POSE.RIGHT_ELBOW, POSE.LEFT_WRIST, POSE.RIGHT_WRIST]
      // Raw positions; the shoulder width (which wobbles too) is averaged over
      // the window before dividing, or its wobble would be the movement.
      this.samples.push({ t: now, sw: b.sw, p: joints.map((i) => (b.seen(i) ? { x: b.pts[i].x, y: b.pts[i].y } : null)) })
    }
    while (this.samples.length && now - this.samples[0].t > this.windowMs) this.samples.shift()
    return this.value()
  }
  value() {
    const n = this.samples.length
    if (n < 6) return 0
    const a = this.samples.slice(0, n >> 1)
    const z = this.samples.slice(n >> 1)
    const meanT = (list) => list.reduce((sum, x) => sum + x.t, 0) / list.length
    const dt = (meanT(z) - meanT(a)) / 1000
    if (!(dt > 0)) return 0
    const meanP = (list, j) => {
      let x = 0
      let y = 0
      let k = 0
      for (const sample of list) {
        const p = sample.p[j]
        if (!p) continue
        x += p.x
        y += p.y
        k++
      }
      return k ? { x: x / k, y: y / k } : null
    }
    const sw = this.samples.reduce((sum, x) => sum + x.sw, 0) / n
    let travel = 0
    let spread = 0
    let joints = 0
    for (let j = 0; j < a[0].p.length; j++) {
      const p = meanP(a, j)
      const q = meanP(z, j)
      const all = meanP(this.samples, j)
      if (!p || !q || !all) continue
      travel += Math.hypot(q.x - p.x, q.y - p.y)
      // How far the joint strays from where it was on average: catches a
      // to-and-fro movement (marching, waving) whose two halves average out
      // to the same place.
      let sq = 0
      let k = 0
      for (const sample of this.samples) {
        const pt = sample.p[j]
        if (!pt) continue
        sq += (pt.x - all.x) ** 2 + (pt.y - all.y) ** 2
        k++
      }
      spread += Math.sqrt(sq / Math.max(k, 1))
      joints++
    }
    if (!joints) return 0
    const speed = travel / joints / sw / dt
    // A fifth of a shoulder width of to-and-fro counts as one shoulder width a
    // second. Tracker wobble on a still child strays a few hundredths.
    const wobble = spread / joints / sw / 0.2
    return Math.max(speed, wobble)
  }
}

/** The part of the body an action needs the camera to see. */
export function actionNeeds(check) {
  switch (check) {
    case 'stand':
      return 'torso'
    case 'touchTummy':
    case 'clap':
    case 'armsOut':
      return 'arms'
    default:
      return 'upper'
  }
}

/**
 * Where the child's body is, for My Space Bubble: the middle of the chest,
 * from the shoulders alone if the hips are not in the picture.
 * @returns {{x:number, y:number}|null} in stage space
 */
export function bodyCentre(pose) {
  const b = bodyOf(pose)
  if (!b) return null
  const sq = {
    x: b.shoulderMid.x + (b.hipMid.x - b.shoulderMid.x) * 0.35,
    y: b.shoulderMid.y + (b.hipMid.y - b.shoulderMid.y) * 0.35,
  }
  const unit = toSquare({ x: 1, y: 1 }, pose.aspect)
  return { x: sq.x / unit.x, y: sq.y / unit.y }
}
