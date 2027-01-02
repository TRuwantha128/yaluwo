import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { limiter, parse } from '../middleware/http.js'
import { optionalAuth, requireActive, requireAuth } from '../middleware/auth.js'
import { bad, conflict, notFound } from '../lib/errors.js'
import { addDays, colomboDate, now } from '../lib/time.js'
import { airport, clockAt, findAirports, momentAt } from '../services/airports.js'
import { wayMatches } from '../services/arrivals.js'
import { activeMembers } from '../services/trips.js'
import { setting } from '../services/settings.js'
import { createDraft } from './trips.js'

// "Share a van from the airport": people who land at about the same time and go the same way.
// The shared van itself is an ordinary Sri Lankan trip, with our checked drivers, seats and payments.
const r = Router()
const TZ = 'Asia/Colombo'
const AFTER = 90 // minutes from landing to the van
const WAIT = 3.5 * 36e5 // nobody wants to wait longer than this for the others
const same = (a, b) => String(a) === String(b)
const body = z.object({
  airport: z.string().length(3).toUpperCase(), lands: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Choose a date and a time'),
  flightNo: z.string().trim().toUpperCase().max(10).regex(/^([A-Z0-9]{2} ?\d{1,4}[A-Z]?)?$/, 'A flight number looks like UL 470').default(''),
  place: z.object({ name: z.string().trim().min(2).max(120), lat: z.number().min(5.5).max(10.2, 'This place is not in Sri Lanka'), lng: z.number().min(79.3).max(82.2, 'This place is not in Sri Lanka'), ref: z.string().max(60).nullish() }),
  people: z.coerce.number().int().min(1).max(12).default(1),
})

// Open vans from this airport that leave after this landing and pass this place
async function rides(a, me) {
  const from = clockAt(new Date(a.lands_at), TZ)
  const day = from.slice(0, 10)
  const trips = await db('trips as t').join('trip_stops as s', (j) => j.on('s.trip_id', 't.id').andOn('s.position', db.raw('0'))).where('s.place_ref', `air:${a.airport}`)
    .where({ 't.status': 'OPEN', 't.hidden': false, 't.private': false }).whereNull('t.campus').whereNull('t.circle_id').whereIn('t.start_date', [day, addDays(day, 1)]).select('t.*').limit(40)
  const out = []
  for (const t of trips) {
    const leaves = momentAt(`${String(t.start_date).slice(0, 10)}T${t.start_time ?? '09:00'}`, TZ)
    const wait = leaves - new Date(a.lands_at)
    if (wait < 45 * 60000 || wait > WAIT + AFTER * 60000) continue
    const stops = (await db('trip_stops').where({ trip_id: t.id }).orderBy('position')).map((s) => ({ name: s.name, lat: Number(s.lat), lng: Number(s.lng) }))
    const members = await activeMembers(t.id)
    if (t.seats - members.length < 1 || members.some((m) => same(m.user_id, me))) continue
    if (t.gender_rule !== 'MIXED') { const u = await db('users').where({ id: me }).first('gender'); if (u.gender !== { WOMEN: 'FEMALE', MEN: 'MALE' }[t.gender_rule]) continue }
    if (!stops.slice(1).some((s) => wayMatches(stops[0], { lat: Number(a.lat), lng: Number(a.lng) }, s))) continue
    out.push({ code: t.code, title: t.title, leaves: `${String(t.start_date).slice(0, 10)}T${t.start_time}`, waitMinutes: Math.round(wait / 60000), route: stops.map((s) => s.name), seatsLeft: t.seats - members.length, price: t.price_estimate })
  }
  return out.sort((x, y) => x.waitMinutes - y.waitMinutes)
}
// Others who land near this time and have no van yet. Only a number and times: nobody's name or flight.
async function others(a) {
  const at = new Date(a.lands_at)
  const rows = await db('airport_arrivals').where({ airport: a.airport }).whereNull('trip_id').whereNot('user_id', a.user_id).where('lands_at', '>=', new Date(at - WAIT)).where('lands_at', '<=', new Date(at.getTime() + WAIT))
  const air = airport(a.airport)
  return rows.filter((x) => wayMatches(air, { lat: Number(a.lat), lng: Number(a.lng) }, { lat: Number(x.lat), lng: Number(x.lng) })).map((x) => ({ lands: clockAt(x.lands_at, TZ).slice(11), people: x.people, to: x.place_name }))
}
async function shape(a, me) {
  const trip = a.trip_id && await db('trips').where({ id: a.trip_id }).first('code', 'status', 'title')
  return { id: a.id, airport: a.airport, lands: clockAt(a.lands_at, TZ), flightNo: a.flight_no, place: { name: a.place_name, ref: a.place_ref, lat: Number(a.lat), lng: Number(a.lng) }, people: a.people, trip: trip && trip.status !== 'CANCELLED' ? { code: trip.code, title: trip.title, status: trip.status } : null, rides: await rides(a, me), others: await others(a) }
}
const mine = async (me) => Promise.all((await db('airport_arrivals').where({ user_id: me }).where('lands_at', '>', now()).orderBy('lands_at').limit(5)).map((a) => shape(a, me)))

r.get('/airport-van', optionalAuth, async (req, res) => {
  const min = await setting('trips.min_days_ahead')
  res.json({ airports: findAirports('', { country: 'LK' }).filter((a) => ['CMB', 'HRI', 'JAF', 'RML'].includes(a.code)).map(({ code, city, name }) => ({ code, city, name })), minDays: min, arrivals: req.user ? await mine(req.user.id) : [] })
})
r.post('/airport-van', requireAuth, requireActive, limiter(30, 60), async (req, res) => {
  const b = parse(body, req.body)
  const air = airport(b.airport)
  if (air?.country !== 'LK') throw bad('Choose an airport in Sri Lanka.', { fields: { airport: 'Choose from the list' } })
  const lands = momentAt(b.lands, TZ)
  if (lands <= now()) throw bad('This time is over already. Check the date.', { fields: { lands: 'Check the date' } })
  if (b.lands.slice(0, 10) > addDays(colomboDate(), 365)) throw bad('This is more than a year away. Check the date.', { fields: { lands: 'Check the date' } })
  const { n } = await db('airport_arrivals').where({ user_id: req.user.id }).where('lands_at', '>', now()).count({ n: '*' }).first()
  if (Number(n) >= 5) throw conflict('You have five arrivals already. Take one away first.')
  await db('airport_arrivals').insert({ user_id: req.user.id, airport: air.code, lands_at: lands, flight_no: b.flightNo || null, place_name: b.place.name, place_ref: b.place.ref ?? null, lat: b.place.lat, lng: b.place.lng, people: b.people })
    .onConflict(['user_id', 'lands_at']).merge(['airport', 'flight_no', 'place_name', 'place_ref', 'lat', 'lng', 'people'])
  res.status(201).json({ arrivals: await mine(req.user.id) })
})
const own = async (req) => {
  const a = await db('airport_arrivals').where({ id: parse(z.object({ id: z.coerce.number().int().positive() }), req.params).id, user_id: req.user.id }).first()
  if (!a) throw notFound('This arrival')
  return a
}
r.delete('/airport-van/:id', requireAuth, async (req, res) => {
  await db('airport_arrivals').where({ id: (await own(req)).id }).del()
  res.json({ arrivals: await mine(req.user.id) })
})
// Nobody fits yet: start a van. A draft trip, which the page then publishes like every trip.
r.post('/airport-van/:id/van', requireAuth, requireActive, limiter(10, 60), async (req, res) => {
  const a = await own(req)
  if (a.trip_id) throw conflict('You have a van for this landing already.')
  const min = await setting('trips.min_days_ahead')
  const leaves = clockAt(new Date(Math.ceil((new Date(a.lands_at).getTime() + AFTER * 60000) / 9e5) * 9e5), TZ)
  if (leaves.slice(0, 10) < addDays(colomboDate(), min)) throw conflict(`A shared van needs at least ${min} days, so that others can join and a driver can say yes.`)
  const air = airport(a.airport)
  const b = parse(z.object({ seats: z.coerce.number().int().min(2).max(14).default(4) }), req.body)
  const code = await db.transaction(async (trx) => {
    const c = await createDraft(trx, req.user, {
      country: 'LK', title: `${air.city} airport to ${a.place_name}`.slice(0, 70), description: 'A shared van from the airport. Wait for the others in the arrivals hall.', startDate: leaves.slice(0, 10), seats: Math.max(b.seats, a.people + 1), genderRule: 'MIXED', flexible: false, childrenWelcome: true, tags: [], access: [], private: false, campusOnly: false,
      stops: [{ name: `${air.city} airport`, lat: air.lat, lng: air.lng, nights: 0, placeRef: `air:${air.code}` }, { name: a.place_name, lat: Number(a.lat), lng: Number(a.lng), nights: 0, placeRef: a.place_ref }],
    }, { start_time: leaves.slice(11), meet_place: 'Airport, arrivals hall' })
    const t = await trx('trips').where({ code: c }).first('id')
    await trx('airport_arrivals').where({ id: a.id }).update({ trip_id: t.id })
    return c
  })
  res.status(201).json({ code })
})
export default r
