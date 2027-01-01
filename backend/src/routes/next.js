import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { env } from '../config/env.js'
import { limiter, parse } from '../middleware/http.js'
import { requireActive, requireAuth, requireVerified } from '../middleware/auth.js'
import { bad, conflict, forbidden, notFound } from '../lib/errors.js'
import { hmac } from '../lib/crypto.js'
import { addDays, colomboDate, now } from '../lib/time.js'
import { setting } from '../services/settings.js'
import { tripByCode, tripDays } from '../services/trips.js'
import { CAMPUSES, CAMPUS_MONTHS, campusName, campusOfEmail } from '../services/campus.js'
import { helpNear } from '../services/help.js'
import { STEP_DAYS, repeatDate, runRepeat } from '../services/repeats.js'
import { checkCode, sendCode } from './auth.js'

// First steps, help near me, student groups and trips that repeat
const r = Router()

// ---------- First steps of a new traveller ----------
r.get('/me/first-steps', requireAuth, async (req, res) => {
  const id = req.user.id
  const waiting = await db('verifications').where({ user_id: id, status: 'PENDING' }).whereIn('type', ['NIC', 'PASSPORT']).first('id')
  const trip = await db('trip_members').where({ user_id: id }).whereIn('status', ['REQUESTED', 'APPROVED']).first('id')
  const friend = await db('invites_used').where({ invited_by: id }).first('user_id')
  res.json({ email: Boolean(req.user.email_verified_at), id: req.user.id_verified_at ? 'DONE' : waiting ? 'WAITING' : 'TODO', trip: Boolean(trip), friend: Boolean(friend) })
})

// ---------- Travel stamps ----------
// The places of every finished trip on which the person checked in. The website works out the districts.
r.get('/me/stamps', requireAuth, async (req, res) => {
  const trips = await db('trip_members as m').join('trips as t', 't.id', 'm.trip_id')
    .where('m.user_id', req.user.id).where('m.status', 'APPROVED').where('t.country', 'LK').whereNotNull('m.checked_in_at').whereIn('t.status', ['COMPLETED', 'CLOSED'])
    .orderBy('t.start_date').select('t.id', 't.code', 't.title', 't.start_date')
  const stops = await db('trip_stops').whereIn('trip_id', trips.map((t) => t.id)).orderBy('position')
  res.json({ trips: trips.map((t) => ({ code: t.code, title: t.title, date: t.start_date, stops: stops.filter((s) => String(s.trip_id) === String(t.id)).map((s) => ({ name: s.name, lat: Number(s.lat), lng: Number(s.lng), placeRef: s.place_ref })) })) })
})

// ---------- Help near me ----------
// POST, so that a person's place is never part of an address that a server writes down
r.post('/help-near', limiter(60), async (req, res) => {
  const at = parse(z.object({ lat: z.coerce.number().min(5.5).max(10.2, 'This place is not in Sri Lanka'), lng: z.coerce.number().min(79.3).max(82.2, 'This place is not in Sri Lanka') }), req.body)
  res.json(await helpNear(at))
})

// ---------- Student groups ----------
const mark = (email) => hmac(env.jwtSecret, `campus:${email}`)
const uniEmail = z.string().trim().toLowerCase().email('Enter a valid email address').max(190)
async function mine(userId) {
  const m = await db('campus_members').where({ user_id: userId }).first()
  return { mine: m ? { id: m.campus, name: campusName(m.campus), until: m.until, expired: new Date(m.until) <= now() } : null, campuses: CAMPUSES.map(([id, name]) => ({ id, name })) }
}
function uniOf(email) {
  const campus = campusOfEmail(email)
  if (!campus) throw bad('This is not an email address of a university on our list. Use the address that your university gave you.', { fields: { email: 'Not a university address' } })
  return campus
}
async function freeMark(email, userId) {
  const other = await db('campus_members').where({ email_mark: mark(email) }).whereNot('user_id', userId).first()
  if (other) throw conflict('Another account already uses this university email.')
}
r.get('/me/campus', requireAuth, async (req, res) => res.json(await mine(req.user.id)))
r.post('/me/campus/send', requireAuth, requireActive, limiter(10), async (req, res) => {
  const { email } = parse(z.object({ email: uniEmail }), req.body)
  const campus = uniOf(email)
  await freeMark(email, req.user.id)
  res.json({ campus: campusName(campus), ...(await sendCode({ channel: 'EMAIL', target: email, purpose: 'CAMPUS' })) })
})
r.post('/me/campus/verify', requireAuth, requireActive, limiter(20), async (req, res) => {
  const { email, code } = parse(z.object({ email: uniEmail, code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code') }), req.body)
  const campus = uniOf(email)
  await freeMark(email, req.user.id)
  await checkCode({ target: email, purpose: 'CAMPUS', code })
  const until = new Date(now())
  until.setMonth(until.getMonth() + CAMPUS_MONTHS)
  await db('campus_members').insert({ user_id: req.user.id, campus, email_mark: mark(email), until }).onConflict('user_id').merge(['campus', 'email_mark', 'until'])
  res.json(await mine(req.user.id))
})
r.delete('/me/campus', requireAuth, async (req, res) => {
  await db('campus_members').where({ user_id: req.user.id }).del()
  res.json(await mine(req.user.id))
})

// ---------- Trips that repeat ----------
const MAX_REPEATS = 3
async function view(trip) {
  const x = await db('trip_repeats').where({ trip_id: trip.id }).orderBy('id', 'desc').first()
  if (!x) return { repeat: null }
  const made = await db('trips').where({ repeat_id: x.id }).select('code', 'start_date', 'status')
  const dates = Array.from({ length: x.times }, (_, n) => repeatDate(x.first_date, x.every, n)).map((date) => {
    const t = made.find((m) => String(m.start_date).slice(0, 10) === date)
    return { date, code: t?.code ?? null, status: t?.status ?? null }
  })
  return { repeat: { id: x.id, every: x.every, active: x.active, stopped: x.stopped, dates: x.active ? dates : dates.filter((d) => d.code) } }
}
async function own(req) {
  const trip = await tripByCode(req.params.code)
  if (String(trip.organiser_id) !== String(req.user.id)) throw forbidden('Only the organiser can do this.')
  return trip
}
r.get('/trips/:code/repeat', requireAuth, async (req, res) => res.json(await view(await own(req))))
r.post('/trips/:code/repeat', requireAuth, requireActive, requireVerified, limiter(20, 60), async (req, res) => {
  const b = parse(z.object({ every: z.enum(['WEEK', 'TWO_WEEKS', 'MONTH']), times: z.coerce.number().int().min(1).max(12) }), req.body)
  const trip = await own(req)
  if (['DRAFT', 'UNDER_REVIEW', 'CANCELLED'].includes(trip.status)) throw conflict('Publish this trip first. Then it can repeat.')
  if (trip.country !== 'LK') throw conflict('Only trips in Sri Lanka can repeat by themselves.')
  if (trip.deal_id) throw conflict('A trip in an empty van happens only once.')
  const stops = await db('trip_stops').where({ trip_id: trip.id })
  if (tripDays(stops) > STEP_DAYS[b.every]) throw conflict('This trip is longer than the time between two starts. Choose a longer time.')
  if (await db('trip_repeats').where({ active: true }).where((q) => q.where({ trip_id: trip.id }).orWhere('id', trip.repeat_id ?? 0)).first()) throw conflict('This trip already repeats.')
  const { n } = await db('trip_repeats').where({ user_id: req.user.id, active: true }).count({ n: '*' }).first()
  if (Number(n) >= MAX_REPEATS) throw conflict(`You can repeat ${MAX_REPEATS} trips at the same time.`)
  // The first new date that leaves enough time to find people
  const soonest = addDays(colomboDate(), (await setting('trips.min_days_ahead')) + 2)
  let k = 1
  while (repeatDate(trip.start_date, b.every, k) < soonest) k++
  const [made] = await db('trip_repeats').insert({ user_id: req.user.id, trip_id: trip.id, every: b.every, first_date: repeatDate(trip.start_date, b.every, k), times: b.times }).returning('id')
  await runRepeat(made?.id ?? made)
  res.status(201).json(await view(trip))
})
r.delete('/repeats/:id', requireAuth, async (req, res) => {
  const { id } = parse(z.object({ id: z.coerce.number().int().positive() }), { id: req.params.id })
  const x = await db('trip_repeats').where({ id, user_id: req.user.id }).first()
  if (!x) throw notFound('This')
  await db('trip_repeats').where({ id }).update({ active: false })
  res.json(await view(await db('trips').where({ id: x.trip_id }).first()))
})

export default r
