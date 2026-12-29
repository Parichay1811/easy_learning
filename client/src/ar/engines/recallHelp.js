/**
 * Help for a memory question (What's Missing?, Vanishing Target), given only when
 * it is needed.
 *
 * The prompt ladder's first stages pulse the answer and send a demo hand to it.
 * That teaches a reach, but in a memory game it is the whole answer: "it's
 * directly pointing to the right answer". So a memory question starts with no
 * help. A wrong try, or a long wait, brings out one step:
 *   with a scene    1 the bag opens again   2 the answer may be shown
 *   without one     1 the answer may be shown
 * "May be shown" still leaves it to the prompt stage how, and whether, it is.
 *
 * Pure: `now` is game time, passed in.
 */
export const RECALL_WAIT_MS = 12000

export class RecallHelp {
  constructor({ hasScene = false, waitMs = RECALL_WAIT_MS } = {}) {
    this.hasScene = hasScene
    this.waitMs = waitMs
    this.step = 0
    this.nextAt = Infinity
  }

  /** The choices are live: the wait starts now. */
  start(now) {
    this.nextAt = now + this.waitMs
  }

  wrongTry(now) {
    this._give(now)
  }

  /** @returns {boolean} did the wait just bring out more help? */
  tick(now) {
    if (now < this.nextAt) return false
    return this._give(now)
  }

  _give(now) {
    this.nextAt = now + this.waitMs
    if (this.step >= this.lastStep) return false
    this.step++
    return true
  }

  get lastStep() {
    return this.hasScene ? 2 : 1
  }

  /** Has the child been given anything? (Then a right answer is an assisted one.) */
  get given() {
    return this.step > 0
  }

  get sceneOpen() {
    return this.hasScene && this.step >= 1
  }

  /** The bag opened with the latest step, and no more than that. */
  get sceneOpened() {
    return this.hasScene && this.step === 1
  }

  get mayShowAnswer() {
    return this.step >= this.lastStep
  }
}
