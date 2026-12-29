// The "Play now" round (no account): easy questions in English, maths and science bundled
// with the site (five a round, two rounds a subject; the rest are in moreQuestions.js), so the round needs nothing from the server. Copied from the question bank
// (server/data/english_read.json and english_listen.json, the same ids), keeping
// only what the question card uses. Level 0-1, for ages about 6 to 8.
//
// They stay in English in every language of the site (the bank's English items
// are not translated: an English reading or listening task is the exercise).
// Two lines of praise were made to fit the card (the bank's "You found it in the
// sentence." for a single word).

import { MORE_QUESTIONS } from "./moreQuestions.js";

const SECOND_TRY = "Let's do this one together - watch how it works.";

export const SAMPLE_QUESTIONS = Object.freeze([
  {
    id: "EN-RD-F00-Q02",
    module: "read",
    interaction: "tap_mcq",
    level: 0,
    skill: "english.word-picture-match",
    instruction: "Read the word. Tap the matching picture.",
    prompt: "cat",
    image: { mode: "emoji", emoji: "📖" },
    options: ["🐱", "🐶", "🐟"],
    correct_answer: "🐱",
    accepted_answers: ["🐱"],
    hints: ["Say each sound: c - a - t."],
    feedback: { correct: "Cat! You read it. 🐱", incorrect: "Say each sound: c - a - t.", second_try: SECOND_TRY },
    points: 10,
    graded: true,
    validation: { method: "choice" },
    narration: { text: "Read the word on the card. Then tap the picture that matches it.", status: "authored" },
  },
  {
    id: "EN-LIS-F00-Q02",
    module: "listen",
    interaction: "tap_mcq",
    level: 0,
    skill: "english.listening-words",
    instruction: "Listen. Tap the word you hear.",
    prompt: "Which word did you hear?",
    audio_text: "bus",
    image: { mode: "emoji", emoji: "👂" },
    options: ["bus", "bag", "bed"],
    correct_answer: "bus",
    accepted_answers: ["bus"],
    hints: ["Listen to the middle sound: u."],
    feedback: { correct: "Bus. You listened carefully.", incorrect: "Listen to the middle sound: u.", second_try: SECOND_TRY },
    points: 10,
    graded: true,
    validation: { method: "choice" },
    narration: { text: "One short word is coming. Find it on the screen and tap it.", status: "authored" },
  },
  {
    id: "EN-RD-T02-Q02",
    module: "read",
    interaction: "tap_mcq",
    level: 1,
    skill: "english.word-picture-match",
    instruction: "Look at the picture. Tap the word.",
    prompt: "🐶",
    audio_text: "dog",
    image: { mode: "emoji", emoji: "🐶" },
    options: ["dog", "dig", "dot"],
    correct_answer: "dog",
    accepted_answers: ["dog"],
    hints: ["The middle letter makes the o sound."],
    worked_example: "Look at the picture. Say the word. Find the letters that make that sound.",
    feedback: { correct: "Dog. Right word, right spelling. 🐶", incorrect: "Check the middle letter carefully.", second_try: SECOND_TRY },
    points: 10,
    graded: true,
    validation: { method: "choice" },
    narration: { text: "What's in the picture? Read each word carefully and tap the one that matches.", status: "authored" },
  },
  {
    id: "EN-LIS-T02-Q04",
    module: "listen",
    interaction: "tap_mcq",
    level: 1,
    skill: "english.listening-words",
    instruction: "Listen. Tap the picture.",
    prompt: "What did you hear?",
    audio_text: "apple",
    image: { mode: "emoji", emoji: "👂" },
    options: ["🍎", "🍅", "🎈"],
    correct_answer: "🍎",
    accepted_answers: ["🍎"],
    hints: ["It grows on a tree.", "It is crunchy."],
    worked_example: "Listen again and think: what is it used for?",
    feedback: { correct: "Apple. Crunchy and good for you. 🍎", incorrect: "Which one grows on a tree?", second_try: SECOND_TRY },
    points: 10,
    graded: true,
    validation: { method: "choice" },
    narration: { text: "Quick ears needed. Listen to the word, then choose the picture that shows exactly that.", status: "authored" },
  },
  {
    id: "EN-RD-F00-Q03",
    module: "read",
    interaction: "tap_mcq",
    level: 0,
    skill: "english.understanding-sentences",
    instruction: "Read. Tap the answer.",
    prompt: "Tom has a red ball. What colour is the ball?",
    image: { mode: "emoji", emoji: "📖" },
    options: ["red", "blue", "yellow"],
    correct_answer: "red",
    accepted_answers: ["red"],
    hints: ["Read the first sentence again. The answer is in it."],
    feedback: { correct: "Red. You found it in the sentence.", incorrect: "Read the first sentence again. The answer is in it.", second_try: SECOND_TRY },
    points: 10,
    graded: true,
    validation: { method: "choice" },
    narration: { text: "There's a question for you on the card. Read it carefully, then tap the answer.", status: "authored" },
  },
].map((q) => Object.freeze({ ...q, subject: "english", lang: "en", audio_lang: "en" })));

/** The subjects a "Play now" game can be about, in the site's usual order. */
export const PLAY_SUBJECTS = Object.freeze(["english", "maths", "science"]);

const own = (subject, list) => list.map((q) => Object.freeze({ ...q, subject, lang: "en", audio_lang: "en" }));
const BY_SUBJECT = {
  english: [...SAMPLE_QUESTIONS, ...own("english", MORE_QUESTIONS.english)],
  maths: own("maths", MORE_QUESTIONS.maths),
  science: own("science", MORE_QUESTIONS.science),
};

/** One round's five questions in a subject; `turn` 0, 1, 2… gives the next five, round and round. */
export function questionsFor(subject = "english", turn = 0) {
  const all = BY_SUBJECT[subject] || BY_SUBJECT.english;
  const from = (turn % Math.floor(all.length / 5)) * 5;
  return all.slice(from, from + 5);
}
