// The bulk question template and the AI text: whatever they tell a teacher (or an assistant) to
// write must pass the real import.
const test = require('node:test')
const assert = require('node:assert/strict')
const ExcelJS = require('exceljs')
const { workbook, buildPrompt, sheetToCsv, TYPES } = require('../utils/questionTemplate')
const { parseImport, COLUMNS } = require('../utils/questionCsv')
const { normaliseQuestion, INTERACTIONS } = require('../utils/questionShape')

const check = (text) => parseImport(text).rows.map(({ line, input }) => ({ line, ...normaliseQuestion(input) }))

test('every question type has an example in the template, and each one imports', async () => {
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(await workbook())
  assert.deepEqual(wb.worksheets.map((s) => s.name), ['Questions', 'Examples', 'How to fill it in', 'Generate with AI'])
  assert.deepEqual(wb.getWorksheet('Questions').getRow(1).values.slice(1), COLUMNS)
  assert.deepEqual(Object.keys(TYPES).sort(), [...INTERACTIONS].sort())
  assert.equal((await sheetToCsv(await wb.xlsx.writeBuffer())).rows, 0, 'the examples are not questions')
  // A teacher copies the examples over and types on.
  const q = wb.getWorksheet('Questions'), ex = wb.getWorksheet('Examples')
  for (let r = 2; r <= ex.rowCount; r++) COLUMNS.forEach((c, i) => { q.getCell(r, i + 1).value = ex.getCell(r, i + 1).value })
  q.getCell(20, 1).value = 'tap_mcq'; q.getCell(20, 2).value = { richText: [{ text: 'Pick, ' }, { text: 'the "sum"' }] }
  q.getCell(20, COLUMNS.indexOf('options') + 1).value = '3-5|-2'; q.getCell(20, COLUMNS.indexOf('correct_answer') + 1).value = -2
  const { text, rows } = await sheetToCsv(await wb.xlsx.writeBuffer())
  const out = check(text)
  assert.equal(rows, INTERACTIONS.length + 1)
  assert.deepEqual(out.filter((r) => r.errors), [])
  assert.deepEqual(out.slice(0, -1).map((r) => r.data.interaction), INTERACTIONS)
  assert.deepEqual([out.at(-1).data.instruction, out.at(-1).data.correct_answer], ['Pick, the "sum"', '-2'])
})

test('the AI text: its own example lines import, for every skill and type', () => {
  for (const module of ['read', 'write', 'listen', 'speak']) for (const types of [undefined, INTERACTIONS]) {
    const { prompt } = buildPrompt({ module, subject: 'science', topic: 'the "water" cycle', count: 30, gradeBand: '6-8', difficulty: 3, types, language: 'German' })
    assert.match(prompt, /^Write 30 science questions for students in grades 6-8/)
    assert.match(prompt, /German/)
    const lines = prompt.split('\n')
    const csv = [lines.find((l) => l.startsWith('interaction,')), ...lines.slice(lines.indexOf('Examples of correct lines (do not repeat them):') + 1)].join('\n')
    const out = check(csv)
    assert.ok(out.length >= (types ? 12 : 1))
    assert.deepEqual(out.filter((r) => r.errors), [])
    assert.ok(out.every((r) => r.data.gradeBand === '6-8' && r.data.difficulty === 3))
  }
})

test('an assistant’s whole answer can be pasted: chatter, code block, two blocks, no block', () => {
  const head = 'interaction,instruction,prompt,options,correct_answer', a = 'tap_mcq,Pick,1 + 1,1|2,2', b = 'true_false,True?,"Ice, when warm, melts.",True|False,True'
  const n = (t) => { const r = check(t); assert.deepEqual(r.filter((x) => x.errors), []); return r.map((x) => x.data.interaction) }
  assert.deepEqual(n(`Sure! Here are your questions:\n\n\`\`\`csv\n${head}\n${a}\n${b}\n\`\`\`\n\nWant more?`), ['tap_mcq', 'true_false'])
  assert.deepEqual(n(`Part 1\n\`\`\`\n${head}\n${a}\n\`\`\`\nPart 2\n\`\`\`csv\n${head}\n${b}\n\`\`\``), ['tap_mcq', 'true_false'])
  assert.deepEqual(n(`Here you go\r\n${head}\r\n${a}\r\n${b}`), ['tap_mcq', 'true_false'])
  assert.deepEqual(n(`\`\`\`csv\n${head}\n${a}`), ['tap_mcq'], 'cut off before the closing marks')
  assert.deepEqual(n('What is 3 + 4?\na) 6\nb) 7 *\n\nSpell cat\nAnswer: cat'), ['tap_mcq', 'typed_short'], 'plain text as before')
})

test('the AI text says what is missing', () => {
  const ok = { module: 'read', subject: 'maths', topic: 'x' }
  for (const bad of [{ topic: ' ' }, { count: 0 }, { count: 101 }, { count: 2.5 }, { gradeBand: '1' }, { difficulty: 9 }, { subject: 'art' }, { types: ['nope'] }]) assert.ok(buildPrompt({ ...ok, ...bad }).error, JSON.stringify(bad))
  assert.ok(buildPrompt({ ...ok, topic: 'a\nb' }).prompt.includes('\nTopic: a b\n'), 'the topic stays on its own line')
})
