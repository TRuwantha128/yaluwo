import { Router } from 'express'
import { z } from 'zod'
import { limiter, parse } from '../middleware/http.js'
import { db } from '../db/knex.js'
import { requireActive, requireAuth } from '../middleware/auth.js'
import { conflict, forbidden } from '../lib/errors.js'
import { colomboDate, now } from '../lib/time.js'
import { activeMembers, tripByCode } from '../services/trips.js'
import { emitToUser } from '../services/realtime.js'

// The live trip map: a member chooses to show the group where they are, for a few hours.
// Positions are held only in the server's memory: never in the database, a backup or a log.
// A restart forgets them, and a phone that is still sharing sends its place again within a minute.
const r = Router()
const QUIET_MS = 15 * 60000 // no news for this long: the person leaves the map
const MAX_MS = 12 * 3600000
const trips = new Map() // trip id -> Map(user id -> { lat, lng, accuracy, at, until })

const isOpen = (trip) => trip.status === 'ONGOING' || (trip.status === 'CONFIRMED' && trip.start_date <= colomboDate())
// The group, and the booked driver, who can show the van but never sees where the travellers are
async function insider(code, user) {
  const trip = await tripByCode(code)
  const people = await activeMembers(trip.id)
  const ride = await db('bookings as b').join('users as u', 'u.id', 'b.partner_id').where({ 'b.trip_id': trip.id, 'b.kind': 'TRANSPORT', 'b.status': 'ACCEPTED' }).select('b.partner_id as user_id', 'u.full_name')
  const member = people.some((m) => String(m.user_id) === String(user.id))
  const drivers = ride.filter((d) => !people.some((m) => String(m.user_id) === String(d.user_id))).map((d) => ({ ...d, driver: true }))
  if (!member && !drivers.some((d) => String(d.user_id) === String(user.id))) throw forbidden('Only people on this trip can see the live map.')
  return { trip, people, member, all: [...people, ...drivers] }
}
function fresh(tripId) {
  const all = trips.get(String(tripId))
  if (!all) return new Map()
  const t = now().getTime()
  for (const [id, p] of all) if (p.until <= t || p.at < t - QUIET_MS) all.delete(id)
  if (!all.size) trips.delete(String(tripId))
  return all
}
const shape = (m, p) => ({ id: String(m.user_id), name: m.full_name.split(' ')[0], lat: p.lat, lng: p.lng, accuracy: p.accuracy, ...(m.driver && { driver: true }), at: new Date(p.at).toISOString() })
const tell = (people, data) => { for (const m of people) emitToUser(m.user_id, 'live', data) }

r.get('/trips/:code/live', requireAuth, async (req, res) => {
  const { trip, member, all: everyone } = await insider(req.params.code, req.user)
  const shown = member ? everyone : everyone.filter((m) => String(m.user_id) === String(req.user.id))
  const all = isOpen(trip) ? fresh(trip.id) : new Map()
  res.set('Cache-Control', 'no-store').json({ open: isOpen(trip), me: String(req.user.id), driver: !member, people: shown.filter((m) => all.has(String(m.user_id))).map((m) => shape(m, all.get(String(m.user_id)))) })
})

r.post('/trips/:code/live', requireAuth, requireActive, limiter(600, 60), async (req, res) => {
  const body = parse(z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), accuracy: z.number().min(0).max(100000).nullish(), until: z.coerce.date() }), req.body)
  const { trip, people, all } = await insider(req.params.code, req.user)
  if (!isOpen(trip)) {
    trips.delete(String(trip.id))
    throw conflict('The live map opens on the days of the trip.')
  }
  const t = now().getTime()
  if (body.until.getTime() <= t) throw conflict('The time you chose is over.')
  const key = String(trip.id)
  if (!trips.has(key)) trips.set(key, new Map())
  const p = { lat: body.lat, lng: body.lng, accuracy: body.accuracy == null ? null : Math.round(body.accuracy), at: t, until: Math.min(body.until.getTime(), t + MAX_MS) }
  trips.get(key).set(String(req.user.id), p)
  tell(people, { code: trip.code, person: shape(all.find((m) => String(m.user_id) === String(req.user.id)), p) })
  res.json({ ok: true })
})

r.delete('/trips/:code/live', requireAuth, async (req, res) => {
  const trip = await tripByCode(req.params.code)
  // Stopping always works, also for someone who has just left the trip
  if (trips.get(String(trip.id))?.delete(String(req.user.id))) tell(await activeMembers(trip.id), { code: trip.code, gone: String(req.user.id) })
  res.json({ ok: true })
})

// Trips that nobody opens any more must not keep an old position in memory
setInterval(() => { for (const id of [...trips.keys()]) fresh(id) }, 5 * 60000).unref()

export default r
