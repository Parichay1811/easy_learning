// Teach the puppy (LOOP-007, docs/learning/PUPPY-STORY.md "Teaching the puppy"), the rules
// the activity needs on the device. The server (services/learning/teach.js) checks the marks
// again from the content; these only choose the puppy's kind reply straight away.
//
// An item, from GET /api/learn/teach: { q, module, instruction, prompt, options, answer (the
// puppy's option index), puppyAnswer, right (the puppy's answer is right), correct (index),
// reasons, reason (the true one, wrong answers only) }.
// A mark, from the child: { mark: "right" | "wrong", reason? }.

const norm = (x) => String(x ?? "").trim().toLowerCase();

/** Did the child mark this item right? A wrong answer needs "wrong" and its true reason. */
export function markOk(item, mark) {
  if (!item || !mark) return false;
  if (item.right) return mark.mark === "right";
  return mark.mark === "wrong" && norm(mark.reason) === norm(item.reason);
}

/**
 * The puppy's reply to one mark:
 *   "proud"   it was right, and the child said so;
 *   "thanks"  it was wrong, and the child found why;
 *   "again"   the mark was not quite it: they look again together (never a telling-off).
 */
export function replyKind(item, mark) {
  if (!markOk(item, mark)) return "again";
  return item.right ? "proud" : "thanks";
}

/** Does the child still need to pick a reason before the mark is complete? */
export const needsReason = (mark) => mark?.mark === "wrong" && !mark.reason;

/** The body of POST /api/learn/teach/:skill from the items and the child's marks (same order). */
export function marksBody(items, marks) {
  return {
    items: items.map((it, k) => ({
      q: it.q,
      module: it.module,
      answer: it.answer,
      mark: marks[k]?.mark === "right" ? "right" : "wrong",
      ...(marks[k]?.mark === "wrong" && marks[k].reason ? { reason: marks[k].reason } : {}),
    })),
  };
}

/** A sentence that starts with "your puppy" starts with a capital (scripts without capitals are unchanged). */
export const cap = (text) => {
  const s = String(text ?? "");
  return s.charAt(0).toLocaleUpperCase() + s.slice(1);
};

/** How many marks were right: { right, total }. */
export function tally(items, marks) {
  return { right: items.filter((it, k) => markOk(it, marks[k])).length, total: items.length };
}
