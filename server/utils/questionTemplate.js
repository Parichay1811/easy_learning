// The bulk question template (TCH-022): one spreadsheet for every question type, and the text a
// teacher can give to an AI assistant so that its answer fits the same columns. Both come from
// the lists here, and everything ends in the same import (questionCsv.js, questionShape.js), so
// the template, the generated questions and the checks always agree.
const ExcelJS = require('exceljs')
const { COLUMNS } = require('./questionCsv')
const { INTERACTIONS, GRADE_BANDS } = require('./questionShape')
const { MODULES, SUBJECTS } = require('./questionModels')

const MAX_ROWS = 300 // as one import (teacherBankController)
const MAX_GENERATE = 100

// What each type needs, and an example row that passes the import.
const TYPES = {
  tap_mcq: { label: 'Choose one', how: 'options: 2 to 6 choices separated by |. correct_answer: exactly one of them.', example: { instruction: 'Pick the sum', prompt: '3 + 4', options: '6|7|8', correct_answer: '7', hints: 'Count on from 3', skills: 'addition' } },
  true_false: { label: 'True or false', how: 'options: True|False. correct_answer: True or False.', example: { instruction: 'Is this true?', prompt: 'The Sun is a star.', options: 'True|False', correct_answer: 'True', skills: 'space' } },
  drag_to_blank: { label: 'Fill the gap', how: 'prompt: a sentence with ___ for the gap. options: 2 to 6 choices separated by |. correct_answer: exactly one of them.', example: { instruction: 'Fill the gap', prompt: 'The cat ___ on the mat.', options: 'sat|sit|sits down', correct_answer: 'sat', skills: 'past-tense' } },
  multi_select: { label: 'Choose all that fit', how: 'options: choices separated by |. correct_answer: every right choice, separated by |.', example: { instruction: 'Tap all the even numbers', options: '2|3|4|7|8', correct_answer: '2|4|8', skills: 'even-numbers' } },
  drag_order: { label: 'Put in order', how: 'options: leave empty. correct_answer: the items in the right order, separated by |.', example: { instruction: 'Put these in order, smallest first', correct_answer: '3|8|12|20', skills: 'ordering' } },
  tap_sequence: { label: 'Tap in order', how: 'options: everything that can be tapped, separated by |. correct_answer: the taps in the right order, separated by |.', example: { instruction: 'Tap the words to make a sentence', options: 'the|dog|runs', correct_answer: 'the|dog|runs', skills: 'sentences' } },
  letter_bank: { label: 'Build the word', how: 'options: leave empty (the letters are made for you). correct_answer: the word.', example: { instruction: 'Build the word', prompt: 'An animal that says meow', correct_answer: 'cat', skills: 'spelling' } },
  match_pairs: { label: 'Match pairs', how: 'options: leave empty. correct_answer: 2 to 8 pairs written left=right, separated by |. Nothing may appear twice.', example: { instruction: 'Match each word to its picture', correct_answer: 'cat=🐱|dog=🐶|bus=🚌', skills: 'vocabulary' } },
  sort_bins: { label: 'Sort into groups', how: 'options: leave empty. correct_answer: 2 to 4 groups written group: item, item and separated by |.', example: { instruction: 'Sort the words', correct_answer: 'animals: cat, dog | vehicles: car, bus', skills: 'sorting' } },
  typed_short: { label: 'Type a short answer', how: 'options: leave empty. correct_answer: the answer. accepted_answers: other right spellings, separated by |.', example: { instruction: 'Write the number in words', prompt: '7', correct_answer: 'seven', accepted_answers: 'Seven', skills: 'number-words' } },
  typed_long: { label: 'Write a longer answer', how: 'options: leave empty. correct_answer: a model answer the teacher marks against.', example: { instruction: 'Explain in two sentences', prompt: 'Why do plants need sunlight?', correct_answer: 'Plants use sunlight to make their own food. Without it they cannot grow.', skills: 'plants' } },
  mic_record: { label: 'Say it aloud', how: 'options: leave empty. correct_answer: what the student says. keywords: the words to listen for, separated by |.', example: { instruction: 'Say the word', prompt: 'soap', audio_text: 'soap', correct_answer: 'soap', keywords: 'soap', skills: 'speaking' } },
}
// Types that suit each skill, when the teacher picks none.
const DEFAULT_TYPES = { read: ['tap_mcq', 'true_false', 'drag_to_blank'], write: ['letter_bank', 'typed_short', 'drag_order'], listen: ['tap_mcq', 'typed_short'], speak: ['mic_record'] }

const HELP = {
  interaction: 'The question type. Pick from the list.', instruction: 'What the student reads first. Needed for every question.', prompt: 'The question itself: a sum, a sentence, a short text.',
  emoji: 'One emoji as a picture.', audio_text: 'Words read aloud to the student. Use it for listening questions.', options: 'Choices, separated by |', correct_answer: 'The right answer. How to write it depends on the type: see "How to fill it in".',
  accepted_answers: 'Other answers that are also right, separated by |', hints: 'Up to 5 hints, separated by |', feedback_correct: 'Shown after a right answer.', feedback_incorrect: 'Shown after a wrong answer.', feedback_second_try: 'Shown before the second try.',
  worked_example: 'How to solve it, step by step.', keywords: 'For "Say it aloud": the words to listen for, separated by |', skills: 'Topics, separated by | (addition, spelling).', grade_band: `One of: ${GRADE_BANDS.join(', ')}`,
  difficulty: '1 (easy) to 5 (hard). Empty means 2.', curriculum_code: 'Your curriculum code, if you use one.', estimated_seconds: 'Time for one question, in seconds.', points: '1 to 100. Empty means 10.',
}

async function workbook() {
  const wb = new ExcelJS.Workbook()
  const head = (row, color = 'FF14532D') => { row.font = { bold: true, color: { argb: 'FFFFFFFF' } }; row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: color } }; row.alignment = { vertical: 'middle' } }
  const widths = { instruction: 34, prompt: 40, options: 30, correct_answer: 34, interaction: 16, worked_example: 30 }
  const columns = COLUMNS.map((key) => ({ header: key, key, width: widths[key] || 18 }))

  const q = wb.addWorksheet('Questions', { views: [{ state: 'frozen', ySplit: 1 }] })
  q.columns = columns
  head(q.getRow(1))
  COLUMNS.forEach((key, i) => {
    q.getCell(1, i + 1).note = HELP[key]
    // Text cells: Excel would turn "3-5" into a date.
    for (let r = 2; r <= MAX_ROWS + 1; r++) q.getCell(r, i + 1).numFmt = '@'
  })
  const col = (key) => q.getColumn(COLUMNS.indexOf(key) + 1).letter
  const pick = (key, values) => q.dataValidations.add(`${col(key)}2:${col(key)}${MAX_ROWS + 1}`, { type: 'list', allowBlank: true, formulae: [`"${values.join(',')}"`], showErrorMessage: true, errorTitle: 'Pick from the list', error: `Use one of: ${values.join(', ')}` })
  pick('interaction', INTERACTIONS)
  pick('grade_band', GRADE_BANDS)
  pick('difficulty', [1, 2, 3, 4, 5])

  const ex = wb.addWorksheet('Examples', { views: [{ state: 'frozen', ySplit: 1 }] })
  ex.columns = columns
  head(ex.getRow(1), 'FF475569')
  for (const type of INTERACTIONS) ex.addRow({ interaction: type, grade_band: 'K-2', difficulty: '1', ...TYPES[type].example })

  const how = wb.addWorksheet('How to fill it in')
  how.columns = [{ width: 22 }, { width: 24 }, { width: 100 }]
  how.addRow(['1. Fill in the Questions sheet: one question per row, up to ' + MAX_ROWS + '. Copy a row from Examples to start.'])
  how.addRow(['2. Save the file and choose it in Learnigo: Teacher > Question bank > Import. Press Check, then Import.'])
  how.addRow([])
  head(how.addRow(['Type', 'What students do', 'How to write it']))
  for (const type of INTERACTIONS) how.addRow([type, TYPES[type].label, TYPES[type].how])
  how.addRow([])
  head(how.addRow(['Column', '', 'What goes in it']))
  for (const key of COLUMNS) how.addRow([key, '', HELP[key]])

  const ai = wb.addWorksheet('Generate with AI')
  ai.columns = [{ width: 120 }]
  ai.addRow(['Copy the text below into any AI assistant, after changing the topic. Paste its answer into Learnigo: Question bank > Import. Read every question before you use it.']).font = { bold: true }
  ai.addRow([buildPrompt({ module: 'read', subject: 'maths', topic: 'WRITE YOUR TOPIC HERE', count: 20, gradeBand: '3-5' }).prompt]).alignment = { wrapText: true, vertical: 'top' }
  return wb.xlsx.writeBuffer()
}

const one = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max)

// -> { prompt } or { error }
function buildPrompt({ module = 'read', subject = 'maths', topic, count = 20, gradeBand = '3-5', difficulty, types, language = 'English' } = {}) {
  if (!MODULES.includes(module) || !SUBJECTS.includes(subject)) return { error: 'Pick a module and a subject' }
  const about = one(topic, 200)
  if (!about) return { error: 'Write the topic first' }
  const n = Number(count)
  if (!Number.isInteger(n) || n < 1 || n > MAX_GENERATE) return { error: `Ask for 1 to ${MAX_GENERATE} questions at a time` }
  if (!GRADE_BANDS.includes(gradeBand)) return { error: 'Pick a grade' }
  const level = difficulty === undefined || difficulty === '' || difficulty === null ? null : Number(difficulty)
  if (level !== null && (!Number.isInteger(level) || level < 1 || level > 5)) return { error: 'Difficulty is 1 to 5' }
  const wanted = Array.isArray(types) && types.length ? INTERACTIONS.filter((t) => types.includes(t)) : DEFAULT_TYPES[module]
  if (!wanted.length) return { error: 'Pick at least one question type' }
  const lang = one(language, 40) || 'English'

  const cols = ['interaction', 'instruction', 'prompt', 'emoji', ...(module === 'listen' || module === 'speak' || wanted.includes('mic_record') ? ['audio_text'] : []), 'options', 'correct_answer', ...(wanted.includes('typed_short') ? ['accepted_answers'] : []), 'hints', 'feedback_correct', 'feedback_incorrect', ...(wanted.includes('mic_record') ? ['keywords'] : []), 'skills', 'grade_band', 'difficulty']
  const cell = (v) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
  const line = (rec) => cols.map((c) => cell(String(rec[c] ?? ''))).join(',')
  const skill = { read: 'to read and answer on a screen', write: 'to practise writing and spelling', listen: 'to practise listening', speak: 'to practise speaking aloud' }[module]
  return {
    prompt: [
      `Write ${n} ${subject} questions for ${gradeBand === 'adult' ? 'adult learners' : `students in grades ${gradeBand}`}, ${skill}.`,
      `Topic: ${about}`,
      `Language of the questions, answers, hints and feedback: ${lang}. Keep the column names and the question type names in English.`,
      `Difficulty: ${level ? `${level} on a scale from 1 (easy) to 5 (hard)` : 'start easy and get harder, from 1 (easy) to 5 (hard)'}.`,
      '',
      'Answer with one CSV table in a code block and nothing else. The first line must be exactly:',
      cols.join(','),
      '',
      `Question types to use${wanted.length > 1 ? ', mixed evenly' : ''}:`,
      ...wanted.map((t) => `- ${t} (${TYPES[t].label.toLowerCase()}): ${TYPES[t].how}`),
      '',
      'Rules:',
      '- One question per line. Put double quotes around any cell that contains a comma, and write a double quote inside a cell as two.',
      '- instruction is a short sentence that tells the student what to do. prompt is the question itself.',
      '- Every question has exactly the right answer it needs, all choices are different, and wrong choices are believable.',
      `- hints: one short hint that does not give the answer away. feedback_correct and feedback_incorrect: one kind sentence each.`,
      ...(module === 'listen' ? ['- audio_text is what is read aloud to the student, and the question is about it. Fill it in for every question.'] : []),
      `- skills: one or two short topic words, separated by |. grade_band: ${gradeBand}. difficulty: a whole number from 1 to 5. emoji: one that fits, or empty if it would give the answer away.`,
      '- Each question can be answered from what is on the screen and what students of this age learn. Nothing that depends on today, on where they live, or on an opinion.',
      '- Check every fact and every calculation. No two questions may ask the same thing. Nothing scary, unkind, or about real private people.',
      '',
      'Examples of correct lines (do not repeat them):',
      ...wanted.map((t) => line({ interaction: t, ...TYPES[t].example, grade_band: gradeBand, difficulty: level || 1 })),
    ].join('\n'),
  }
}

function plain(v) {
  if (v === null || v === undefined) return ''
  if (v instanceof Date) return v.toISOString().slice(0, 10)
  if (typeof v === 'object') return v.richText ? v.richText.map((x) => x.text).join('') : v.text !== undefined ? plain(v.text) : v.result !== undefined ? plain(v.result) : ''
  return String(v)
}

// The Questions sheet (or the first one) as CSV with its header row. -> { text, rows }
async function sheetToCsv(buffer) {
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(buffer)
  const sheet = wb.getWorksheet('Questions') || wb.worksheets[0]
  if (!sheet) return { text: '', rows: 0 }
  const width = Math.min(sheet.columnCount, 60)
  const lines = []
  sheet.eachRow((row, n) => {
    if (lines.length > MAX_ROWS + 1) return
    const cells = Array.from({ length: width }, (_, i) => plain(row.getCell(i + 1).value).trim())
    if (n > 1 && !cells.some(Boolean)) return
    lines.push(cells.map((c) => (/[",\n\r]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(','))
  })
  return { text: lines.join('\n'), rows: Math.max(0, lines.length - 1) }
}

module.exports = { workbook, buildPrompt, sheetToCsv, TYPES, DEFAULT_TYPES, MAX_GENERATE }
