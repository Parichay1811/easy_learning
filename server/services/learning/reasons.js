'use strict'

// The puppy's teaching reasons in the reader's language (LOOP-007). The question bank
// holds each reason once, as a teacher's note in English (`distractor_insight`). Each
// note has a key: the first 12 hex characters of sha1(note.trim()), listed with its
// English in server/data/teach-reasons/source.json.
// - <lang>.json holds the child-friendly wording for each language. en.json is the
//   English a child sees.
// - A reason with no wording in a language falls back to en.json, then to the note
//   itself, so nothing is ever blank.
//   reasonIn(note, lang) -> the words to show

const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const DIR = path.join(__dirname, '..', '..', 'data', 'teach-reasons')
const LANG_RE = /^[a-z]{2,3}$/
const files = new Map()

const keyOf = (note) => crypto.createHash('sha1').update(String(note).trim()).digest('hex').slice(0, 12)

function wordsFor(lang) {
  if (!LANG_RE.test(lang)) return null
  if (!files.has(lang)) {
    let words = null
    try { words = JSON.parse(fs.readFileSync(path.join(DIR, `${lang}.json`), 'utf8')) } catch { /* no file for this language */ }
    files.set(lang, words && typeof words === 'object' ? words : null)
  }
  return files.get(lang)
}

function reasonIn(note, lang = 'en') {
  if (!note) return note
  const k = keyOf(note)
  const base = String(lang || 'en').toLowerCase().split('-')[0]
  for (const l of base === 'en' ? ['en'] : [base, 'en']) {
    const w = wordsFor(l)?.[k]
    if (typeof w === 'string' && w.trim()) return w.trim()
  }
  return String(note).trim()
}

module.exports = { reasonIn, keyOf }
