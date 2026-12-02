// Trust nothing the browser sends (SEC-006): no field name in a request may
// start with "$". MongoDB reads such keys as operators, so a body like
// { email: { $ne: null } } or a query string like ?email[$ne]= would turn
// "find this person" into "find anyone". Nothing in the site sends such names,
// so a request that has one is refused (400) before any route or database
// (main, adminDb, superAdminDb) sees it.
//
// Why here and not mongoose's sanitizeFilter: that option rewrites EVERY filter
// that has operators, also the ones the server builds itself ({ $in: ids },
// { $gte: since }, ...), so each of those (hundreds) would have to be marked
// trusted first; turned on alone it broke 177 of the 250 integration tests.
// Refusing operator keys where requests come in covers every route at once.

// Deepest nesting looked at; anything deeper is refused too (no request needs it).
const MAX_DEPTH = 64

// True when `value` holds an object key starting with "$" (or is nested too deeply to check).
function hasOperatorKey(value) {
  const stack = [[value, 0]]
  while (stack.length) {
    const [v, depth] = stack.pop()
    if (v === null || typeof v !== 'object') continue
    if (depth > MAX_DEPTH) return true
    if (Array.isArray(v)) {
      for (const item of v) stack.push([item, depth + 1])
      continue
    }
    for (const key of Object.keys(v)) {
      if (key.startsWith('$')) return true
      stack.push([v[key], depth + 1])
    }
  }
  return false
}

const refuse = (res) => res.status(400).json({ success: false, message: 'This request has a field name that is not allowed.' })

// Express middleware: checks the parsed body, query string and route parameters.
function noOperators(req, res, next) {
  if (hasOperatorKey(req.body) || hasOperatorKey(req.query) || hasOperatorKey(req.params)) return refuse(res)
  next()
}

module.exports = { noOperators, hasOperatorKey, refuse }
