// More "Play now" questions (LOOP-006), one block per subject, copied from the question bank
// (server/data/*.json, the same ids) and keeping only what the question card uses. Level 0-1.
// English's first five are in sampleQuestions.js. Made by copying, not by hand: to change a
// question, change it in the bank and copy it again.
export const MORE_QUESTIONS = {
 "english": [
  {
   "id": "EN-RD-T02-Q01",
   "interaction": "tap_mcq",
   "level": 1,
   "skill": "english.word-picture-match",
   "instruction": "Look at the picture. Tap the word.",
   "prompt": "🧼",
   "audio_text": "soap",
   "image": {
    "mode": "emoji",
    "emoji": "🧼",
    "generation_prompt": null
   },
   "options": [
    "soap",
    "soup",
    "sop"
   ],
   "correct_answer": "soap",
   "accepted_answers": [
    "soap"
   ],
   "hints": [
    "Look for the oa letters together."
   ],
   "worked_example": "Look at the picture. Say the word. Find the letters that make that sound.",
   "feedback": {
    "correct": "Soap. You spotted the right spelling. 🧼",
    "incorrect": "Look carefully at the middle letters: oa.",
    "second_try": "Let's do this one together - watch how it works."
   },
   "points": 10,
   "graded": true,
   "validation": {
    "method": "choice"
   },
   "narration": {
    "text": "Look at the picture first. Then read the three words and tap the one that names it.",
    "status": "authored"
   },
   "module": "read"
  },
  {
   "id": "EN-LIS-F00-Q01",
   "interaction": "tap_mcq",
   "level": 0,
   "skill": "english.understanding-sentences",
   "instruction": "Listen. Tap the answer.",
   "prompt": "Which animal is sleeping?",
   "audio_text": "The cat is sleeping.",
   "image": {
    "mode": "emoji",
    "emoji": "👂",
    "generation_prompt": null
   },
   "options": [
    "🐱 cat",
    "🐶 dog",
    "🐟 fish"
   ],
   "correct_answer": "🐱 cat",
   "accepted_answers": [
    "🐱 cat"
   ],
   "hints": [
    "Listen once more. The answer is in what you hear."
   ],
   "feedback": {
    "correct": "🐱 cat. You listened carefully.",
    "incorrect": "Listen once more. The answer is in what you hear.",
    "second_try": "Let's do this one together - watch how it works."
   },
   "points": 10,
   "graded": true,
   "validation": {
    "method": "choice"
   },
   "narration": {
    "text": "Which animal is sleeping? Listen to the sentence, then tap your answer.",
    "status": "authored"
   },
   "module": "listen"
  },
  {
   "id": "EN-RD-F00-Q01",
   "interaction": "tap_mcq",
   "level": 0,
   "skill": "english.understanding-sentences",
   "instruction": "Read. Tap the answer.",
   "prompt": "The sun is hot. What is hot?",
   "image": {
    "mode": "emoji",
    "emoji": "📖",
    "generation_prompt": null
   },
   "options": [
    "the sun",
    "the snow",
    "the ice"
   ],
   "correct_answer": "the sun",
   "accepted_answers": [
    "the sun"
   ],
   "hints": [
    "Read the first sentence again. The answer is in it."
   ],
   "feedback": {
    "correct": "the sun. You found it in the sentence.",
    "incorrect": "Read the first sentence again. The answer is in it.",
    "second_try": "Let's do this one together - watch how it works."
   },
   "points": 10,
   "graded": true,
   "validation": {
    "method": "choice"
   },
   "narration": {
    "text": "There's a short sentence and a question on the card. Read them, then tap the answer.",
    "status": "authored"
   },
   "module": "read"
  },
  {
   "id": "EN-LIS-T02-Q01",
   "interaction": "tap_mcq",
   "level": 1,
   "skill": "english.listening-words",
   "instruction": "Listen. Tap the picture.",
   "prompt": "What did you hear?",
   "audio_text": "soap",
   "image": {
    "mode": "emoji",
    "emoji": "👂",
    "generation_prompt": null
   },
   "options": [
    "🧼",
    "🍫",
    "🧽"
   ],
   "correct_answer": "🧼",
   "accepted_answers": [
    "🧼"
   ],
   "hints": [
    "It makes bubbles.",
    "We use it with water."
   ],
   "worked_example": "Listen again and think: what is it used for?",
   "feedback": {
    "correct": "Yes, that is soap. Bubbles beat germs. 🧼",
    "incorrect": "Which one makes bubbles when you wash?",
    "second_try": "Let's do this one together - watch how it works."
   },
   "points": 10,
   "graded": true,
   "validation": {
    "method": "choice"
   },
   "narration": {
    "text": "When the word plays, look at the three pictures and tap the one that shows it.",
    "status": "authored"
   },
   "module": "listen"
  },
  {
   "id": "EN-RD-T02-Q03",
   "interaction": "tap_mcq",
   "level": 1,
   "skill": "english.word-picture-match",
   "instruction": "Look at the picture. Tap the word.",
   "prompt": "🎒",
   "audio_text": "bag",
   "image": {
    "mode": "emoji",
    "emoji": "🎒",
    "generation_prompt": null
   },
   "options": [
    "bag",
    "dag",
    "big"
   ],
   "correct_answer": "bag",
   "accepted_answers": [
    "bag"
   ],
   "hints": [
    "b has its belly facing right."
   ],
   "worked_example": "Look at the picture. Say the word. Find the letters that make that sound.",
   "feedback": {
    "correct": "Bag. You told b and d apart. 🎒",
    "incorrect": "Look at the first letter shape carefully. b or d?",
    "second_try": "Let's do this one together - watch how it works."
   },
   "points": 10,
   "graded": true,
   "validation": {
    "method": "choice"
   },
   "narration": {
    "text": "These words look alike, so read them closely. Tap the word that names the picture.",
    "status": "authored"
   },
   "module": "read"
  }
 ],
 "maths": [
  {
   "id": "MA-RD-F00-Q06",
   "interaction": "tap_mcq",
   "level": 0,
   "skill": "maths.counting",
   "instruction": "Count the pictures. Tap the number.",
   "prompt": "🍎🍎🍎🍎",
   "image": {
    "mode": "emoji",
    "emoji": "🔢",
    "generation_prompt": null
   },
   "options": [
    "4",
    "3",
    "5"
   ],
   "correct_answer": "4",
   "accepted_answers": [
    "4"
   ],
   "hints": [
    "Touch each picture once as you count."
   ],
   "feedback": {
    "correct": "4 ✔️",
    "incorrect": "Touch each picture once as you count.",
    "second_try": "Let's do this one together - watch how it works."
   },
   "points": 10,
   "graded": true,
   "validation": {
    "method": "choice"
   },
   "narration": {
    "text": "Count the pictures on the card. Then tap the number that tells how many.",
    "status": "authored"
   },
   "module": "read"
  },
  {
   "id": "MA-LIS-F00-Q05",
   "interaction": "tap_mcq",
   "level": 0,
   "skill": "maths.number-recognition",
   "instruction": "Listen. Tap the number you hear.",
   "audio_text": "five",
   "image": {
    "mode": "emoji",
    "emoji": "👂",
    "generation_prompt": null
   },
   "options": [
    "5",
    "3",
    "8"
   ],
   "correct_answer": "5",
   "accepted_answers": [
    "5"
   ],
   "hints": [
    "Listen again for the number."
   ],
   "feedback": {
    "correct": "5 ✔️",
    "incorrect": "Listen again for the number.",
    "second_try": "Let's do this one together - watch how it works."
   },
   "points": 10,
   "graded": true,
   "validation": {
    "method": "choice"
   },
   "narration": {
    "text": "Tap the number you hear. Take your time.",
    "status": "authored"
   },
   "module": "listen"
  },
  {
   "id": "MA-RD-F00-Q01",
   "interaction": "tap_mcq",
   "level": 0,
   "skill": "maths.addition-within-10",
   "instruction": "Read the equation. Tap the answer.",
   "prompt": "2 + 2 = ?",
   "image": {
    "mode": "emoji",
    "emoji": "🔢",
    "generation_prompt": null
   },
   "options": [
    "4",
    "3",
    "5"
   ],
   "correct_answer": "4",
   "accepted_answers": [
    "4"
   ],
   "hints": [
    "Start at the first number and count on."
   ],
   "feedback": {
    "correct": "2 + 2 = 4 ✔️",
    "incorrect": "Start at the first number and count on.",
    "second_try": "Let's do this one together - watch how it works."
   },
   "points": 10,
   "graded": true,
   "validation": {
    "method": "choice"
   },
   "narration": {
    "text": "Let's begin. Read the sum on the card, work it out, and tap your answer.",
    "status": "authored"
   },
   "module": "read"
  },
  {
   "id": "MA-RD-T07-Q03",
   "interaction": "tap_mcq",
   "level": 1,
   "skill": "maths.shapes",
   "instruction": "Tap the shape you're asked for.",
   "prompt": "Tap the triangle.",
   "image": {
    "mode": "emoji",
    "emoji": "📖",
    "generation_prompt": null
   },
   "options": [
    "🔺",
    "⬛",
    "⚪"
   ],
   "correct_answer": "🔺",
   "accepted_answers": [
    "🔺"
   ],
   "hints": [
    "A triangle has three sides."
   ],
   "worked_example": "Read the shape's name. Picture it before you look at the choices.",
   "feedback": {
    "correct": "Triangle. Three sides, correctly matched. 🔺",
    "incorrect": "Look for the three-sided shape.",
    "second_try": "Let's do this one together - watch how it works."
   },
   "points": 10,
   "graded": true,
   "validation": {
    "method": "choice"
   },
   "narration": {
    "text": "Which shape do the words on the card name? Read them, then tap the picture of that shape.",
    "status": "authored"
   },
   "module": "read"
  },
  {
   "id": "MA-LIS-F00-Q02",
   "interaction": "tap_mcq",
   "level": 0,
   "skill": "maths.one-more-one-less",
   "instruction": "Listen. Tap the answer.",
   "audio_text": "What number comes after six?",
   "image": {
    "mode": "emoji",
    "emoji": "👂",
    "generation_prompt": null
   },
   "options": [
    "7",
    "5",
    "8"
   ],
   "correct_answer": "7",
   "accepted_answers": [
    "7"
   ],
   "hints": [
    "Count one more than the number you heard."
   ],
   "feedback": {
    "correct": "7 ✔️",
    "incorrect": "Count one more than the number you heard.",
    "second_try": "Let's do this one together - watch how it works."
   },
   "points": 10,
   "graded": true,
   "validation": {
    "method": "choice"
   },
   "narration": {
    "text": "What number answers the question? Listen, then tap it.",
    "status": "authored"
   },
   "module": "listen"
  },
  {
   "id": "MA-RD-T01-Q04",
   "interaction": "tap_mcq",
   "level": 1,
   "skill": "maths.counting",
   "instruction": "Count the pictures. Tap the number.",
   "prompt": "⭐⭐⭐⭐⭐",
   "image": {
    "mode": "emoji",
    "emoji": "🔢",
    "generation_prompt": null
   },
   "options": [
    "5",
    "4",
    "7"
   ],
   "correct_answer": "5",
   "accepted_answers": [
    "5"
   ],
   "hints": [
    "Count each star once."
   ],
   "worked_example": "Touch each picture once as you count. Stop at the last one.",
   "feedback": {
    "correct": "5. Correctly counted. ⭐",
    "incorrect": "Count each star carefully.",
    "second_try": "Let's do this one together - watch how it works."
   },
   "points": 10,
   "graded": true,
   "validation": {
    "method": "choice"
   },
   "narration": {
    "text": "Count the pictures slowly, then tap the number that tells how many there are.",
    "status": "authored"
   },
   "module": "read"
  },
  {
   "id": "MA-LIS-T02-Q01",
   "interaction": "tap_mcq",
   "level": 1,
   "skill": "maths.counting",
   "instruction": "Listen. Tap the picture with that many.",
   "audio_text": "three",
   "image": {
    "mode": "emoji",
    "emoji": "🔢",
    "generation_prompt": null
   },
   "options": [
    "🍎",
    "🍎🍎🍎",
    "🍎🍎🍎🍎🍎"
   ],
   "correct_answer": "🍎🍎🍎",
   "accepted_answers": [
    "🍎🍎🍎"
   ],
   "hints": [
    "Count the apples in each option."
   ],
   "worked_example": "Listen for the number. Count the pictures until you reach it.",
   "feedback": {
    "correct": "Three apples, correctly counted. 🔢",
    "incorrect": "Count each group carefully before choosing.",
    "second_try": "Let's do this one together - watch how it works."
   },
   "points": 10,
   "graded": true,
   "validation": {
    "method": "choice"
   },
   "narration": {
    "text": "Get counting. Listen to the number, then tap the picture that shows that many.",
    "status": "authored"
   },
   "module": "listen"
  },
  {
   "id": "MA-RD-F00-Q05",
   "interaction": "tap_mcq",
   "level": 0,
   "skill": "maths.addition-within-10",
   "instruction": "Read the equation. Tap the answer.",
   "prompt": "1 + 2 = ?",
   "image": {
    "mode": "emoji",
    "emoji": "🔢",
    "generation_prompt": null
   },
   "options": [
    "3",
    "2",
    "4"
   ],
   "correct_answer": "3",
   "accepted_answers": [
    "3"
   ],
   "hints": [
    "Start at the first number and count on."
   ],
   "feedback": {
    "correct": "1 + 2 = 3 ✔️",
    "incorrect": "Start at the first number and count on.",
    "second_try": "Let's do this one together - watch how it works."
   },
   "points": 10,
   "graded": true,
   "validation": {
    "method": "choice"
   },
   "narration": {
    "text": "A short sum is on the card. Read it, solve it, and tap your answer.",
    "status": "authored"
   },
   "module": "read"
  },
  {
   "id": "MA-RD-F00-Q07",
   "interaction": "tap_mcq",
   "level": 0,
   "skill": "maths.patterns",
   "instruction": "Look at the pattern. Tap what comes next.",
   "prompt": "1, 2, 3, ?",
   "image": {
    "mode": "emoji",
    "emoji": "🔢",
    "generation_prompt": null
   },
   "options": [
    "4",
    "5",
    "2"
   ],
   "correct_answer": "4",
   "accepted_answers": [
    "4"
   ],
   "hints": [
    "Look at how the numbers change each time."
   ],
   "feedback": {
    "correct": "1, 2, 3, 4 ✔️",
    "incorrect": "Look at how the numbers change each time.",
    "second_try": "Let's do this one together - watch how it works."
   },
   "points": 10,
   "graded": true,
   "validation": {
    "method": "choice"
   },
   "narration": {
    "text": "Look at the numbers on the card. What comes next? Tap your answer.",
    "status": "authored"
   },
   "module": "read"
  },
  {
   "id": "MA-LIS-F00-Q08",
   "interaction": "tap_mcq",
   "level": 0,
   "skill": "maths.addition-within-10",
   "instruction": "Listen. Tap the answer.",
   "audio_text": "What is one plus one?",
   "image": {
    "mode": "emoji",
    "emoji": "👂",
    "generation_prompt": null
   },
   "options": [
    "2",
    "1",
    "3"
   ],
   "correct_answer": "2",
   "accepted_answers": [
    "2"
   ],
   "hints": [
    "Start at the first number and count on."
   ],
   "feedback": {
    "correct": "2 ✔️",
    "incorrect": "Start at the first number and count on.",
    "second_try": "Let's do this one together - watch how it works."
   },
   "points": 10,
   "graded": true,
   "validation": {
    "method": "choice"
   },
   "narration": {
    "text": "Short question coming. Tap the answer you think is right.",
    "status": "authored"
   },
   "module": "listen"
  }
 ],
 "science": [
  {
   "id": "SCI-RD-F00-Q04",
   "interaction": "tap_mcq",
   "level": 0,
   "skill": "science.parts",
   "instruction": "Read the sentence. Tap the matching picture.",
   "prompt": "Birds have wings. Which one has wings?",
   "image": {
    "mode": "emoji",
    "emoji": "📖",
    "generation_prompt": null
   },
   "options": [
    "🐦",
    "🐟",
    "🐍"
   ],
   "correct_answer": "🐦",
   "accepted_answers": [
    "🐦"
   ],
   "hints": [
    "Read the first sentence again. The answer is in it."
   ],
   "feedback": {
    "correct": "🐦 ✔️",
    "incorrect": "Read the first sentence again. The answer is in it.",
    "second_try": "Let's do this one together - watch how it works."
   },
   "points": 10,
   "graded": true,
   "validation": {
    "method": "choice"
   },
   "narration": {
    "text": "There's a sentence and a question on the card. Read them both, then tap the matching picture.",
    "status": "authored"
   },
   "module": "read"
  },
  {
   "id": "SCI-LIS-F00-Q05",
   "interaction": "tap_mcq",
   "level": 0,
   "skill": "science.facts",
   "instruction": "Listen. Tap the answer.",
   "audio_text": "Which one can fly?",
   "image": {
    "mode": "emoji",
    "emoji": "👂",
    "generation_prompt": null
   },
   "options": [
    "🐦",
    "🐟",
    "🐌"
   ],
   "correct_answer": "🐦",
   "accepted_answers": [
    "🐦"
   ],
   "hints": [
    "Listen again, then look at each picture."
   ],
   "feedback": {
    "correct": "🐦 ✔️",
    "incorrect": "Listen again, then look at each picture.",
    "second_try": "Let's do this one together - watch how it works."
   },
   "points": 10,
   "graded": true,
   "validation": {
    "method": "choice"
   },
   "narration": {
    "text": "Hear the question, look at the three pictures, and tap your answer.",
    "status": "authored"
   },
   "module": "listen"
  },
  {
   "id": "SCI-RD-F00-Q03",
   "interaction": "tap_mcq",
   "level": 0,
   "skill": "science.facts",
   "instruction": "Read the sentence. Tap the matching picture.",
   "prompt": "Ice is cold. Which one is cold?",
   "image": {
    "mode": "emoji",
    "emoji": "📖",
    "generation_prompt": null
   },
   "options": [
    "🧊",
    "🔥",
    "☀️"
   ],
   "correct_answer": "🧊",
   "accepted_answers": [
    "🧊"
   ],
   "hints": [
    "Read the first sentence again. The answer is in it."
   ],
   "feedback": {
    "correct": "🧊 ✔️",
    "incorrect": "Read the first sentence again. The answer is in it.",
    "second_try": "Let's do this one together - watch how it works."
   },
   "points": 10,
   "graded": true,
   "validation": {
    "method": "choice"
   },
   "narration": {
    "text": "A short sentence and a question are waiting for you. Read them, then tap the picture that fits.",
    "status": "authored"
   },
   "module": "read"
  },
  {
   "id": "SCI-LIS-T04-Q03",
   "interaction": "tap_mcq",
   "level": 1,
   "skill": "science.animal-sounds",
   "instruction": "Listen to the sound. Tap what makes it.",
   "audio_text": "Moo!",
   "image": {
    "mode": "emoji",
    "emoji": "👂",
    "generation_prompt": null
   },
   "options": [
    "🐄",
    "🐑",
    "🐖"
   ],
   "correct_answer": "🐄",
   "accepted_answers": [
    "🐄"
   ],
   "hints": [
    "Which farm animal moos?"
   ],
   "worked_example": "Picture what could really make that exact sound.",
   "feedback": {
    "correct": "Cow. Correctly identified. 🐄",
    "incorrect": "Think about which farm animal makes this exact sound.",
    "second_try": "Let's do this one together - watch how it works."
   },
   "points": 10,
   "graded": true,
   "validation": {
    "method": "choice"
   },
   "narration": {
    "text": "Time for a sound safari. Listen closely, then tap the picture of what makes the noise.",
    "status": "authored"
   },
   "module": "listen"
  },
  {
   "id": "SCI-RD-F00-Q05",
   "interaction": "tap_mcq",
   "level": 0,
   "skill": "science.body-senses",
   "instruction": "Read the sentence. Tap the matching picture.",
   "prompt": "We smell with our nose. Which one do we smell with?",
   "image": {
    "mode": "emoji",
    "emoji": "📖",
    "generation_prompt": null
   },
   "options": [
    "👃",
    "👂",
    "✋"
   ],
   "correct_answer": "👃",
   "accepted_answers": [
    "👃"
   ],
   "hints": [
    "Read the first sentence again. The answer is in it."
   ],
   "feedback": {
    "correct": "👃 ✔️",
    "incorrect": "Read the first sentence again. The answer is in it.",
    "second_try": "Let's do this one together - watch how it works."
   },
   "points": 10,
   "graded": true,
   "validation": {
    "method": "choice"
   },
   "narration": {
    "text": "Which picture answers the question on the card? Read it to yourself, then tap it.",
    "status": "authored"
   },
   "module": "read"
  },
  {
   "id": "SCI-RD-F00-Q07",
   "interaction": "tap_mcq",
   "level": 0,
   "skill": "science.facts",
   "instruction": "Read the sentence. Tap the matching picture.",
   "prompt": "A cow eats grass. What does a cow eat?",
   "image": {
    "mode": "emoji",
    "emoji": "📖",
    "generation_prompt": null
   },
   "options": [
    "🌿",
    "🍫",
    "🍕"
   ],
   "correct_answer": "🌿",
   "accepted_answers": [
    "🌿"
   ],
   "hints": [
    "Read the first sentence again. The answer is in it."
   ],
   "feedback": {
    "correct": "🌿 ✔️",
    "incorrect": "Read the first sentence again. The answer is in it.",
    "second_try": "Let's do this one together - watch how it works."
   },
   "points": 10,
   "graded": true,
   "validation": {
    "method": "choice"
   },
   "narration": {
    "text": "Read the sentence on the card carefully, then the question after it. Tap the picture that answers it.",
    "status": "authored"
   },
   "module": "read"
  },
  {
   "id": "SCI-LIS-F00-Q08",
   "interaction": "tap_mcq",
   "level": 0,
   "skill": "science.living-things",
   "instruction": "Listen. Tap the answer.",
   "audio_text": "Which one lives in water?",
   "image": {
    "mode": "emoji",
    "emoji": "👂",
    "generation_prompt": null
   },
   "options": [
    "🐟",
    "🐄",
    "🐈"
   ],
   "correct_answer": "🐟",
   "accepted_answers": [
    "🐟"
   ],
   "hints": [
    "Listen again, then look at each picture."
   ],
   "feedback": {
    "correct": "🐟 ✔️",
    "incorrect": "Listen again, then look at each picture.",
    "second_try": "Let's do this one together - watch how it works."
   },
   "points": 10,
   "graded": true,
   "validation": {
    "method": "choice"
   },
   "narration": {
    "text": "Here's a quick question to listen to. Tap the picture that answers it.",
    "status": "authored"
   },
   "module": "listen"
  },
  {
   "id": "SCI-RD-F00-Q08",
   "interaction": "tap_mcq",
   "level": 0,
   "skill": "science.weather-seasons",
   "instruction": "Read the sentence. Tap the matching picture.",
   "prompt": "Rain falls from clouds. Where does rain come from?",
   "image": {
    "mode": "emoji",
    "emoji": "📖",
    "generation_prompt": null
   },
   "options": [
    "☁️",
    "🌳",
    "⛰️"
   ],
   "correct_answer": "☁️",
   "accepted_answers": [
    "☁️"
   ],
   "hints": [
    "Read the first sentence again. The answer is in it."
   ],
   "feedback": {
    "correct": "☁️ ✔️",
    "incorrect": "Read the first sentence again. The answer is in it.",
    "second_try": "Let's do this one together - watch how it works."
   },
   "points": 10,
   "graded": true,
   "validation": {
    "method": "choice"
   },
   "narration": {
    "text": "Take a moment to read the card. Then tap the picture that answers the question at the end.",
    "status": "authored"
   },
   "module": "read"
  },
  {
   "id": "SCI-LIS-F00-Q07",
   "interaction": "tap_mcq",
   "level": 0,
   "skill": "science.facts",
   "instruction": "Listen. Tap the answer.",
   "audio_text": "Which one gives us light in the daytime?",
   "image": {
    "mode": "emoji",
    "emoji": "👂",
    "generation_prompt": null
   },
   "options": [
    "☀️",
    "🌙",
    "⭐"
   ],
   "correct_answer": "☀️",
   "accepted_answers": [
    "☀️"
   ],
   "hints": [
    "Listen again, then look at each picture."
   ],
   "feedback": {
    "correct": "☀️ ✔️",
    "incorrect": "Listen again, then look at each picture.",
    "second_try": "Let's do this one together - watch how it works."
   },
   "points": 10,
   "graded": true,
   "validation": {
    "method": "choice"
   },
   "narration": {
    "text": "Listen closely to the question, then tap the picture you choose.",
    "status": "authored"
   },
   "module": "listen"
  },
  {
   "id": "SCI-LIS-T04-Q01",
   "interaction": "tap_mcq",
   "level": 1,
   "skill": "science.animal-sounds",
   "instruction": "Listen to the sound. Tap what makes it.",
   "audio_text": "Woof woof!",
   "image": {
    "mode": "emoji",
    "emoji": "👂",
    "generation_prompt": null
   },
   "options": [
    "🐶",
    "🐱",
    "🐄"
   ],
   "correct_answer": "🐶",
   "accepted_answers": [
    "🐶"
   ],
   "hints": [
    "Which animal barks?"
   ],
   "worked_example": "Picture what could really make that exact sound.",
   "feedback": {
    "correct": "Dog. Correctly identified. 🐶",
    "incorrect": "Think about which animal makes this exact sound.",
    "second_try": "Let's do this one together - watch how it works."
   },
   "points": 10,
   "graded": true,
   "validation": {
    "method": "choice"
   },
   "narration": {
    "text": "Shh, a sound is coming. Listen, then tap the picture of what makes it.",
    "status": "authored"
   },
   "module": "listen"
  }
 ]
};
