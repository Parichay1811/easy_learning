const path = require('path')
const { buildQuestionVisibilityFilter } = require('./questionVisibility')
const { applyQuestionTranslation } = require('./applyQuestionTranslation')

// Shared CRUD/seed behavior for all 12 Listen/Read/Write/Speak x
// English/Maths/Science question collections — they only ever differed by
// Model, seed filename, and the module/subject pair used for org-visibility
// filtering. `seedFileName` is one of the new server/data/*.json files, each
// shaped as {metadata, question_type_registry, analytics_dictionary,
// questions: [...]}. `module`/`subject` are the lowercase names
// (e.g. 'listen', 'english') QuestionUploadBatch and the teacher/admin upload
// flow already use.
// Content QA (server/scripts/content/audit.js): questions the audit excluded are never served.
// Teacher uploads have no qa block, and $ne matches a missing field, so they are unaffected.
const NOT_EXCLUDED = { 'qa.status': { $ne: 'excluded' } }

// A failure is logged here; the reply says only that something went wrong (SEC-006):
// database messages name collections, fields and values, and are not for the browser.
function serverError(res, err, where) {
  console.error(`questions ${where}:`, err)
  res.status(500).json({ success: false, message: 'Internal server error' })
}

function createQuestionController(Model, seedFileName, module, subject) {
  const getAllQuestions = async (req, res) => {
    try {
      const { filter: visibility, noOrgQuestions } = await buildQuestionVisibilityFilter(
        req.user.email, module, subject
      )
      const filter = {
        status: 'approved',
        ...visibility,
        ...NOT_EXCLUDED,
        ...(req.query.level !== undefined && req.query.level !== '' ? { level: Number(req.query.level) } : {}),
      }
      const questions = await Model.find(filter).sort({ id: 1 })
      const lang = String(req.query.lang || '').toLowerCase()
      const data = questions.map((q) => applyQuestionTranslation(q, lang))
      res.json({ success: true, count: data.length, data, noOrgQuestions })
    } catch (err) {
      serverError(res, err, `${module}/${subject}`)
    }
  }

  const getQuestionById = async (req, res) => {
    try {
      const { filter: visibility } = await buildQuestionVisibilityFilter(
        req.user.email, module, subject
      )
      const question = await Model.findOne({ id: req.params.id, status: 'approved', ...visibility, ...NOT_EXCLUDED })
      if (!question) return res.status(404).json({ success: false, message: 'Question not found' })
      const lang = String(req.query.lang || '').toLowerCase()
      res.json({ success: true, data: applyQuestionTranslation(question, lang) })
    } catch (err) {
      serverError(res, err, `${module}/${subject}`)
    }
  }

  const seedQuestions = async (req, res) => {
    try {
      const { questions } = require(path.join(__dirname, '../data', seedFileName))
      await Model.deleteMany({ uploadBatchId: null })
      const inserted = await Model.insertMany(questions)
      res.status(201).json({ success: true, message: `Seeded ${inserted.length} questions` })
    } catch (err) {
      serverError(res, err, `${module}/${subject}`)
    }
  }

  const deleteAllQuestions = async (req, res) => {
    try {
      const result = await Model.deleteMany({ uploadBatchId: null })
      res.json({ success: true, message: `Deleted ${result.deletedCount} questions` })
    } catch (err) {
      serverError(res, err, `${module}/${subject}`)
    }
  }

  return { getAllQuestions, getQuestionById, seedQuestions, deleteAllQuestions }
}

module.exports = { createQuestionController, NOT_EXCLUDED }
