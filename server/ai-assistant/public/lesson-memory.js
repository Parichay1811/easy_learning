// The boards of this session, and what the lesson had on the board while
// something else borrows it (a menu view: "Key Concepts", "Experiments /
// Activities"; or an earlier board the learner stepped back to), so "Lesson
// Board" can put it back. Pure (no page), so it can be checked in Node.
//
// A board is the ops added since a "clear", each at its time on the board
// clock (board.js), so those are what is remembered: adding them again at the
// same times redraws that board as it stood, without its sounds or entrances
// (they are in the past). With nothing asked yet the board is the welcome one.
// The last few boards are kept, so the learner can step back through them.

// Lines that draw nothing and are not a lesson: never picked up again.
const NOT_RESUMED = new Set(["ack", "say"]);
/** How many boards are kept to step back through. */
export const KEEP_BOARDS = 20;

/**
 * Where a run (app.js) would carry on from: { i, resume }. resume is false
 * when there is nothing left to say: it had finished or was stopped, it was a
 * menu view or a short line, or its stream ended without the sentence it was
 * waiting for.
 */
export function resumePoint(r) {
  if (!r?.plan) return { i: 0, resume: false };
  // Waiting for the next sentence of an answer still arriving: that one.
  // Left in the pause after a sentence: the next one.
  const i = r.waiting != null ? r.waiting : r.paused && r.between ? r.i + 1 : (r.i ?? 0);
  const more = i < r.plan.steps.length || (r.waiting != null && !!r.plan.streaming);
  const resume = !r.dead && !r.finished && !r.plan.menu && !NOT_RESUMED.has(r.plan.kind) && more;
  return { i, resume };
}

export function createLessonMemory({ keep = KEEP_BOARDS } = {}) {
  const boards = []; // [{ ops: [[op, at]], title, kind, source }], the oldest first
  let away = null; // what was going on when something else took the board
  let looking = -1; // the earlier board on show, or -1
  const about = (a = {}) => ({ ops: [], title: a.title || "", kind: a.kind || "", source: a.source || null });
  const last = () => boards[boards.length - 1];
  return {
    /**
     * The lesson drew this on the board at board time `at`. A "clear" starts a
     * new board, described by `info` ({ title, kind, source }); one that was
     * cleared before anything was drawn on it is not kept as a board of its own.
     */
    drew(op, at, info) {
      if (op.op === "clear") {
        if (last() && !last().ops.length) boards.pop();
        boards.push(about(info));
        if (boards.length > keep) boards.shift();
        return;
      }
      if (!boards.length) boards.push(about(info));
      last().ops.push([op, at]);
    },
    /** Something else takes the board from `run`; a second one keeps the first lesson. */
    leave(run, extra = {}) {
      away ||= { run, ...resumePoint(run), ...extra };
    },
    /** True while something else (a menu view, an earlier board) is on the board. */
    get away() {
      return !!away;
    },
    /**
     * An answer asked before the board was borrowed arrived meanwhile: it waits
     * for the learner to come back (null drops it). False if nothing borrows the board.
     */
    hold(plan) {
      if (!away) return false;
      away.held = plan || null;
      return true;
    },
    /** The answer waiting for the learner to come back, or null. */
    get held() {
      return away?.held || null;
    },
    /**
     * The lesson is back (or a new one drew over what borrowed the board):
     * { run, i, resume, ops, held, …extra } with the ops of the newest board, or
     * null if it never left.
     */
    back() {
      const was = away && { ...away, held: away.held || null, ops: last()?.ops.slice() || [] };
      away = null;
      looking = -1;
      return was || null;
    },
    /** The newest board's ops. */
    get ops() {
      return last()?.ops.slice() || [];
    },
    /** How many boards this session has had (the last `keep`). */
    get count() {
      return boards.length;
    },
    /** The earlier board on show (its place in the list), or -1 when it is the newest. */
    get looking() {
      return looking;
    },
    /** Board i ({ ops, title, kind, source }), now the one on show; null if there is no such board. */
    look(i) {
      if (!Number.isInteger(i) || i < 0 || i >= boards.length) return null;
      looking = i;
      const b = boards[i];
      return { ...b, ops: b.ops.slice() };
    },
  };
}
