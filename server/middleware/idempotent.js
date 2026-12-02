// Exactly once for requests the app retries (SPD-006). A request carrying
// `clientId` (8–64 letters, digits, - or _) is handled the first time it arrives;
// a repeat for the same learner and route gets the first reply back instead of
// being counted again. While the first is still being handled a repeat gets 202
// { duplicate: true }, which the app treats as delivered. Without a clientId, or
// when the key store cannot be reached, the request is handled as before.
const IdempotencyKey = require('../models/IdempotencyKey')

const ID = /^[A-Za-z0-9_-]{8,64}$/
// The unique index on `key` is what makes a repeat fail to insert: wait for it once.
let ready = null
const indexReady = () => (ready ||= IdempotencyKey.init().catch(() => { ready = null }))

function idempotent(route) {
  return async (req, res, next) => {
    const id = req.body?.clientId
    if (typeof id !== 'string' || !ID.test(id)) return next()
    const who = String(req.user?.email || req.user?.uid || '').toLowerCase()
    if (!who) return next()
    const key = `${who}|${route}|${id}`
    try {
      await indexReady()
      await IdempotencyKey.create({ key, route })
    } catch (err) {
      if (err?.code !== 11000) return next()
      const prev = await IdempotencyKey.findOne({ key }).lean().catch(() => null)
      if (prev?.status === 'done') return res.status(prev.code).json(prev.body)
      return res.status(202).json({ success: true, duplicate: true })
    }
    const send = res.json.bind(res)
    res.json = (body) => {
      const code = res.statusCode || 200
      // A server error is not remembered, so the retry is handled again.
      if (code >= 500) IdempotencyKey.deleteOne({ key }).catch(() => {})
      else IdempotencyKey.updateOne({ key }, { $set: { status: 'done', code, body } }).catch(() => {})
      return send(body)
    }
    next()
  }
}

module.exports = { idempotent }
