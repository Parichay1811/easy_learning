import { aspectDist, clamp, pathEfficiency } from './geometry.js'

/**
 * Path tracing (Trace the Road, Air Writing, Shape Drawing, AR Maze).
 *
 * Scores three separate things, because they fail independently:
 *   coverage  — how much of the path was visited (did they finish?)
 *   accuracy  — mean deviation from the path (motor precision)
 *   order     — whether waypoints were hit in sequence (planning)
 */
export class PathTracer {
  /**
   * @param {Array<{x:number,y:number}>} path densely sampled waypoints
   * @param {{tolerance?:number, requireOrder?:boolean}} opts tolerance in short-side units
   */
  constructor(path, opts = {}) {
    this.path = path
    this.tolerance = opts.tolerance ?? 0.07
    this.requireOrder = opts.requireOrder ?? true
    // How far ahead of the cursor a touch may count. A share of the path, because
    // a fixed 26 points was nearly all of a short stroke: one touch near the end
    // of an "l" filled it.
    this.lookAhead = Math.max(4, Math.min(26, Math.ceil(path.length * 0.35)))
    this.reset()
  }

  reset() {
    this.visited = new Array(this.path.length).fill(false)
    this.cursor = 0
    this.samples = []
    this.deviations = []
    this.offPathMs = 0
    this.strayCount = 0
    this.wasOff = false
    this.started = false
    this.startedAt = null
    this.finishedAt = null
    this.lastP = null
  }

  get coverage() {
    const hit = this.visited.reduce((s, v) => s + (v ? 1 : 0), 0)
    return this.path.length ? hit / this.path.length : 0
  }

  get accuracy() {
    if (!this.deviations.length) return null
    const mean = this.deviations.reduce((s, d) => s + d, 0) / this.deviations.length
    return clamp(1 - mean / this.tolerance, 0, 1)
  }

  get meanDeviation() {
    if (!this.deviations.length) return null
    return this.deviations.reduce((s, d) => s + d, 0) / this.deviations.length
  }

  /** The nearest waypoint a touch may count for: near the cursor when the order matters. */
  _nearest(p, stageW, stageH) {
    const from = this.requireOrder ? Math.max(0, this.cursor - 6) : 0
    const to = this.requireOrder ? Math.min(this.path.length, this.cursor + this.lookAhead) : this.path.length
    let idx = 0
    let d = Infinity
    for (let i = from; i < to; i++) {
      const di = aspectDist(p, this.path[i], stageW, stageH)
      if (di < d) {
        d = di
        idx = i
      }
    }
    return { idx, d }
  }

  /** Marks a waypoint, and in order everything skipped on the way to it. */
  _cover(idx) {
    if (!this.requireOrder) {
      this.visited[idx] = true
      return
    }
    for (let i = this.cursor; i <= Math.max(idx, this.cursor); i++) this.visited[i] = true
    this.cursor = Math.max(this.cursor, idx)
  }

  /**
   * @param {{x:number,y:number}|null} p fingertip in stage space (null = lifted)
   */
  step(p, ctx) {
    const { dt, now, stageW, stageH } = ctx
    if (!p) {
      this.wasOff = false
      this.lastP = null
      return { onPath: false, coverage: this.coverage, justFinished: false }
    }

    // A fast sweep moves further between two frames than the look-ahead reaches,
    // so walk along the way it came and let every place on it count.
    if (this.requireOrder && this.lastP) {
      const from = this.lastP
      const steps = Math.min(24, Math.floor(aspectDist(from, p, stageW, stageH) / (this.tolerance * 0.5)))
      for (let k = 1; k < steps; k++) {
        const q = { x: from.x + ((p.x - from.x) * k) / steps, y: from.y + ((p.y - from.y) * k) / steps }
        const at = this._nearest(q, stageW, stageH)
        if (at.d <= this.tolerance) this._cover(at.idx)
      }
    }
    this.lastP = { x: p.x, y: p.y }

    // Nearest waypoint, and its distance — that is the deviation.
    const { idx: nearestIdx, d: nearestD } = this._nearest(p, stageW, stageH)

    const onPath = nearestD <= this.tolerance
    if (onPath) {
      if (!this.started) {
        this.started = true
        this.startedAt = now
      }
      this.deviations.push(nearestD)
      if (this.deviations.length > 3000) this.deviations.shift()
      this._cover(nearestIdx)
      this.wasOff = false
    } else if (this.started) {
      this.offPathMs += dt * 1000
      if (!this.wasOff) {
        this.strayCount++
        this.wasOff = true
      }
    }

    this.samples.push({ x: p.x, y: p.y })
    if (this.samples.length > 4000) this.samples.shift()

    const justFinished =
      !this.finishedAt && this.coverage >= 0.9 && (!this.requireOrder || this.cursor >= this.path.length - 3)
    if (justFinished) this.finishedAt = now

    return { onPath, deviation: nearestD, coverage: this.coverage, justFinished, index: nearestIdx }
  }

  report() {
    return {
      coverage: Math.round(this.coverage * 1000) / 1000,
      traceAccuracy: this.accuracy == null ? null : Math.round(this.accuracy * 1000) / 1000,
      meanDeviation: this.meanDeviation == null ? null : Math.round(this.meanDeviation * 10000) / 10000,
      strayCount: this.strayCount,
      offPathMs: Math.round(this.offPathMs),
      pathEfficiency: pathEfficiency(this.samples),
      durationMs:
        this.startedAt && this.finishedAt ? Math.round(this.finishedAt - this.startedAt) : null,
    }
  }
}
