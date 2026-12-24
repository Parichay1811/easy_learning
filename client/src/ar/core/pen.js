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
  lostMs: 350,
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
  return Math.min(
    d(HAND.THUMB_TIP, HAND.INDEX_TIP),
    d(HAND.THUMB_TIP, HAND.INDEX_DIP),
    d(HAND.THUMB_TIP, HAND.MIDDLE_TIP)
  ) / palm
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
