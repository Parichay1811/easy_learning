// Text a person typed, used to search with MongoDB's $regex (SEC-006).
// Unescaped, a search box is a regular expression: "a+" or "(" changes what
// matches or fails the query, and a crafted pattern ("(a+)+$") can keep the
// database busy for seconds. Every character with a meaning in a regex is
// escaped, so the text is matched as it was typed.
const SPECIAL = /[.*+?^${}()|[\]\\]/g

const escapeRegex = (text) => String(text ?? '').replace(SPECIAL, '\\$&')

// Most characters a search uses (longer text is cut: nobody types a page into a search box).
const MAX_SEARCH = 100

// A case-insensitive "contains" filter for a search box, or null when there
// is nothing to search for (empty, or not text at all, e.g. ?search[$ne]=).
function containsText(text, max = MAX_SEARCH) {
  if (typeof text !== 'string') return null
  const clean = text.trim().slice(0, max)
  return clean ? { $regex: escapeRegex(clean), $options: 'i' } : null
}

// The same text as a whole value, ignoring case ("Maths" finds "maths", not "Maths 2").
function sameText(text) {
  return { $regex: `^${escapeRegex(String(text ?? '').trim())}$`, $options: 'i' }
}

// Values that start with `prefix` (e.g. every unit under a path).
function startsWith(prefix) {
  return { $regex: `^${escapeRegex(prefix)}` }
}

module.exports = { escapeRegex, containsText, sameText, startsWith, MAX_SEARCH }
