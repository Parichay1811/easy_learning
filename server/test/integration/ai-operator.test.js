// SEC-003: the AI Teacher's operator paths (what children asked, their corrections,
// the TODO list, the MCP tools) need a console session; students' paths do not.
// The assistant itself is off in tests (AI_ASSISTANT=off answers 503), so a 503
// means "the request got past the guard" and a 401/403 means it was stopped there.
const test = require('node:test')
const assert = require('node:assert/strict')
const http = require('http')
const { start } = require('./harness')
const { operatorGuard, operatorHeaders, OPERATOR_HEADER } = require('../../services/aiAssistant')

let app
test.before(async () => { app = await start() })
test.after(async () => { await app?.stop() })

// fetch() tidies paths like "/./admin" before sending; this sends them as written.
const raw = (method, path, headers = {}) => new Promise((resolve, reject) => {
  const u = new URL(app.url)
  const req = http.request({ host: u.hostname, port: u.port, method, path, headers }, (res) => { res.resume(); res.on('end', () => resolve(res.statusCode)) })
  req.on('error', reject)
  req.end()
})

const OPERATOR = [['GET', '/admin'], ['POST', '/admin/done'], ['POST', '/admin/reload'], ['GET', '/heard'], ['POST', '/heard'], ['POST', '/mcp']]

test('operator paths refuse a visitor with no session', async () => {
  for (const [method, p] of OPERATOR) {
    const r = await app.call(method, `/api/ai-assistant${p}`, { body: method === 'POST' ? {} : undefined })
    assert.equal(r.status, 401, `${method} ${p}`)
  }
})

test('tricks with the path are read the way the assistant reads them', async () => {
  for (const p of ['/./admin', '/admin/', '/admin?x=1', '/x/../admin', '/heard#y', '/admin/../heard'])
    assert.equal(await raw('GET', `/api/ai-assistant${p}`), 401, p)
})

test('a made-up operator key, or a learner or teacher session, is refused', async () => {
  assert.equal((await app.call('GET', '/api/ai-assistant/admin', { headers: { [OPERATOR_HEADER]: 'a'.repeat(64) } })).status, 401)
  assert.equal((await app.call('GET', '/api/ai-assistant/admin', { token: app.tokens.student('kid@example.com') })).status, 401)
  assert.equal((await app.call('GET', '/api/ai-assistant/heard', { token: app.tokens.teacher('t1', 'o1') })).status, 401)
})

test('a console session gets through to the assistant', async () => {
  assert.equal((await app.call('GET', '/api/ai-assistant/admin', { token: app.tokens.superadmin() })).status, 503)
})

test("students' paths need no session", async () => {
  for (const p of ['/health', '/topics?q=plants', '/catalog', '/lesson?id=x'])
    assert.equal((await app.call('GET', `/api/ai-assistant${p}`)).status, 503, p)
})

test('the console overview still reads the assistant (here: reports it is not available)', async () => {
  const r = await app.call('GET', '/api/superadmin/content/ai-teacher', { token: app.tokens.superadmin() })
  assert.equal(r.status, 200)
  assert.equal(r.body.available, false)
})

// ── the guard on its own ─────────────────────────────────────────────────────
function runGuard({ url, headers = {}, staff }) {
  const guard = operatorGuard({
    staffAuth: (req, res, next) => (staff ? ((req.superadmin = { staffRole: staff }), next()) : res.status(401).json({})),
    allowStaff: (req) => ['owner', 'content'].includes(req.superadmin?.staffRole),
  })
  const req = { url, headers: { ...headers } }
  let status = 'next'
  const res = { status(s) { status = s; return { json() {} } } }
  guard(req, res, () => {})
  return { status, forwarded: req.headers[OPERATOR_HEADER] }
}

test('guard: the right role passes and the key is added for the assistant', () => {
  const r = runGuard({ url: '/admin', staff: 'content' })
  assert.equal(r.forwarded, operatorHeaders()[OPERATOR_HEADER])
})

test('guard: another staff role is refused', () => {
  assert.equal(runGuard({ url: '/admin', staff: 'support' }).status, 403)
})

test('guard: the API itself passes with its own key', () => {
  const r = runGuard({ url: '/heard', headers: operatorHeaders() })
  assert.equal(r.status, 'next')
})

test("guard: a key sent to a student's path is dropped, not forwarded", () => {
  const r = runGuard({ url: '/ask', headers: { [OPERATOR_HEADER]: 'made-up' } })
  assert.equal(r.status, 'next')
  assert.equal(r.forwarded, undefined)
})
