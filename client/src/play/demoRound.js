// The "Play now" round without an account (LOOP-006): plain functions over a plain
// object, so a test can play the whole round without a browser.
//
// Nothing here talks to the server. The round lives in this page's memory only
// (lastDemo: so the camera game can hand back to the end screen); nothing about
// the child is written to the device or sent anywhere. A star is a right answer,
// nothing else: no clock, no speed, no streak.
import { SAMPLE_QUESTIONS } from "./sampleQuestions.js";

// The optional camera stop after the questions (ar/catalog/games.js): an easy one,
// no reading, works sitting or standing.
export const DEMO_CAMERA_GAME = "ball-pop";

/** A new round: { questions, idx, stars, answered, done, results[] }. */
export function startDemo(questions = SAMPLE_QUESTIONS) {
  return { questions: [...questions], idx: 0, stars: 0, answered: false, done: false, results: [] };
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

// The round just played, kept in memory while the page is open (the camera game
// is its own page and comes back to the end screen). Gone on reload.
let last = null;
export function rememberDemo(round) { last = round || null; }
export function lastDemo() { return last; }
