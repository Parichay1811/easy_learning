// LOOP-003: today's adventure on Home. Three stops (a warm-up of reviews that are due, the
// main round, a camera game or a discovery), stored on the learner's profile; stops marked
// done; the end card and tomorrow's pick, carried over as the next main stop; an unfinished
// adventure never expires; seven dots for the days learned this week that only ever fill.
const test = require('node:test')
const assert = require('node:assert/strict')
const mongoose = require('mongoose')
const { start } = require('./harness')

let app
const oid = () => new mongoose.Types.ObjectId()
const DAY = 86400000
const UTC = { 'x-timezone': 'UTC' }

const q = (id, level, skill, stage, extra = {}) => ({
  _id: oid(), id, subject: 'Math', module: 'Read', interaction: 'tap_mcq', level, stage, status: 'approved', uploadBatchId: null,
  instruction: `How many? (${id})`, prompt: '🍎🍎🍎', options: ['2', '3', '4'], correct_answer: '3', accepted_answers: ['3'],
  hints: ['Count each one.'], skill, ...extra,
})

test.before(async () => {
  app = await start()
  const { main } = app.db
  await main.collection('readmaths').insertMany([
    ...[1, 1, 2, 2, 3].map((st, i) => q(`A-CNT-${i}`, 1, 'maths.counting', st)),
    ...[1, 2, 2].map((st, i) => q(`A-ADD-${i}`, 1, 'maths.addition-within-10', st)),
    // the everyday pool: today's discovery
    ...[0, 1].map((i) => q(`A-EV-${i}`, 0, 'maths.a-everyday', 0, { everyday: true, instruction: `You share 6 sweets (${i}).` })),
  ])
  await main.collection('readsciences').insertMany([
    ...[1, 2].map((st, i) => q(`A-SC-${i}`, 1, 'science.living-things', st, { subject: 'Science' })),
  ])
})
test.after(async () => { await app?.stop() })

const get = (token, qs = '') => app.call('GET', `/api/learn/adventure${qs}`, { token, headers: UTC })
const stop = (token, body) => app.call('POST', '/api/learn/adventure/stop', { token, headers: UTC, body })
const pick = (token, body) => app.call('POST', '/api/learn/adventure/pick', { token, headers: UTC, body })
const profile = (email) => app.db.main.collection('learnerprofiles').findOne({ email })
const setStored = (email, fields) => app.db.main.collection('learnerprofiles').updateOne({ email }, { $set: fields })
const daysAgo = (n) => new Date(Date.now() - n * DAY).toISOString().slice(0, 10)

test('the adventure needs a signed-in learner and checks what it is sent', async () => {
  assert.equal((await app.call('GET', '/api/learn/adventure')).status, 401)
  assert.equal((await app.call('POST', '/api/learn/adventure/stop', { body: {} })).status, 401)
  const token = app.tokens.student('adv.check@kids.test')
  for (const body of [{}, { id: 'nope', stop: 'main' }, { id: 'aaaaaaaaaaaa', stop: 'dessert' }, { id: 'aaaaaaaaaaaa', stop: 'choice', chosen: 'tv' }]) {
    assert.equal((await stop(token, body)).status, 400, JSON.stringify(body))
  }
  assert.equal((await pick(token, { id: 'aaaaaaaaaaaa', option: 'z' })).status, 400)
  // A stop of an adventure that is not theirs (or no longer there): 409, nothing changes.
  assert.equal((await stop(token, { id: 'aaaaaaaaaaaa', stop: 'main' })).status, 409)
})

test('a new learner with a fixed seed: three stops, stored, the same each time', async () => {
  const email = 'adv.new@kids.test'
  const token = app.tokens.student(email, 'Mia Rose')
  const r = await get(token, '?seed=fixed-1')
  assert.equal(r.status, 200)
  const a = r.body.adventure
  assert.match(a.id, /^[a-f0-9]{12}$/)
  assert.deepEqual(a.stops.map((s) => s.id), ['warmup', 'main', 'choice'])
  assert.equal(a.next, 'warmup')
  assert.equal(a.done, false)
  assert.equal(a.say.key, 'learn.adventure.greet.new')
  assert.equal(a.say.text, 'Hi Mia. Here is your adventure.')
  const [warm, mainStop, choice] = a.stops
  assert.equal(warm.kind, 'first', 'nothing learned yet: a gentle start')
  assert.match(warm.action.href, /^\/module\/read\/maths\?/)
  const href = new URLSearchParams(warm.action.href.split('?')[1])
  assert.deepEqual([href.get('size'), href.get('source'), href.get('adventure')], ['5', 'adventure', `${a.id}.warmup`])
  assert.notEqual(`${mainStop.action.subject}|${mainStop.action.module}`, 'maths|read', 'the main round is somewhere else')
  assert.equal(mainStop.action.subject, 'science')
  // Stop 3: a camera game tied to today's skill, or today's discovery.
  assert.equal(choice.kind, 'choice')
  assert.deepEqual(choice.options.map((o) => o.kind), ['camera', 'discovery'])
  assert.match(choice.options[0].action.href, new RegExp(`^/games/ar/[a-z-]+\\?adventure=${a.id}\\.choice$`))
  assert.equal(choice.options[1].action.href, `/discovery?source=adventure&adventure=${a.id}.choice`)
  // Stored on the profile; asking again gives the same adventure (another seed changes nothing now).
  const stored = await profile(email)
  assert.equal(stored.adventure.id, a.id)
  assert.equal(stored.adventure.date, new Date().toISOString().slice(0, 10))
  assert.ok(stored.adventure.createdAt instanceof Date)
  const again = await get(token, '?seed=other')
  assert.deepEqual(again.body.adventure.stops, a.stops)
  // The same seed and history give the same adventure to another learner (the camera game too).
  const twin = (await get(app.tokens.student('adv.twin@kids.test', 'Mia'), '?seed=fixed-1')).body.adventure
  assert.deepEqual(twin.stops.map((s) => s.options?.map((o) => o.kind === 'camera' ? o.game : o.kind) || s.kind), a.stops.map((s) => s.options?.map((o) => o.kind === 'camera' ? o.game : o.kind) || s.kind))
  // The rounds it links to are accepted (source=adventure is a choice the learner made).
  const round = await app.call('GET', `/api/learn/round?subject=maths&module=read&size=5&source=adventure&seed=x`, { token })
  assert.equal(round.status, 200)
  assert.equal(round.body.items.length, 5)
})

test('the warm-up is the review that is due; the camera game matches the skill', async () => {
  const email = 'adv.review@kids.test'
  const token = app.tokens.student(email, 'Ben')
  await app.db.main.collection('skillmasteries').insertMany([
    { email, skill: 'maths.counting', subject: 'maths', modules: ['read'], attempts: 6, correct: 5, independent: 4, mastery: 0.7, box: 2, due: new Date(Date.now() - 2 * DAY), lastAt: new Date(Date.now() - 5 * DAY) },
    { email, skill: 'science.living-things', subject: 'science', modules: ['read'], attempts: 3, correct: 1, independent: 0, mastery: 0.2, box: 0, due: new Date(Date.now() + DAY), lastAt: new Date(Date.now() - 5 * DAY) },
  ])
  const a = (await get(token, '?seed=fixed-2')).body.adventure
  const [warm, mainStop, choice] = a.stops
  assert.equal(warm.kind, 'review')
  assert.equal(warm.action.skill, 'maths.counting')
  assert.equal(warm.line.key, 'learn.adventure.warmup.review')
  assert.notEqual(mainStop.action.skill, 'maths.counting', 'the main stop is not the warm-up again')
  const game = choice.options.find((o) => o.kind === 'camera').game
  const tied = { 'maths.addition-within-10': ['count-and-collect', 'number-match'], 'science.living-things': ['which-animal'], 'maths.counting': ['number-match', 'count-and-collect'] }
  const skill = mainStop.action.skill
  if (skill && tied[skill]) assert.ok(tied[skill].includes(game), `${game} for ${skill}`)
})

test('stops marked done, the end card, tomorrow\'s pick carried over as the next main stop', async () => {
  const email = 'adv.play@kids.test'
  const token = app.tokens.student(email, 'Ana')
  const a = (await get(token, '?seed=fixed-3')).body.adventure
  // Tomorrow's pick waits for the three stops.
  assert.equal((await pick(token, { id: a.id, option: 'a' })).status, 409)

  let r = await stop(token, { id: a.id, stop: 'warmup' })
  assert.equal(r.status, 200)
  assert.deepEqual(r.body.adventure.stops.map((s) => s.done), [true, false, false])
  assert.equal(r.body.adventure.next, 'main')
  assert.equal(r.body.adventure.say.key, 'learn.adventure.greet.going')
  // Saying it twice changes nothing.
  r = await stop(token, { id: a.id, stop: 'warmup' })
  assert.deepEqual(r.body.adventure.stops.map((s) => s.done), [true, false, false])
  // Out of order is fine: the child chooses.
  r = await stop(token, { id: a.id, stop: 'choice', chosen: 'camera' })
  assert.equal(r.body.adventure.stops[2].chosen, 'camera')
  assert.equal(r.body.adventure.end, null)
  r = await stop(token, { id: a.id, stop: 'main' })
  const done = r.body.adventure
  assert.equal(done.done, true)
  assert.equal(done.next, null)
  assert.equal(done.say.text, "That's a great place to stop.")
  assert.equal(done.end.title.text, "That's a great place to stop.")
  assert.equal(done.end.pick.text, "Pick tomorrow's quest.")
  assert.equal(done.end.options.length, 2)
  assert.deepEqual(done.end.options.map((o) => o.id), ['a', 'b'])
  const today = a.stops.find((s) => s.id === 'main').action
  for (const o of done.end.options) assert.ok(!(o.subject === today.subject && o.module === today.module && (o.skill || null) === (today.skill || null)), 'never today\'s quest again')

  r = await pick(token, { id: a.id, option: 'b' })
  assert.equal(r.status, 200)
  assert.equal(r.body.adventure.end.picked, 'b')
  assert.equal(r.body.adventure.say.text, 'Lovely choice. See you next time.')
  const chosen = done.end.options[1]

  // Later the same day: the finished adventure, not a new one.
  const same = (await get(token)).body.adventure
  assert.equal(same.id, a.id)
  assert.equal(same.done, true)

  // The next day: a new adventure, whose main stop is the quest picked.
  await setStored(email, { 'adventure.date': daysAgo(1) })
  const next = (await get(token, '?seed=fixed-4')).body.adventure
  assert.notEqual(next.id, a.id)
  assert.equal(next.done, false)
  const m = next.stops.find((s) => s.id === 'main')
  assert.equal(m.kind, 'picked')
  assert.equal(m.line.key, chosen.skill ? 'learn.adventure.main.picked' : 'learn.adventure.main.pickedPlace')
  assert.deepEqual([m.action.subject, m.action.module, m.action.skill || null], [chosen.subject, chosen.module, chosen.skill || null])
  // The old adventure's id no longer marks anything.
  assert.equal((await stop(token, { id: a.id, stop: 'main' })).status, 409)
})

test('an unfinished adventure never expires', async () => {
  const email = 'adv.wait@kids.test'
  const token = app.tokens.student(email, 'Leo')
  const a = (await get(token, '?seed=fixed-5')).body.adventure
  await stop(token, { id: a.id, stop: 'warmup' })
  // Forty days later (stored as if made then), it is still there, just as it was left.
  await setStored(email, { 'adventure.date': daysAgo(40), 'adventure.createdAt': new Date(Date.now() - 40 * DAY) })
  const later = (await get(token, '?seed=fixed-6')).body.adventure
  assert.equal(later.id, a.id)
  assert.deepEqual(later.stops.map((s) => s.done), [true, false, false])
  assert.deepEqual(later.stops.map((s) => s.action?.href || s.options.map((o) => o.action.href)), a.stops.map((s) => s.action?.href || s.options.map((o) => o.action.href)))
  // A fresh, untouched one that waited is welcomed back, never told off.
  const email2 = 'adv.wait2@kids.test'
  const token2 = app.tokens.student(email2, 'Zoe')
  const b = (await get(token2)).body.adventure
  await setStored(email2, { 'adventure.date': daysAgo(9) })
  const back = (await get(token2)).body.adventure
  assert.equal(back.id, b.id)
  assert.equal(back.say.text, 'Your adventure waited for you.')
})

test('days learned this week: seven dots that only fill, a cheer at three, no other day named', async () => {
  const email = 'adv.week@kids.test'
  const token = app.tokens.student(email, 'Ivy')
  const r0 = (await get(token)).body.adventure.week
  assert.equal(r0.days.length, 7)
  assert.equal(r0.learned, 0)
  assert.equal(r0.celebrate, false)
  assert.equal(r0.line, null)
  assert.equal(r0.title.text, 'Days you learned this week')
  const monday = r0.days[0].date
  assert.equal(new Date(`${monday}T12:00:00Z`).getUTCDay(), 1, 'the week starts on Monday')
  assert.equal(r0.days.filter((d) => d.today).length, 1)
  // Every day has only these fields: nothing marks a day without learning.
  for (const d of r0.days) assert.deepEqual(Object.keys(d).sort(), ['date', 'learned', 'today'])

  const plus = (n) => new Date(new Date(`${monday}T12:00:00Z`).getTime() + n * DAY).toISOString().slice(0, 10)
  await app.db.main.collection('learnerdays').insertMany([
    { email, date: plus(0), answered: 4, sessions: 1, minutes: 5 },
    { email, date: plus(2), answered: 0, sessions: 1, minutes: 3 },
  ])
  // An older activity record counts too.
  await app.db.main.collection('studentactivities').insertOne({ email, date: new Date(`${plus(4)}T00:00:00Z`), totalSessions: 1, totalMinutes: 4, totalXP: 20, sessions: [] })
  const r1 = (await get(token)).body.adventure.week
  assert.equal(r1.learned, 3)
  assert.deepEqual(r1.days.filter((d) => d.learned).map((d) => d.date), [plus(0), plus(2), plus(4)])
  assert.equal(r1.celebrate, true)
  assert.equal(r1.line.text, 'Three learning days. Wonderful!')
  // A stop done today fills today's dot, even before the day's rollup arrives.
  const a = (await get(token)).body.adventure
  const r2 = (await stop(token, { id: a.id, stop: 'warmup' })).body.adventure.week
  assert.ok(r2.days.find((d) => d.today).learned)
  assert.ok(r2.learned >= r1.learned, 'a dot never empties')
})

test('the learner chooses the warm-up\'s subject; it is kept for the next day', async () => {
  const email = 'adv.subject@kids.test'
  const token = app.tokens.student(email, 'Ada')
  const warmup = (body) => app.call('POST', '/api/learn/adventure/warmup', { token, headers: UTC, body })
  const a = (await get(token, '?seed=fixed-9')).body.adventure
  assert.equal(a.stops[0].subject, 'maths')
  assert.deepEqual(a.stops[0].subjects, ['maths', 'science'], 'only subjects with something to play')
  assert.equal((await warmup({ id: a.id, subject: 'art' })).status, 400)
  assert.equal((await warmup({ id: 'aaaaaaaaaaaa', subject: 'science' })).status, 409)
  assert.equal((await warmup({ id: a.id, subject: 'english' })).status, 404)
  const b = (await warmup({ id: a.id, subject: 'science' })).body.adventure
  assert.equal(b.id, a.id)
  assert.equal(b.stops[0].subject, 'science')
  assert.match(b.stops[0].action.href, /^\/module\/read\/science\?/)
  assert.deepEqual(b.stops.slice(1), a.stops.slice(1), 'the other stops stay')
  for (const id of ['warmup', 'main', 'choice']) await stop(token, { id: a.id, stop: id })
  // A done warm-up is not made again.
  assert.equal((await warmup({ id: a.id, subject: 'maths' })).body.adventure.stops[0].subject, 'science')
  await warmup({ id: a.id, subject: 'science' })
  await setStored(email, { 'adventure.date': daysAgo(1) })
  const next = (await get(token, '?seed=fixed-10')).body.adventure
  assert.notEqual(next.id, a.id)
  assert.equal(next.stops[0].subject, 'science')
})
