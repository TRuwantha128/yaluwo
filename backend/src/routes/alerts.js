import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { limiter, parse } from '../middleware/http.js'
import { requireActive, requireAuth } from '../middleware/auth.js'
import { bad, conflict, notFound } from '../lib/errors.js'
import { colomboDate } from '../lib/time.js'
import { TRIP_ACCESS } from './pickups.js'

// "Tell me when a trip like this opens"
const r = Router()
const MOST = 5
const mine = async (id) => (await db('trip_alerts').where({ user_id: id }).orderBy('id', 'desc')).map((a) => ({ id: a.id, place: a.place, month: a.month, maxPrice: a.max_price, tag: a.tag, access: a.access, women: a.women, email: a.email, found: a.found }))

r.get('/me/alerts', requireAuth, async (req, res) => res.json({ alerts: await mine(req.user.id), most: MOST }))

r.post('/me/alerts', requireAuth, requireActive, limiter(30, 60), async (req, res) => {
  const b = parse(z.object({
    place: z.string().trim().max(80).optional(), lat: z.number().min(5.5).max(10.2).nullish(), lng: z.number().min(79.3).max(82.2).nullish(), month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
    maxPrice: z.coerce.number().min(500, 'At least Rs 500').max(1000000).optional(), tag: z.string().max(30).optional(), access: z.enum(TRIP_ACCESS).optional(), women: z.boolean().default(false), email: z.boolean().default(false),
  }), req.body)
  if (!b.place && !b.month && !b.maxPrice && !b.tag && !b.access && !b.women) throw bad('Choose at least a place, a month or a price.')
  if (b.month && b.month < colomboDate().slice(0, 7)) throw bad('This month is over.')
  const row = { place: b.place || null, lat: b.place ? b.lat ?? null : null, lng: b.place ? b.lng ?? null : null, month: b.month ?? null, max_price: b.maxPrice ?? null, tag: b.tag ?? null, access: b.access ?? null, women: b.women, email: b.email }
  await db.transaction(async (trx) => {
    await trx('users').where({ id: req.user.id }).forUpdate().first('id')
    const have = await trx('trip_alerts').where({ user_id: req.user.id })
    const same = have.find((a) => ['place', 'month', 'max_price', 'tag', 'access', 'women'].every((k) => String(a[k] ?? '').toLowerCase() === String(row[k] ?? '').toLowerCase()))
    if (same) return trx('trip_alerts').where({ id: same.id }).update({ email: b.email })
    if (have.length >= MOST) throw conflict(`You have ${MOST} alerts. Delete one first.`)
    return trx('trip_alerts').insert({ user_id: req.user.id, ...row })
  })
  res.status(201).json({ alerts: await mine(req.user.id), most: MOST })
})

r.delete('/me/alerts/:id', requireAuth, async (req, res) => {
  const n = /^\d{1,18}$/.test(req.params.id) ? await db('trip_alerts').where({ id: req.params.id, user_id: req.user.id }).del() : 0
  if (!n) throw notFound('This alert')
  res.json({ alerts: await mine(req.user.id), most: MOST })
})
export default r
