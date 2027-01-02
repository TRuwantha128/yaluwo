import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { limiter, parse } from '../middleware/http.js'
import { requireActive, requireAuth } from '../middleware/auth.js'
import { bad, conflict, forbidden, notFound } from '../lib/errors.js'
import { isAbroad } from '../lib/countries.js'
import { daysBetween, colomboDate, now } from '../lib/time.js'
import { notify } from '../services/notify.js'
import { activeMembers, notifyMembers } from '../services/trips.js'
import { clean, insider } from './together.js'

// Trips to other countries: is everyone ready to fly, which hotel, and what it costs. No money moves here.
const r = Router()
const same = (a, b) => String(a) === String(b)
const json = (v) => (typeof v === 'string' ? JSON.parse(v) : v)
const first = (m) => m.full_name.split(' ')[0]
const OPEN = ['OPEN', 'FULL', 'BOOKING', 'CONFIRMED', 'ONGOING']
async function awayTrip(req) {
  const x = await insider(req.params.code, req.user)
  if (!isAbroad(x.trip)) throw conflict('This part is for trips to other countries.')
  return x
}
const mustBeOpen = (trip) => { if (!OPEN.includes(trip.status)) throw conflict('This trip is over.') }

/* Ready to fly ------------------------------------------------------------ */
// Only ticks. No number and no photo of a passport or visa is asked for or kept.
export const THINGS = ['passport', 'visa', 'insurance', 'ticket']
export async function flyReady(trip, members) {
  const rows = await db('trip_fly_ready').where({ trip_id: trip.id })
  const sure = await db('trip_flyers').where({ trip_id: trip.id, way: 'OUT' }).whereIn('state', ['BOOKED', 'NONE'])
  return members.map((m) => {
    const x = rows.find((y) => same(y.user_id, m.user_id))
    const has = { passport: Boolean(x?.passport), visa: Boolean(x?.visa), insurance: Boolean(x?.insurance), ticket: sure.some((f) => same(f.user_id, m.user_id)) }
    return { userId: m.user_id, name: first(m), ...has, left: THINGS.filter((k) => !has[k]) }
  })
}
async function readyView(trip, members, me) {
  const list = await flyReady(trip, members)
  const lead = same(trip.organiser_id, me)
  const my = list.find((x) => same(x.userId, me))
  return { open: OPEN.includes(trip.status), lead, mine: { passport: my.passport, visa: my.visa, insurance: my.insurance, ticket: my.ticket }, ready: list.filter((x) => !x.left.length).length, people: list.length, ...(lead && { list: list.map(({ name, left, userId }) => ({ name, left, me: same(userId, me) })) }) }
}
r.get('/trips/:code/fly-ready', requireAuth, async (req, res) => { const { trip, members } = await awayTrip(req); res.json(await readyView(trip, members, req.user.id)) })
r.put('/trips/:code/fly-ready', requireAuth, requireActive, limiter(120, 60), async (req, res) => {
  const b = parse(z.object({ passport: z.boolean(), visa: z.boolean(), insurance: z.boolean() }).partial(), req.body)
  const { trip, members } = await awayTrip(req)
  mustBeOpen(trip)
  if (Object.keys(b).length) await db('trip_fly_ready').insert({ trip_id: trip.id, user_id: req.user.id, ...b, created_at: now() }).onConflict(['trip_id', 'user_id']).merge(Object.keys(b))
  res.json(await readyView(trip, members, req.user.id))
})
// Called every minute: 30, 14, 7 and 3 days before the start, only to people who still miss something
export async function flyReadyJob() {
  const today = colomboDate()
  const trips = await db('trips').whereNot({ country: 'LK' }).whereIn('status', ['BOOKING', 'CONFIRMED']).where('start_date', '>', today)
  let n = 0
  for (const trip of trips) {
    const days = daysBetween(today, String(trip.start_date).slice(0, 10))
    const sent = json(trip.reminders_sent) ?? []
    // After a long sleep of the server only the newest reminder goes out
    const due = [30, 14, 7, 3].filter((d) => days <= d && !sent.includes(`fly-${d}`))
    if (!due.length) continue
    await db('trips').where({ id: trip.id }).update({ reminders_sent: JSON.stringify([...sent, ...due.map((d) => `fly-${d}`)]) })
    for (const x of await flyReady(trip, await activeMembers(trip.id))) {
      if (!x.left.length) continue
      await notify(x.userId, { type: 'FLY_READY', title: `${trip.title} starts in ${days} days. Are you ready to fly?`, body: 'Look at the list: passport, visa, insurance and ticket.', link: `/trips/${trip.code}#before`, email: days <= 14 })
      n++
    }
  }
  return n
}

/* Hotels ------------------------------------------------------------------ */
const sleeps = (stops) => stops.filter((s) => Number(s.nights) > 0)
async function hotelView(trip, members, me) {
  const stops = sleeps(await db('trip_stops').where({ trip_id: trip.id }).orderBy('position'))
  const rows = await db('trip_hotels').where({ trip_id: trip.id }).orderBy('id')
  const people = (await db('trip_hotel_people').whereIn('hotel_id', rows.map((x) => x.id))).map((p) => ({ ...p, m: members.find((m) => same(m.user_id, p.user_id)) })).filter((p) => p.m)
  const hotels = rows.map((x) => {
    const mine = people.filter((p) => same(p.hotel_id, x.id))
    return { id: x.id, stop: x.stop, name: x.name, url: x.url, price: x.price, by: same(x.added_by, me), likes: mine.length, mine: mine.find((p) => same(p.user_id, me))?.state ?? null, people: mine.map((p) => ({ name: first(p.m), booked: p.state === 'BOOKED' })) }
  })
  return { open: OPEN.includes(trip.status), lead: same(trip.organiser_id, me), people: members.length, stops: stops.map((s) => ({ name: s.name, nights: Number(s.nights), without: members.filter((m) => !people.some((p) => p.state === 'BOOKED' && same(p.user_id, m.user_id) && rows.some((x) => same(x.id, p.hotel_id) && x.stop === s.name))).map(first) })), hotels }
}
r.get('/trips/:code/hotels', requireAuth, async (req, res) => { const { trip, members } = await awayTrip(req); res.json(await hotelView(trip, members, req.user.id)) })
const link = z.string().trim().max(600).refine((u) => { try { const x = new URL(u); return x.protocol === 'https:' && x.hostname.includes('.') && !x.username } catch { return false } }, 'Copy the whole link. It starts with https://')
r.post('/trips/:code/hotels', requireAuth, requireActive, limiter(40, 60), async (req, res) => {
  const b = parse(z.object({ stop: z.string().max(120), name: z.string().trim().min(2, 'Write the name of the hotel').max(120), url: link.nullish().or(z.literal('').transform(() => null)), price: z.coerce.number().int().min(0).max(5e6).nullish() }), req.body)
  const { trip, members } = await awayTrip(req)
  mustBeOpen(trip)
  clean(b.name, 'name')
  if (!sleeps(await db('trip_stops').where({ trip_id: trip.id })).some((s) => s.name === b.stop)) throw bad('Choose a place where the group stays at night.')
  const { n } = await db('trip_hotels').where({ trip_id: trip.id }).count({ n: '*' }).first()
  if (Number(n) >= 40) throw conflict('There are enough hotels in the list. Take away old ones first.')
  await db.transaction(async (trx) => {
    const [id] = await trx('trip_hotels').insert({ trip_id: trip.id, added_by: req.user.id, stop: b.stop, name: b.name, url: b.url ?? null, price: b.price || null })
    await trx('trip_hotel_people').insert({ hotel_id: id, user_id: req.user.id, state: 'LIKE' })
    await notifyMembers(trip.id, { type: 'HOTEL', title: `${first(req.user)} found a hotel in ${b.stop}`, body: `${b.name}. Do you like it?`, link: `/trips/${trip.code}#hotels` }, { except: req.user.id, trx })
  })
  res.status(201).json(await hotelView(trip, members, req.user.id))
})
const idOf = (req) => parse(z.object({ id: z.coerce.number().int().positive() }), req.params).id
r.put('/trips/:code/hotels/:id', requireAuth, requireActive, limiter(200, 60), async (req, res) => {
  const { state } = parse(z.object({ state: z.enum(['LIKE', 'BOOKED', 'OFF']) }), req.body)
  const { trip, members } = await awayTrip(req)
  mustBeOpen(trip)
  const h = await db('trip_hotels').where({ id: idOf(req), trip_id: trip.id }).first()
  if (!h) throw notFound('This hotel')
  const key = { hotel_id: h.id, user_id: req.user.id }
  if (state === 'OFF') await db('trip_hotel_people').where(key).del()
  else await db.transaction(async (trx) => {
    // One bed for one night: a booking somewhere else at this stop becomes a like again
    if (state === 'BOOKED') await trx('trip_hotel_people').where({ user_id: req.user.id, state: 'BOOKED' }).whereIn('hotel_id', trx('trip_hotels').where({ trip_id: trip.id, stop: h.stop }).select('id')).update({ state: 'LIKE' })
    await trx('trip_hotel_people').insert({ ...key, state }).onConflict(['hotel_id', 'user_id']).merge()
  })
  res.json(await hotelView(trip, members, req.user.id))
})
r.delete('/trips/:code/hotels/:id', requireAuth, async (req, res) => {
  const { trip, members } = await awayTrip(req)
  mustBeOpen(trip)
  const h = await db('trip_hotels').where({ id: idOf(req), trip_id: trip.id }).first()
  if (!h) throw notFound('This hotel')
  if (!same(h.added_by, req.user.id) && !same(trip.organiser_id, req.user.id)) throw forbidden('Only the person who added it can take it away.')
  if (await db('trip_hotel_people').where({ hotel_id: h.id, state: 'BOOKED' }).whereNot('user_id', req.user.id).first()) throw conflict('Somebody has booked this hotel. It stays in the list.')
  await db('trip_hotels').where({ id: h.id }).del()
  res.json(await hotelView(trip, members, req.user.id))
})

/* What it costs ----------------------------------------------------------- */
// Flight and hotel come from the lists above. Food, transport and the rest are what the group thinks, for one person.
async function costView(trip, members, me) {
  const flights = await db('trip_flights').where({ trip_id: trip.id, test: false }).whereNotNull('price')
  const flyers = await db('trip_flyers').where({ trip_id: trip.id, user_id: me })
  const way = (w) => {
    const my = flyers.find((f) => f.way === w)
    if (my?.state === 'NONE') return { price: 0, how: 'NONE' }
    const own = my && flights.find((f) => same(f.id, my.flight_id))
    if (own) return { price: own.price, how: 'MINE' }
    const low = flights.filter((f) => f.way === w).sort((a, b) => a.price - b.price)[0]
    return low ? { price: low.price, how: 'LOWEST' } : { price: null, how: null }
  }
  const h = await hotelView(trip, members, me)
  const stays = h.stops.map((s) => {
    const list = h.hotels.filter((x) => x.stop === s.name && x.price)
    const best = list.find((x) => x.mine === 'BOOKED') ?? [...list].sort((a, b) => b.likes - a.likes || a.price - b.price)[0]
    return { stop: s.name, nights: s.nights, price: best?.price ?? null, hotel: best?.name ?? null }
  })
  const set = json(trip.away_costs) ?? {}
  const days = daysBetween(String(trip.start_date).slice(0, 10), String(trip.end_date).slice(0, 10)) + 1
  return { open: OPEN.includes(trip.status), days, out: way('OUT'), home: way('HOME'), stays, food: set.food ?? null, transport: set.transport ?? null, other: set.other ?? null }
}
r.get('/trips/:code/costs', requireAuth, async (req, res) => { const { trip, members } = await awayTrip(req); res.json(await costView(trip, members, req.user.id)) })
const amount = z.coerce.number().int().min(0).max(5e6).nullable()
r.put('/trips/:code/costs', requireAuth, requireActive, limiter(60, 60), async (req, res) => {
  const b = parse(z.object({ food: amount, transport: amount, other: amount }), req.body)
  const { trip, members } = await awayTrip(req)
  mustBeOpen(trip)
  await db('trips').where({ id: trip.id }).update({ away_costs: JSON.stringify(b), updated_at: now() })
  res.json(await costView({ ...trip, away_costs: b }, members, req.user.id))
})
export default r
