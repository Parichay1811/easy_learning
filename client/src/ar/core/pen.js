/**
 * The pen of Pinch & Write: is this hand holding it?
 *
 * The tracker's own `pinching` was too strict for writing ("not able to
 * recognize the gesture"). It wants the tips of the thumb and the index finger
 * almost on top of each other, measured against the length of the palm. But:
 *   - a child who holds a pretend pencil presses the thumb to the SIDE of the
 *     finger (or to the middle finger as well), so the tips stay apart;
 *   - a hand that points at the camera shows a short palm, so the same small
 *     gap measures as a wide one;
 *   - one frame in which the fingers hide each other lifted the pen.
 * So the gap here is the smallest of those three contacts, it is measured
 * against the longer of the palm's length and width, the pen goes down at a
 * looser gap than it comes up at, and it only comes up when the fingers have
 * stayed apart for a moment.
 *
 * Tried with real photographs of hands in front of the camera, a pinch reads as
 * a gap of 0.08-0.2 and an open hand as 0.9, so the gap was never the problem:
 * the pen was only ever looked for in the FIRST hand the tracker lists. With the
 * other hand in the picture too (resting, holding the desk) a perfect pinch did
 * nothing at all. `WritingHand` below picks the hand that writes.
 *
 * Pure: no DOM, no clock of its own (`now` is game time, passed in).
 */
import { aspectDist } from './geometry.js'
import { HAND } from './landmarks.js'

export const PEN = {
  /** Gap (in palms) at which the pen goes down, and the wider one it comes up at. */
  down: 0.5,
  up: 0.72,
  /** The fingers must stay apart this long before the pen comes up. */
  liftMs: 160,
  /** A hand the camera loses for less than this has not let go. */
  lostMs: 600,
  /** The middle finger only counts as a pencil grip with the index finger this near the thumb. */
  tripod: 0.75,
  /** Same hand: how far (in palms) it may have moved since it was last seen. */
  reach: 2.5,
  /** Two "hands" closer than this (in palms) are one hand the tracker named twice. */
  twin: 0.6,
  /** The hand we follow has to rest this long, while another moves, to be left for it. */
  swapMs: 400,
  /** Stage widths per second: below `rest` a hand rests, above `move` it is writing. */
  rest: 0.06,
  move: 0.15,
}

/** How far apart the pen fingers are: 0 touching, about 1 an open hand. Null without landmarks. */
export function penGap(hand, stageW, stageH) {
  const lm = hand?.lm
  if (!lm?.[HAND.THUMB_TIP] || !lm[HAND.INDEX_TIP]) return null
  const d = (a, b) => (lm[a] && lm[b] ? aspectDist(lm[a], lm[b], stageW, stageH) : Infinity)
  const long = d(HAND.WRIST, HAND.MIDDLE_MCP)
  const wide = d(HAND.INDEX_MCP, HAND.PINKY_MCP) * 1.3
  const palm = Math.max(Number.isFinite(long) ? long : 0, Number.isFinite(wide) ? wide : 0)
  if (!(palm > 0)) return null
  const tips = d(HAND.THUMB_TIP, HAND.INDEX_TIP)
  // A pointing finger rests the thumb on the curled middle finger: that is not a pen.
  const middle = tips <= PEN.tripod * palm ? d(HAND.THUMB_TIP, HAND.MIDDLE_TIP) : Infinity
  return Math.min(tips, d(HAND.THUMB_TIP, HAND.INDEX_DIP), middle) / palm
}

export class PenGrip {
  constructor(opts = {}) {
    this.opts = { ...PEN, ...opts }
    this.reset()
  }

  reset() {
    this.isDown = false
    this.gap = null
    this.apartSince = null
    this.lostSince = null
  }

  /** @returns {boolean} is the pen on the paper? */
  step(hand, { stageW, stageH, now }) {
    const gap = penGap(hand, stageW, stageH)
    if (gap == null) {
      if (this.lostSince == null) this.lostSince = now
      if (now - this.lostSince > this.opts.lostMs) { this.isDown = false; this.gap = null }
      return this.isDown
    }
    this.lostSince = null
    this.gap = gap
    if (!this.isDown) {
      if (gap <= this.opts.down) { this.isDown = true; this.apartSince = null }
    } else if (gap <= this.opts.up) this.apartSince = null
    else {
      if (this.apartSince == null) this.apartSince = now
      if (now - this.apartSince >= this.opts.liftMs) { this.isDown = false; this.apartSince = null }
    }
    return this.isDown
  }
}

const palmOf = (h) => h.palm || h.lm?.[HAND.MIDDLE_MCP] || h.tip
const spanOf = (h) => Math.max(h.span || 0, 0.05)

/**
 * Which of the hands in the picture is writing.
 *
 * Follows a hand by where it is, not by its left/right name: the tracker's name
 * for a pinching hand seen from the side can change from frame to frame, and the
 * old name lingers for a moment as a second, frozen hand.
 */
export class WritingHand {
  constructor(opts = {}) {
    this.opts = { ...PEN, ...opts }
    this.reset()
  }

  reset() {
    this.last = null // the hand followed, as last seen
    this.lastAt = -Infinity
    this.restSince = null
  }

  /**
   * @param {object[]} hands
   * @param {{stageW:number, stageH:number, now:number}} ctx
   * @param {{pinch?:boolean, held?:boolean, at?:{x:number,y:number}|null, within?:number}} [want]
   *   `pinch`: look for a hand that holds the pen; `held`: the pen is down now, so
   *   stay with the hand that has it; `at`, `within`: the place on the line to draw
   *   next and how near counts: a hand there is writing, however slowly it moves.
   * @returns {object|null} the hand, or null while the followed one is out of sight
   */
  pick(hands, { stageW, stageH, now }, { pinch = false, held = false, at = null, within = 0 } = {}) {
    const o = this.opts
    const far = (a, b) => aspectDist(palmOf(a), palmOf(b), stageW, stageH)
    const onLine = (h) => Boolean(at && h.tip) && aspectDist(h.tip, at, stageW, stageH) <= within
    const likeliest = (list) => {
      const there = list.filter(onLine)
      return quickest(there.length ? there : list)
    }
    // One hand named twice: keep the fresher reading.
    const real = (hands || []).filter((h, i, all) => !all.some((g, j) => (
      j !== i && far(g, h) < o.twin * spanOf(h) && ((g.t ?? 0) > (h.t ?? 0) || ((g.t ?? 0) === (h.t ?? 0) && j < i))
    )))
    if (!real.length) return null

    let same = null
    if (this.last && now - this.lastAt <= o.lostMs) {
      same = real.reduce((a, b) => (far(b, this.last) < far(a, this.last) ? b : a))
      if (far(same, this.last) > o.reach * spanOf(this.last)) same = null
      // It holds the pen and is out of sight for a moment: wait, do not hand the pen over.
      if (!same && held) return null
    }

    const gaps = new Map(real.map((h) => [h, penGap(h, stageW, stageH) ?? Infinity]))
    const others = real.filter((h) => h !== same)
    let chosen = same
    if (pinch && !held && !(same && gaps.get(same) <= o.down)) {
      // Nobody holds the pen yet: the hand that pinches does.
      const pinched = others.filter((h) => gaps.get(h) <= o.down)
      if (pinched.length) chosen = likeliest(pinched)
    }
    if (chosen === same && same) {
      // A hand that only rests (a fist reads as a pinch too) gives way to one that is writing.
      const speed = same.speed ?? 0
      const busy = others.filter((h) => (!pinch || gaps.get(h) <= o.down) && (
        ((h.speed ?? 0) > o.move && speed < o.rest) || (onLine(h) && !onLine(same) && speed < o.move)
      ))
      if (busy.length) {
        if (this.restSince == null) this.restSince = now
        if (now - this.restSince >= o.swapMs) chosen = likeliest(busy)
      } else this.restSince = null
    }
    chosen ||= likeliest(real)
    if (chosen !== same) this.restSince = null
    this.last = chosen
    this.lastAt = now
    return chosen
  }
}

const quickest = (hands) => hands.reduce((a, b) => ((b.speed ?? 0) > (a.speed ?? 0) ? b : a))

/**
 * When to stop asking for a pinch and let one finger write: a hand has been in
 * the picture for `firstMs` and the pen has never really worked, or it did work
 * once and has not for `laterMs`.
 */
export class PenHelp {
  constructor({ firstMs = 4000, laterMs = 12000, workedMs = 500 } = {}) {
    Object.assign(this, { firstMs, laterMs, workedMs })
    this.downMs = 0
    this.waitMs = 0
  }

  /** @returns {boolean} should one finger write from now on? */
  step({ down, inView, dtMs }) {
    if (down) {
      this.downMs += dtMs
      if (this.downMs >= this.workedMs) this.waitMs = 0
    } else if (inView) this.waitMs += dtMs
    return this.waitMs >= (this.downMs >= this.workedMs ? this.laterMs : this.firstMs)
  }
}
