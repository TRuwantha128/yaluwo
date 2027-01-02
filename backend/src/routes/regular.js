import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { limiter, parse } from '../middleware/http.js'
import { optionalAuth, requireActive, requireAuth } from '../middleware/auth.js'
import { forbidden, notFound } from '../lib/errors.js'
import { colomboDate } from '../lib/time.js'
import { firstDealDay } from '../services/deals.js'
import { repeatDate } from '../services/repeats.js'
import { tripCard } from './trips.js'

// Trips and vans that go again and again, so that people can plan on them: /regular
const r = Router()
const same = (a, b) => String(a) === String(b)
const open = (q) => q.where({ private: false, hidden: false }).whereNull('campus').whereNull('circle_id')

async function datesOf(x) {
  const today = colomboDate()
  const made = await open(db('trips').where((w) => w.where({ repeat_id: x.id }).orWhere({ id: x.trip_id }))).whereIn('status', ['OPEN', 'FULL']).where('start_date', '>=', today).orderBy('start_date').limit(6).select('*')
  const later = x.active ? Array.from({ length: x.times - x.made }, (_, i) => repeatDate(x.first_date, x.every, x.made + i)).filter((d) => d > today).slice(0, 3) : []
  return { made, later }
}
r.get('/regular', optionalAuth, async (req, res) => {
  const rows = await db('trip_repeats as x').join('users as u', 'u.id', 'x.user_id').where('u.status', 'ACTIVE').orderBy('x.id', 'desc').limit(120).select('x.*')
  const fan = req.user ? (await db('repeat_fans').where({ user_id: req.user.id }).pluck('repeat_id')).map(String) : []
  const trips = []
  for (const x of rows) {
    const { made, later } = await datesOf(x)
    if (!made.length) continue // nothing to join yet
    const card = await tripCard(made[0], { viewer: req.user })
    trips.push({
      id: x.id, every: x.every, title: card.title, stops: card.stops, km: card.km, price: card.price, startTime: card.startTime, organiser: card.organiser, womenOnly: card.womenOnly, mine: same(x.user_id, req.user?.id), fan: fan.includes(String(x.id)), later,
      dates: await Promise.all(made.map(async (t) => { const { n } = await db('trip_members').where({ trip_id: t.id, status: 'APPROVED' }).count({ n: '*' }).first(); return { code: t.code, date: String(t.start_date).slice(0, 10), seatsLeft: Math.max(0, t.seats - Number(n)) } })),
    })
    if (trips.length === 40) break
  }
  const deals = await db('van_deals as d').join('vehicles as v', 'v.id', 'd.vehicle_id').join('vehicle_types as vt', 'vt.id', 'v.type_id').join('users as u', 'u.id', 'd.driver_id')
    .whereNotNull('d.run').where({ 'd.status': 'OPEN', 'v.status': 'APPROVED', 'u.status': 'ACTIVE' }).where('d.date', '>=', await firstDealDay()).orderBy('d.date').limit(300).select('d.*', 'v.seats', 'vt.name_en as type', 'u.full_name')
  const vans = {}
  for (const d of deals) (vans[d.run] ??= { id: d.run, from: d.from_name, to: d.to_name, time: d.time, price: d.price, seats: d.seats, type: d.type, driver: { id: d.driver_id, firstName: d.full_name.split(' ')[0] }, dates: [] }).dates.push(String(d.date).slice(0, 10))
  res.json({ trips, vans: Object.values(vans) })
})

const idOf = (req) => parse(z.object({ id: z.coerce.number().int().positive() }), { id: req.params.id }).id
r.post('/regular/:id/follow', requireAuth, requireActive, limiter(60, 60), async (req, res) => {
  const x = await db('trip_repeats').where({ id: idOf(req) }).first()
  const made = x && (await datesOf(x)).made
  if (!made?.length) throw notFound('This trip')
  const rule = made[0].gender_rule
  if (rule !== 'MIXED' && req.user.gender !== (rule === 'WOMEN' ? 'FEMALE' : 'MALE')) throw forbidden(`This is a ${rule === 'WOMEN' ? 'women' : 'men'}-only trip.`)
  if (await db('blocks').where({ user_id: x.user_id, blocked_user_id: req.user.id }).orWhere({ user_id: req.user.id, blocked_user_id: x.user_id }).first()) throw notFound('This trip')
  await db('repeat_fans').insert({ repeat_id: x.id, user_id: req.user.id }).onConflict(['repeat_id', 'user_id']).ignore()
  res.json({ fan: true })
})
r.delete('/regular/:id/follow', requireAuth, async (req, res) => {
  await db('repeat_fans').where({ repeat_id: idOf(req), user_id: req.user.id }).del()
  res.json({ fan: false })
})
export default r
