/**
 * Grab, carry, let go — the sorting games (Sort the Groceries, Laundry Sort,
 * Tidy the Room).
 *
 * A closed hand (a pinch, a fist, or most fingers curled) near an object picks
 * it up; the object follows the hand; an open hand puts it down.
 *
 * The tester's report was that the clothes and toys "release automatically"
 * before the child reaches the basket. The old controller dropped the object
 * on the first frame the hand did not read as closed, and a closed hand that is
 * moving reads as something else all the time: a finger flicks out and the fist
 * becomes "unknown", the pinch measure crosses its threshold, or the tracker
 * loses the hand for a few frames as it speeds up. Each of those was a drop.
 *
 * Now letting go is a decision, not a flicker:
 *   - only a hand that is clearly OPEN (most fingers out, not pinching) lets go,
 *     and only once it has stayed open for `releaseOpenMs`;
 *   - a hand that vanishes keeps the object where it was for `lostMs`, and
 *     picks it up again if it comes back in that time;
 *   - holding the object over a place it can go for `zoneDwellMs` puts it
 *     there, for a child who finds opening the hand on purpose hard.
 *
 * Pure: no DOM, no clock of its own. `now` is game time, passed in.
 */
import { aspectDist, clamp } from './geometry.js'

export const GRAB = {
  /** How long a hand must stay clearly open before the object is let go. */
  releaseOpenMs: 220,
  /** How long the hand may be out of sight before the object is put down. */
  lostMs: 900,
  /** How long held over a bin before it goes in by itself. 0 turns it off. */
  zoneDwellMs: 1400,
}

/** Is this hand holding on? A pinch, a fist, or at most two fingers out. */
export function handClosed(hand, mode = 'either') {
  if (!hand) return false
  if (mode === 'pinch') return Boolean(hand.pinching)
  if (mode === 'fist') return hand.gesture === 'fist'
  return Boolean(hand.pinching) || hand.gesture === 'fist' || (hand.openness ?? 1) <= 0.4
}

/** Is this hand clearly open — letting go, not just loosening its grip? */
export function handOpen(hand) {
  if (!hand || hand.pinching) return false
  return hand.gesture === 'open' || (hand.openness ?? 0) >= 0.8
}

/** Which bin (axis-aligned box `{x, y, w, h}`) a point is over, if any. */
export function zoneAt(zones, p, pad = 0.02) {
  if (!zones || !p) return null
  return zones.find((z) => Math.abs(p.x - z.x) <= z.w / 2 + pad && Math.abs(p.y - z.y) <= z.h / 2 + pad) || null
}

export class GrabController {
  /**
   * @param {object} [opts]
   * @param {'pinch'|'fist'|'either'} [opts.mode]
   * @param {number} [opts.grabRadiusScale] how near (× the object radius) the
   *   palm must be to pick it up
   * @param {number} [opts.releaseOpenMs]
   * @param {number} [opts.lostMs]
   * @param {number} [opts.zoneDwellMs]
   */
  constructor(opts = {}) {
    this.grabRadiusScale = opts.grabRadiusScale ?? 1.3
    this.mode = opts.mode ?? 'either'
    this.releaseOpenMs = opts.releaseOpenMs ?? GRAB.releaseOpenMs
    this.lostMs = opts.lostMs ?? GRAB.lostMs
    this.zoneDwellMs = opts.zoneDwellMs ?? GRAB.zoneDwellMs
    // Where a carried thing can be: the part of the picture it is drawn in.
    // The bin check must use the same place the child sees it, or a thing
    // drawn inside a bin at the bottom edge could be "below" it.
    this.bounds = opts.bounds ?? { minX: 0.05, maxX: 0.95, minY: 0.06, maxY: 0.94 }
    this.held = null
  }

  isClosed(hand) {
    return handClosed(hand, this.mode)
  }

  reset() {
    this.held = null
  }

  /** The hand carrying the object: the same side, else the nearest one. */
  _carrier(hands) {
    const same = hands.find((h) => h?.side === this.held.side)
    if (same) return same
    if (!hands.length) return null
    const p = this.held.position
    let best = null
    for (const h of hands) {
      if (!h) continue
      const d = Math.hypot(h.palm.x - p.x, h.palm.y - p.y)
      if (!best || d < best.d) best = { h, d }
    }
    // Only a hand near where the object is can be the one carrying it.
    return best && best.d < 0.25 ? best.h : null
  }

  _drop(now, reason, zone = null) {
    const dropped = { ...this.held, releasedAt: now, reason, zone }
    this.held = null
    return { grabbed: null, dropped, held: null, position: dropped.position ?? null }
  }

  /**
   * @param {Array<{id, x, y, radius, disabled?}>} items what can be picked up
   * @param {Array<object>} hands tracker hands (stage space)
   * @param {{stageW:number, stageH:number, now:number, zones?:Array}} ctx
   *   `zones`: the places an object can be put (bins), for the hold-to-drop
   * @returns {{grabbed:object|null, dropped:object|null, held:object|null,
   *   position:{x,y}|null, zone:object|null, zoneProgress:number}}
   *   `dropped.reason` is 'open' (the hand let go), 'zone' (held over a bin)
   *   or 'lost' (the hand was gone too long)
   */
  step(items, hands, ctx) {
    const { stageW, stageH, now, zones } = ctx

    if (this.held) {
      const hand = this._carrier(hands || [])
      if (!hand) {
        // Out of sight. Keep it where it is for a while: tracking often drops
        // a moving hand for a few frames.
        if (this.held.lostSince == null) this.held.lostSince = now
        this.held.openSince = null
        if (now - this.held.lostSince >= this.lostMs) return this._drop(now, 'lost', zoneAt(zones, this.held.position))
        return { grabbed: null, dropped: null, held: this.held, position: this.held.position, zone: null, zoneProgress: 0 }
      }
      this.held.lostSince = null
      this.held.side = hand.side
      const b = this.bounds
      const position = {
        x: clamp(hand.palm.x + this.held.offsetX, b.minX, b.maxX),
        y: clamp(hand.palm.y + this.held.offsetY, b.minY, b.maxY),
      }
      this.held.position = position
      this.held.path.push(position)
      if (this.held.path.length > 400) this.held.path.shift()

      // Let go only when the hand has clearly opened, and stayed open.
      if (handOpen(hand)) {
        if (this.held.openSince == null) this.held.openSince = now
        if (now - this.held.openSince >= this.releaseOpenMs) return this._drop(now, 'open', zoneAt(zones, position))
      } else {
        this.held.openSince = null
      }

      // Held over a bin long enough: it goes in.
      const zone = zoneAt(zones, position)
      if (zone && this.zoneDwellMs > 0) {
        if (this.held.zoneId !== zone.id) {
          this.held.zoneId = zone.id
          this.held.zoneSince = now
        }
        const progress = clamp((now - this.held.zoneSince) / this.zoneDwellMs, 0, 1)
        if (progress >= 1) return this._drop(now, 'zone', zone)
        return { grabbed: null, dropped: null, held: this.held, position, zone, zoneProgress: progress }
      }
      this.held.zoneId = null
      return { grabbed: null, dropped: null, held: this.held, position, zone: null, zoneProgress: 0 }
    }

    for (const hand of hands || []) {
      if (!this.isClosed(hand)) continue
      let nearest = null
      for (const item of items) {
        if (!item || item.disabled) continue
        const d = aspectDist(hand.palm, item, stageW, stageH)
        const r = (item.radius ?? 0.09) * this.grabRadiusScale
        if (d <= r && (!nearest || d < nearest.d)) nearest = { item, d }
      }
      if (nearest) {
        this.held = {
          id: nearest.item.id,
          item: nearest.item,
          side: hand.side,
          offsetX: nearest.item.x - hand.palm.x,
          offsetY: nearest.item.y - hand.palm.y,
          grabbedAt: now,
          position: { x: nearest.item.x, y: nearest.item.y },
          path: [{ x: nearest.item.x, y: nearest.item.y }],
          openSince: null,
          lostSince: null,
          zoneId: null,
          zoneSince: null,
        }
        return { grabbed: this.held, dropped: null, held: this.held, position: this.held.position, zone: null, zoneProgress: 0 }
      }
    }

    return { grabbed: null, dropped: null, held: null, position: null, zone: null, zoneProgress: 0 }
  }
}
