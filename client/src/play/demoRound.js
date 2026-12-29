// The "Play now" round without an account (LOOP-006): plain functions over a plain
// object, so a test can play the whole round without a browser.
//
// Nothing here talks to the server. The round lives in this page's memory only
// (lastDemo: so the camera game can hand back to the end screen); nothing about
// the child is written to the device or sent anywhere. A star is a right answer,
// nothing else: no clock, no speed, no streak.
import { PLAY_SUBJECTS, questionsFor } from "./sampleQuestions.js";

// The optional camera stop after the questions (ar/catalog/games.js): an easy one,
// no reading, works sitting or standing.
export const DEMO_CAMERA_GAME = "ball-pop";

/** A new round in a subject: { subject, turn, questions, idx, stars, answered, done, results[] }. */
export function startDemo(subject = "english", turn = 0) {
  return { subject, turn, questions: questionsFor(subject, turn), idx: 0, stars: 0, answered: false, done: false, results: [] };
}

/** The question on screen, or null once the round is over. */
export function currentQuestion(round) {
  return round && !round.done ? round.questions[round.idx] || null : null;
}

/**
 * The question card's outcome (QuestionCard onAnswered): a right answer is a star.
 * Counted once per question.
 */
export function answerDemo(round, outcome = {}) {
  if (!round || round.done || round.answered) return round;
  const right = Boolean(outcome.correct) && outcome.status === "correct";
  return {
    ...round,
    answered: true,
    stars: round.stars + (right ? 1 : 0),
    results: [...round.results, { id: round.questions[round.idx]?.id, right }],
  };
}

/** Next question, or the end of the round after the last one. */
export function nextDemo(round) {
  if (!round || round.done) return round;
  const last = round.idx >= round.questions.length - 1;
  return { ...round, idx: last ? round.idx : round.idx + 1, answered: false, done: last };
}

/** Where the round is, for the progress bar: { at (1-based), total }. */
export function demoProgress(round) {
  const total = round?.questions.length || 0;
  return { at: Math.min(total, (round?.idx || 0) + 1), total };
}

/**
 * The game: which subject is on screen and each subject's own round, so a child can change
 * subject in the middle of a round and come back to it where they left it.
 *   { subject: "maths" | null (not chosen yet), rounds: { maths: round, … } }
 */
export const newGame = () => ({ subject: null, rounds: {} });
export const roundOf = (game) => (game?.subject ? game.rounds[game.subject] || null : null);

/** Play this subject now: its round as it was left, or a new one (also after a finished one). */
export function chooseSubject(game, subject) {
  if (!PLAY_SUBJECTS.includes(subject)) return game;
  const kept = game.rounds[subject];
  const round = !kept ? startDemo(subject) : kept.done ? startDemo(subject, kept.turn + 1) : kept;
  return { subject, rounds: { ...game.rounds, [subject]: round } };
}

/** The game with the round on screen changed by `fn`. */
export function updateRound(game, fn) {
  const round = roundOf(game);
  return round ? { ...game, rounds: { ...game.rounds, [game.subject]: fn(round) } } : game;
}

// The game just played, kept in memory while the page is open (the camera game
// is its own page and comes back to the end screen). Gone on reload.
let last = null;
export function rememberDemo(game) { last = game || null; }
export function lastDemo() { return last; }
