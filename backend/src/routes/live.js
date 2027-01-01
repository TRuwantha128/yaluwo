import { Router } from 'express'
import { z } from 'zod'
import { limiter, parse } from '../middleware/http.js'
import { db } from '../db/knex.js'
import { requireActive, requireAuth } from '../middleware/auth.js'
import { conflict, forbidden } from '../lib/errors.js'
import { isAbroad } from '../lib/countries.js'
import { colomboDate, now } from '../lib/time.js'
import { activeMembers, tripByCode } from '../services/trips.js'
import { emitToUser } from '../services/realtime.js'
import { adminIds, notify, pingAdmins } from '../services/notify.js'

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
// The law: 70 km/h for cars and vans outside towns, 100 on the expressway. We cannot see which road it is, so the
// group is warned only above every limit. Between the two the map shows the number.
const ROAD_LIMIT = 70
const TOO_FAST = 105 // 100 and a little for the measurement
const QUIET = 15 * 60000
const fastNow = (p) => p.kmh > ROAD_LIMIT + 10 && Date.now() - p.at < 60000
const lastWarning = async (tripId) => { const w = await db('speed_warnings').where({ trip_id: tripId }).orderBy('id', 'desc').first(); return w ? { kmh: w.kmh, at: w.created_at } : null }
async function tooFast(trip, people, all, kmh) {
  const fresh = await db.transaction(async (trx) => {
    await trx('trips').where({ id: trip.id }).forUpdate().first('id') // four phones in one van: one warning
    const last = await trx('speed_warnings').where({ trip_id: trip.id }).orderBy('id', 'desc').first()
    if (last && now().getTime() - new Date(last.created_at).getTime() < QUIET) return null
    await trx('speed_warnings').insert({ trip_id: trip.id, kmh, created_at: now() })
    return Number((await trx('speed_warnings').where({ trip_id: trip.id }).count({ n: '*' }).first()).n)
  })
  if (!fresh) return
  await notify(all.map((m) => m.user_id), { type: 'SPEED', title: `Too fast: ${kmh} km/h`, body: 'A phone in the group measured it. Ask the driver to slow down. If you do not feel safe, ask to stop, or press SOS.', link: `/trips/${trip.code}#live` })
  // It happened again: people at Yaluwo look at it. A phone is a hint, not a proof.
  if (fresh >= 2) {
    await notify(await adminIds(), { type: 'SPEED', title: `Speed warning ${fresh} on ${trip.code}: ${kmh} km/h`, body: 'Measured by a phone in the group. Call the group or the driver.', link: `/admin/trips/${trip.code}`, email: true })
    pingAdmins('speed')
  }
}
const shape = (m, p) => ({ id: String(m.user_id), name: m.full_name.split(' ')[0], lat: p.lat, lng: p.lng, accuracy: p.accuracy, ...(fastNow(p) && { kmh: p.kmh }), ...(m.driver && { driver: true }), at: new Date(p.at).toISOString() })
const tell = (people, data) => { for (const m of people) emitToUser(m.user_id, 'live', data) }

r.get('/trips/:code/live', requireAuth, async (req, res) => {
  const { trip, member, all: everyone } = await insider(req.params.code, req.user)
  const shown = member ? everyone : everyone.filter((m) => String(m.user_id) === String(req.user.id))
  const all = isOpen(trip) ? fresh(trip.id) : new Map()
  res.set('Cache-Control', 'no-store').json({ open: isOpen(trip), me: String(req.user.id), driver: !member, speed: { limit: TOO_FAST, road: ROAD_LIMIT, last: await lastWarning(trip.id) }, people: shown.filter((m) => all.has(String(m.user_id))).map((m) => shape(m, all.get(String(m.user_id)))) })
})

r.post('/trips/:code/live', requireAuth, requireActive, limiter(600, 60), async (req, res) => {
  const body = parse(z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), accuracy: z.number().min(0).max(100000).nullish(), kmh: z.number().min(0).max(400).nullish(), until: z.coerce.date() }), req.body)
  const { trip, people, all } = await insider(req.params.code, req.user)
  if (!isOpen(trip)) {
    trips.delete(String(trip.id))
    throw conflict('The live map opens on the days of the trip.')
  }
  const t = now().getTime()
  if (body.until.getTime() <= t) throw conflict('The time you chose is over.')
  const key = String(trip.id)
  if (!trips.has(key)) trips.set(key, new Map())
  const p = { lat: body.lat, lng: body.lng, accuracy: body.accuracy == null ? null : Math.round(body.accuracy), at: t, until: Math.min(body.until.getTime(), t + MAX_MS), kmh: !isAbroad(trip) && body.accuracy != null && body.accuracy <= 60 ? /* our limits; abroad it can be a train */ Math.round(body.kmh ?? 0) : 0 }
  const before = trips.get(key).get(String(req.user.id))
  trips.get(key).set(String(req.user.id), p)
  tell(people, { code: trip.code, person: shape(all.find((m) => String(m.user_id) === String(req.user.id)), p) })
  // Two measurements one after the other: a single jump of the signal is not speed
  if (p.kmh > TOO_FAST && before?.kmh > TOO_FAST && t - before.at < 120000) await tooFast(trip, people, all, Math.min(p.kmh, before.kmh))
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
