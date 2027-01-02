import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { limiter, parse } from '../middleware/http.js'
import { requireActive, requireAuth } from '../middleware/auth.js'
import { bad, conflict, forbidden, notFound } from '../lib/errors.js'
import { countryZone, isAbroad } from '../lib/countries.js'
import { addDays, now } from '../lib/time.js'
import { airport, clockAt, findAirports, momentAt, shapeAirport } from '../services/airports.js'
import { history, notifyMembers, setStatus, tripByCode, tripToday } from '../services/trips.js'
import { notify } from '../services/notify.js'
import { insider } from './together.js'

// Flights of a trip. Yaluwo sells no tickets: the group agrees here, and everybody buys at the airline.
// What this part does is the time: nobody starts before they have landed, and nobody misses the flight home.
const r = Router()
const AFTER_LANDING = 90 // minutes for passport and bags
const BEFORE_FLIGHT = 180 // be at the airport this long before a flight to another country
const OPEN = ['OPEN', 'FULL', 'BOOKING', 'PAYMENT_DUE', 'CONFIRMED', 'ONGOING']
const same = (a, b) => String(a) === String(b)
const zoneOf = (trip) => countryZone(trip.country)
// When it really lands: the new time, if the plane is late
const landsAt = (x) => new Date(x.new_lands_at ?? x.lands_at)
const landsLocal = (x) => x.new_lands_local ?? x.lands_local
const startLocal = (trip) => `${String(trip.start_date).slice(0, 10)}T${trip.start_time ?? '09:00'}`

r.get('/airports', limiter(240), (req, res) => {
  const q = parse(z.object({ q: z.string().max(40).default(''), country: z.string().length(2).toUpperCase().optional() }), req.query)
  res.json({ airports: findAirports(q.q, { country: q.country }).map(({ rank: _rank, tz: _tz, ...a }) => a) })
})

// Everything about time in one place, so the page, the messages and the tests say the same
export function checkTimes({ trip, flights, flyers, members }) {
  const tz = zoneOf(trip)
  const start = momentAt(startLocal(trip), tz)
  const lastDay = String(trip.end_date).slice(0, 10)
  const nameOf = (id) => members.find((m) => same(m.user_id, id))?.full_name.split(' ')[0]
  const notes = []
  let ready = null
  let leave = null
  for (const f of flyers) {
    const x = flights.find((y) => same(y.id, f.flight_id))
    if (!x || !nameOf(f.user_id)) continue
    if (f.way === 'OUT') {
      const at = new Date(landsAt(x).getTime() + AFTER_LANDING * 60000)
      if (!ready || at > ready) ready = at
      if (at > start) notes.push({ kind: 'LATE', name: nameOf(f.user_id), lands: landsLocal(x) })
      else if (start - landsAt(x) > 24 * 36e5) notes.push({ kind: 'EARLY', name: nameOf(f.user_id), lands: landsLocal(x) })
    } else {
      const at = new Date(new Date(x.leaves_at).getTime() - BEFORE_FLIGHT * 60000)
      if (!leave || at < leave) leave = at
      const day = x.leaves_local.slice(0, 10)
      if (day < lastDay) notes.push({ kind: 'MISSES_END', name: nameOf(f.user_id), leaves: x.leaves_local })
      else if (day === lastDay) notes.push({ kind: 'LAST_DAY', name: nameOf(f.user_id), by: clockAt(at, tz).slice(11) })
    }
  }
  // The first quarter of an hour when everyone is out of the airport
  const quarter = ready && new Date(Math.ceil(ready.getTime() / 9e5) * 9e5)
  const suggest = quarter && quarter > start ? clockAt(quarter, tz) : null
  return { start: startLocal(trip), landsLocal: ready && clockAt(new Date(ready.getTime() - AFTER_LANDING * 60000), tz), readyLocal: quarter && clockAt(quarter, tz), suggest, airportBy: leave && clockAt(leave, tz), notes }
}

const shape = (x, people, me) => ({
  id: x.id, way: x.way, numbers: x.numbers, from: shapeAirport(x.from_air), to: shapeAirport(x.to_air), leaves: x.leaves_local, lands: x.lands_local, minutes: Math.round((new Date(x.lands_at) - new Date(x.leaves_at)) / 60000), price: x.price, test: Boolean(x.test), newLands: x.new_lands_local,
  mine: same(x.added_by, me), people: people.filter((p) => same(p.flight_id, x.id)).map((p) => ({ name: p.name, booked: p.state === 'BOOKED', test: p.state === 'TEST', me: same(p.user_id, me) })),
})
async function view(trip, members, me) {
  const flights = await db('trip_flights').where({ trip_id: trip.id }).orderBy('leaves_at')
  const flyers = (await db('trip_flyers').where({ trip_id: trip.id })).filter((f) => members.some((m) => same(m.user_id, f.user_id))).map((f) => ({ ...f, name: members.find((m) => same(m.user_id, f.user_id)).full_name.split(' ')[0] }))
  const need = (way) => members.filter((m) => !flyers.some((f) => f.way === way && same(f.user_id, m.user_id) && !['WANT', 'TEST'].includes(f.state))).map((m) => m.full_name.split(' ')[0])
  const mine = (way) => { const f = flyers.find((x) => x.way === way && same(x.user_id, me)); return f ? { flightId: f.flight_id, state: f.state } : null }
  return {
    abroad: isAbroad(trip), open: OPEN.includes(trip.status), lead: same(trip.organiser_id, me), status: trip.status,
    flights: flights.map((x) => shape(x, flyers, me)), mine: { OUT: mine('OUT'), HOME: mine('HOME') },
    missing: { OUT: need('OUT'), HOME: need('HOME') }, none: flyers.filter((f) => f.state === 'NONE').map((f) => ({ way: f.way, name: f.name })),
    times: checkTimes({ trip, flights, flyers, members }),
  }
}
const open = (trip) => { if (!OPEN.includes(trip.status)) throw conflict('The flights of this trip cannot change any more.') }
const reply = async (code, user, res, status = 200) => { const { trip, members } = await insider(code, user); res.status(status).json(await view(trip, members, user.id)) }

r.get('/trips/:code/flights', requireAuth, (req, res) => reply(req.params.code, req.user, res))

const local = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Choose a date and a time')
const flightBody = z.object({
  way: z.enum(['OUT', 'HOME']),
  numbers: z.string().trim().toUpperCase().max(40).regex(/^[A-Z0-9]{2} ?\d{1,4}[A-Z]?( ?, ?[A-Z0-9]{2} ?\d{1,4}[A-Z]?){0,3}$/, 'A flight number looks like UL 470'),
  from: z.string().length(3), to: z.string().length(3), leaves: local, lands: local, price: z.coerce.number().int().min(0).max(5e6).nullish(),
  booked: z.boolean().default(false),
})
r.post('/trips/:code/flights', requireAuth, requireActive, limiter(60, 60), async (req, res) => {
  const b = parse(flightBody, req.body)
  const { trip } = await insider(req.params.code, req.user)
  open(trip)
  const from = airport(b.from)
  const to = airport(b.to)
  if (!from || !to || from === to) throw bad('Choose the two airports from the list.', { fields: { from: 'Choose from the list' } })
  const leaves = momentAt(b.leaves, from.tz)
  const lands = momentAt(b.lands, to.tz)
  const hours = (lands - leaves) / 36e5
  if (hours <= 0.3) throw bad('The plane lands before it leaves. Check the dates: each time is the clock of its own airport.', { fields: { lands: 'Check the date' } })
  if (hours > 60) throw bad('This is longer than two and a half days. Check the dates.', { fields: { lands: 'Check the date' } })
  const near = b.way === 'OUT' ? b.lands.slice(0, 10) : b.leaves.slice(0, 10)
  if (near < addDays(String(trip.start_date).slice(0, 10), -30) || near > addDays(String(trip.end_date).slice(0, 10), 30)) throw bad('This flight is more than a month away from the trip. Check the year and the month.', { fields: { leaves: 'Check the date' } })
  await db.transaction(async (trx) => {
    const { n } = await trx('trip_flights').where({ trip_id: trip.id }).count({ n: '*' }).first()
    if (Number(n) >= 60) throw conflict('There are enough flights in the list. Take away old ones first.')
    const [id] = await trx('trip_flights').insert({ trip_id: trip.id, added_by: req.user.id, way: b.way, numbers: b.numbers.replace(/\s*,\s*/g, ', '), from_air: from.code, to_air: to.code, leaves_local: b.leaves, lands_local: b.lands, leaves_at: leaves, lands_at: lands, price: b.price || null })
    await trx('trip_flyers').insert({ trip_id: trip.id, user_id: req.user.id, way: b.way, flight_id: id, state: b.booked ? 'BOOKED' : 'WANT', created_at: now() }).onConflict(['trip_id', 'user_id', 'way']).merge()
    await notifyMembers(trip.id, { type: 'FLIGHT', title: `${req.user.full_name.split(' ')[0]} added a flight: ${from.city} to ${to.city}`, body: `${b.numbers} for ${trip.title}. Take the same one, or add yours.`, link: `/trips/${trip.code}#flights` }, { except: req.user.id, trx })
  })
  await maybeReady(trip.code)
  await reply(trip.code, req.user, res, 201)
})

// I want this flight, I bought it, I need none, or back to nothing
r.put('/trips/:code/flights/mine', requireAuth, requireActive, limiter(120, 60), async (req, res) => {
  const b = parse(z.object({ way: z.enum(['OUT', 'HOME']), state: z.enum(['WANT', 'BOOKED', 'NONE', 'OFF']), flightId: z.coerce.number().int().positive().nullish() }), req.body)
  const { trip } = await insider(req.params.code, req.user)
  open(trip)
  const key = { trip_id: trip.id, user_id: req.user.id, way: b.way }
  if (b.state === 'OFF') await db('trip_flyers').where(key).del()
  else {
    if (b.state !== 'NONE' && !(b.flightId && await db('trip_flights').where({ id: b.flightId, trip_id: trip.id, way: b.way, test: false }).first())) throw notFound('This flight')
    await db('trip_flyers').insert({ ...key, flight_id: b.state === 'NONE' ? null : b.flightId, state: b.state, created_at: now() }).onConflict(['trip_id', 'user_id', 'way']).merge()
  }
  await maybeReady(trip.code)
  await reply(trip.code, req.user, res)
})

r.delete('/trips/:code/flights/:id', requireAuth, async (req, res) => {
  const { trip } = await insider(req.params.code, req.user)
  open(trip)
  const id = parse(z.object({ id: z.coerce.number().int().positive() }), req.params).id
  const f = await db('trip_flights').where({ id, trip_id: trip.id }).first()
  if (!f) throw notFound('This flight')
  if (!same(f.added_by, req.user.id) && !same(trip.organiser_id, req.user.id)) throw forbidden('Only the person who added it can take it away.')
  if (await db('trip_flyers').where({ flight_id: id, state: 'BOOKED' }).whereNot('user_id', req.user.id).first()) throw conflict('Somebody has bought this flight. It stays in the list.')
  await db.transaction(async (trx) => {
    await trx('trip_flyers').where({ flight_id: id }).del()
    await trx('trip_flights').where({ id }).del()
  })
  await reply(trip.code, req.user, res)
})

// The plane is late, or the airline changed the time. Everybody hears it, and the driver too.
r.put('/trips/:code/flights/:id/late', requireAuth, requireActive, limiter(40, 60), async (req, res) => {
  const b = parse(z.object({ lands: local.nullable() }), req.body)
  const { trip, members } = await insider(req.params.code, req.user)
  open(trip)
  const id = parse(z.object({ id: z.coerce.number().int().positive() }), req.params).id
  const f = await db('trip_flights').where({ id, trip_id: trip.id }).first()
  if (!f) throw notFound('This flight')
  const on = await db('trip_flyers').where({ flight_id: id, user_id: req.user.id }).first()
  if (!on && !same(f.added_by, req.user.id) && !same(trip.organiser_id, req.user.id)) throw forbidden('Only people on this flight can change its time.')
  const to = airport(f.to_air)
  const lands = b.lands && momentAt(b.lands, to.tz)
  if (lands) {
    if (lands - new Date(f.leaves_at) < 20 * 60000) throw bad('The plane lands before it leaves. Check the dates: each time is the clock of its own airport.', { fields: { lands: 'Check the date' } })
    if (Math.abs(lands - new Date(f.lands_at)) > 3 * 864e5) throw bad('This is more than three days from the old time. Add it as a new flight.', { fields: { lands: 'Check the date' } })
  }
  const back = !lands || lands.getTime() === new Date(f.lands_at).getTime()
  if (back ? !f.new_lands_at : landsLocal(f) === b.lands) return reply(trip.code, req.user, res)
  await db('trip_flights').where({ id }).update({ new_lands_local: back ? null : b.lands, new_lands_at: back ? null : lands, late_by: back ? null : req.user.id })
  const { times } = await view(trip, members, req.user.id)
  const when = (back ? f.lands_local : b.lands).slice(11)
  const late = !back && lands > new Date(f.lands_at)
  const title = back ? `${f.numbers} is on time again: it lands at ${when}` : late ? `${f.numbers} is late: it lands at ${when}` : `${f.numbers} has a new time: it lands at ${when}`
  // For the way home nobody waits at an airport
  const body = f.way === 'OUT' && times.suggest ? `Everyone is out of the airport at about ${times.suggest.slice(11)}. Wait for the organiser to change the start.` : trip.title
  await history(trip.id, req.user.id, 'FLIGHT_TIME', title)
  await notifyMembers(trip.id, { type: 'FLIGHT', title, body, link: `/trips/${trip.code}#flights` }, { except: req.user.id })
  if (f.way === 'OUT') {
    const drivers = await db('bookings').where({ trip_id: trip.id, status: 'ACCEPTED', kind: 'TRANSPORT' }).pluck('partner_id')
    if (drivers.length) await notify(drivers, { type: 'FLIGHT', title, body: trip.title, link: `/trips/${trip.code}` })
  }
  await reply(trip.code, req.user, res)
})

// The organiser moves the start to after the last landing, with one press
r.post('/trips/:code/flights/start', requireAuth, requireActive, async (req, res) => {
  const { trip, members } = await insider(req.params.code, req.user)
  if (!same(trip.organiser_id, req.user.id)) throw forbidden('Only the organiser can do this.')
  // On the first day the status is On the trip from midnight; the meeting can still move until it is over
  const firstDay = trip.status === 'ONGOING' && String(trip.start_date).slice(0, 10) === tripToday(trip)
  if (!firstDay && !['OPEN', 'FULL', 'BOOKING', 'PAYMENT_DUE', 'CONFIRMED'].includes(trip.status)) throw conflict('The trip has started already.')
  const { times } = await view(trip, members, req.user.id)
  if (!times.suggest) throw conflict('The start is already after every landing.')
  const [day, time] = times.suggest.split('T')
  if (day !== String(trip.start_date).slice(0, 10)) throw conflict('Somebody lands on a later day. Talk in the group: change the flight, or that person joins on the way.')
  await db('trips').where({ id: trip.id }).update({ start_time: time, meet_place: trip.meet_place ?? 'Airport, arrivals hall', updated_at: now() })
  await history(trip.id, req.user.id, 'START_TIME', `The trip starts at ${time}, after everyone has landed`)
  await notifyMembers(trip.id, { type: 'MEETING', title: `${trip.title} starts at ${time}`, body: 'This is after everyone has landed.', link: `/trips/${trip.code}#meeting` }, { except: req.user.id })
  const drivers = await db('bookings').where({ trip_id: trip.id, status: 'ACCEPTED', kind: 'TRANSPORT' }).pluck('partner_id')
  if (drivers.length) await notify(drivers, { type: 'MEETING', title: `${trip.title} starts at ${time}`, body: 'This is after everyone has landed.', link: `/trips/${trip.code}` })
  await reply(trip.code, req.user, res)
})

// A trip in another country is confirmed when everybody has the way there. The organiser can also say so.
export async function maybeReady(code, { force = false, actorId = null } = {}) {
  return db.transaction(async (trx) => {
    const trip = await tripByCode(code, trx, { lock: true })
    if (!isAbroad(trip) || trip.status !== 'BOOKING') return false
    const members = await trx('trip_members').where({ trip_id: trip.id, status: 'APPROVED' })
    const sure = await trx('trip_flyers').where({ trip_id: trip.id, way: 'OUT' }).whereIn('state', ['BOOKED', 'NONE'])
    if (!force && !members.every((m) => sure.some((f) => same(f.user_id, m.user_id)))) return false
    await setStatus(trip, 'CONFIRMED', { trx, actorId, text: force ? 'The organiser confirmed the trip.' : 'Everybody has the way there. The trip is confirmed!', extra: { confirmed_at: now() } })
    await notifyMembers(trip.id, { type: 'CONFIRMED', title: `${trip.title} is confirmed`, body: 'Check your passport, the visa and your travel insurance now.', link: `/trips/${trip.code}#flights` }, { email: true, trx })
    return true
  })
}
r.post('/trips/:code/flights/confirm', requireAuth, requireActive, async (req, res) => {
  const { trip } = await insider(req.params.code, req.user)
  if (!same(trip.organiser_id, req.user.id)) throw forbidden('Only the organiser can do this.')
  if (!isAbroad(trip) || trip.status !== 'BOOKING') throw conflict('This trip cannot be confirmed now.')
  await maybeReady(trip.code, { force: true, actorId: req.user.id })
  await reply(trip.code, req.user, res)
})
export default r
