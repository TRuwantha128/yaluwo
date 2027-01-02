import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { env } from '../config/env.js'
import { hmac, safeEqual } from '../lib/crypto.js'
import { limiter, parse } from '../middleware/http.js'
import { requireActive, requireAuth } from '../middleware/auth.js'
import { bad, conflict, notFound } from '../lib/errors.js'
import { addDays, now } from '../lib/time.js'
import { airport, momentAt, shapeAirport } from '../services/airports.js'
import * as testair from '../services/testair.js'
import { insider } from './together.js'

// Tickets inside Yaluwo. Today the only seller is "Test Air": no money moves and no seat is booked, and every
// answer says test: true. To sell real tickets, write a service with the same search() and book() for the seller,
// put it here instead, and connect a real payment before book(). HANDOVER.md says what else it needs.
const r = Router()
const seller = testair
const INFO = testair.TEST_AIR
const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date')
const json = (v) => (typeof v === 'string' ? JSON.parse(v) : v)
// The price a person saw is the price they get: the offer goes to the page signed, and comes back with the order
const HOLD = 40 * 60000
const seal = (offer) => { const text = Buffer.from(JSON.stringify({ ...offer, until: Date.now() + HOLD })).toString('base64url'); return `${text}.${hmac(env.fileSecret, `offer:${text}`)}` }
function unseal(token) {
  const [text, sig] = String(token).split('.')
  if (!text || !sig || !safeEqual(hmac(env.fileSecret, `offer:${text}`), sig)) throw bad('Search again: this offer is not valid.')
  const { until, ...offer } = JSON.parse(Buffer.from(text, 'base64url').toString())
  if (until < Date.now()) throw conflict('This price is too old. Search again.')
  return offer
}
const show = (f) => ({ ...f, from: shapeAirport(f.from), to: shapeAirport(f.to), via: f.via && shapeAirport(f.via) })

// A website that takes real money must not show an airline that does not exist
const testIsOver = () => { if (INFO.test && env.payhere.mode === 'live') throw conflict('Test tickets are switched off, because this website takes real money.') }
r.get('/tickets/offers', limiter(120), async (req, res) => {
  testIsOver()
  const q = parse(z.object({ from: z.string().length(3).toUpperCase(), to: z.string().length(3).toUpperCase(), date: ymd }), req.query)
  if (!airport(q.from) || !airport(q.to) || q.from === q.to) throw bad('Choose the two airports from the list.')
  const today = now().toISOString().slice(0, 10)
  if (q.date < today || q.date > addDays(today, 360)) throw bad('Choose a day in the next year.', { fields: { date: 'Choose a day in the next year' } })
  const list = (await seller.search(q)).filter((f) => momentAt(f.leaves, airport(f.from).tz) > new Date(now().getTime() + 3 * 36e5))
  res.json({ ...INFO, bag: seller.BAG, offers: list.map((f) => ({ ...show(f), token: seal(f) })) })
})

const shape = (t, code = null) => ({ ref: t.ref, test: t.seller === 'TEST', airline: INFO.airline, flights: json(t.flights).map(show), passengers: json(t.passengers), bags: t.bags, total: t.total, status: t.status, at: t.created_at, trip: code })
const mine = (user) => db('tickets as k').leftJoin('trips as t', 't.id', 'k.trip_id').where('k.user_id', user.id).select('k.*', 't.code')
r.get('/tickets', requireAuth, async (req, res) => res.json({ tickets: (await mine(req.user).orderBy('k.id', 'desc').limit(30)).map((t) => shape(t, t.code)) }))
const find = async (ref, user) => { const t = await mine(user).where('k.ref', String(ref).toUpperCase()).first(); if (!t) throw notFound('This ticket'); return t }
r.get('/tickets/:ref', requireAuth, async (req, res) => { const t = await find(req.params.ref, req.user); res.json(shape(t, t.code)) })

// As in the passport: Latin letters, because airlines print nothing else
const name = (text) => z.string().trim().min(1, text).max(40).regex(/^[A-Za-z][A-Za-z' -]*$/, 'Use the letters of the passport: A to Z')
r.post('/tickets', requireAuth, requireActive, limiter(30, 60), async (req, res) => {
  testIsOver()
  const b = parse(z.object({ out: z.string().max(2000), home: z.string().max(2000).nullish(), passengers: z.array(z.object({ first: name('Write the first name'), last: name('Write the family name') })).min(1).max(9), bags: z.coerce.number().int().min(0).max(18).default(0), trip: z.string().max(20).nullish() }), req.body)
  const flights = [unseal(b.out), ...(b.home ? [unseal(b.home)] : [])]
  const at = (f, k) => momentAt(f[k], airport(k === 'leaves' ? f.from : f.to).tz)
  if (flights[1] && at(flights[1], 'leaves') - at(flights[0], 'lands') < 60 * 60000) throw bad('The flight home leaves before you land. Choose a later one.')
  if (b.bags > b.passengers.length * 2) throw bad('Two bags for one person is the most.')
  const trip = b.trip ? (await insider(b.trip, req.user)).trip : null
  const total = flights.reduce((s, f) => s + f.price * b.passengers.length + seller.BAG * b.bags, 0)
  const { ref } = await seller.book({ flights, passengers: b.passengers })
  await db.transaction(async (trx) => {
    const [id] = await trx('tickets').insert({ ref, user_id: req.user.id, trip_id: trip?.id ?? null, seller: INFO.code, flights: JSON.stringify(flights), passengers: JSON.stringify(b.passengers), bags: b.bags, total, created_at: now() })
    if (trip) await intoTrip(trx, trip, req.user.id, id, flights)
  })
  const t = await find(ref, req.user)
  res.status(201).json(shape(t, t.code))
})
// The flights also appear in the trip, marked as a test. They never count as a real ticket.
async function intoTrip(trx, trip, userId, ticketId, flights) {
  const first = String(trip.start_date).slice(0, 10)
  const last = String(trip.end_date).slice(0, 10)
  for (const [i, f] of flights.entries()) {
    const way = i ? 'HOME' : 'OUT'
    const day = (i ? f.leaves : f.lands).slice(0, 10)
    if (!['OPEN', 'FULL', 'BOOKING', 'PAYMENT_DUE', 'CONFIRMED'].includes(trip.status) || day < addDays(first, -30) || day > addDays(last, 30)) continue
    const [id] = await trx('trip_flights').insert({ trip_id: trip.id, added_by: userId, way, numbers: f.numbers, from_air: f.from, to_air: f.to, leaves_local: f.leaves, lands_local: f.lands, leaves_at: momentAt(f.leaves, airport(f.from).tz), lands_at: momentAt(f.lands, airport(f.to).tz), price: f.price, test: INFO.test, ticket_id: ticketId })
    const have = await trx('trip_flyers').where({ trip_id: trip.id, user_id: userId, way }).first()
    if (have?.state === 'BOOKED') continue // a real ticket stays
    await trx('trip_flyers').insert({ trip_id: trip.id, user_id: userId, way, flight_id: id, state: INFO.test ? 'TEST' : 'BOOKED', created_at: now() }).onConflict(['trip_id', 'user_id', 'way']).merge()
  }
}
r.delete('/tickets/:ref', requireAuth, async (req, res) => {
  const t = await find(req.params.ref, req.user)
  if (t.status === 'CANCELLED') throw conflict('This ticket is cancelled already.')
  await db.transaction(async (trx) => {
    const ids = await trx('trip_flights').where({ ticket_id: t.id }).pluck('id')
    await trx('trip_flyers').whereIn('flight_id', ids).del()
    await trx('trip_flights').whereIn('id', ids).del()
    await trx('tickets').where({ id: t.id }).update({ status: 'CANCELLED' })
  })
  res.json(shape({ ...t, status: 'CANCELLED' }, t.code))
})
export default r
