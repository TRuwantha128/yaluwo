import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { env } from '../config/env.js'
import { limiter, parse } from '../middleware/http.js'
import { requireActive, requireAuth } from '../middleware/auth.js'
import { bad, conflict, forbidden, notFound } from '../lib/errors.js'
import { maskContacts } from '../lib/mask.js'
import { randomToken, sha256 } from '../lib/crypto.js'
import { addHours, colomboDate, now } from '../lib/time.js'
import { systemMessage, tripThread } from '../services/chat.js'
import { activeMembers, history, notifyMembers, tripByCode } from '../services/trips.js'

// What a group does together: polls, the day plan, the link for family and "arrived safely"
const r = Router()
const json = (v, d) => (v == null ? d : typeof v === 'string' ? JSON.parse(v) : v)
const OVER = ['COMPLETED', 'CLOSED', 'CANCELLED']

async function insider(code, user, { organiser = false } = {}) {
  const trip = await tripByCode(code)
  const m = await db('trip_members').where({ trip_id: trip.id, user_id: user.id, status: 'APPROVED' }).first()
  if (!m && !(user.isAdmin && !organiser)) throw forbidden('Only people on this trip can do that.')
  if (organiser && m.role !== 'ORGANISER') throw forbidden('Only the organiser can do that.')
  return { trip, member: m }
}
const plain = (text, field) => {
  if (maskContacts(text).found) throw bad('Please leave out phone numbers, emails and links.', { fields: { [field]: 'No contact details' } })
  return text
}

// ---------- Polls ----------
async function pollsFor(trip, userId) {
  const polls = await db('trip_polls').where({ trip_id: trip.id }).orderBy('id', 'desc').limit(20)
  const votes = polls.length ? await db('trip_poll_votes').whereIn('poll_id', polls.map((p) => p.id)) : []
  return polls.map((p) => {
    const mine = votes.filter((v) => String(v.poll_id) === String(p.id))
    return {
      id: p.id, question: p.question, closesAt: p.closes_at, open: !p.closed_at && new Date(p.closes_at) > now(), votes: mine.length,
      myVote: mine.find((v) => String(v.user_id) === String(userId))?.option ?? null,
      options: json(p.options, []).map((text, i) => ({ text, votes: mine.filter((v) => v.option === i).length })),
    }
  })
}

r.get('/trips/:code/polls', requireAuth, async (req, res) => {
  const { trip } = await insider(req.params.code, req.user)
  res.json({ polls: await pollsFor(trip, req.user.id) })
})

r.post('/trips/:code/polls', requireAuth, requireActive, limiter(20, 60), async (req, res) => {
  const body = parse(z.object({ question: z.string().trim().min(5, 'Ask a full question').max(160), options: z.array(z.string().trim().min(1, 'Fill in every choice').max(80)).min(2, 'Give at least 2 choices').max(4), hours: z.coerce.number().int().min(1).max(168).default(24) }), req.body)
  const { trip } = await insider(req.params.code, req.user, { organiser: true })
  if (OVER.includes(trip.status)) throw conflict('This trip is over.')
  if (new Set(body.options.map((o) => o.toLowerCase())).size !== body.options.length) throw bad('Two choices are the same.')
  plain(`${body.question} ${body.options.join(' ')}`, 'question')
  await db.transaction(async (trx) => {
    await trx('trip_polls').insert({ trip_id: trip.id, created_by: req.user.id, question: body.question, options: JSON.stringify(body.options), closes_at: addHours(now(), body.hours) })
    const thread = await tripThread(trip.id, trx)
    if (thread) await systemMessage(thread.id, `New poll: ${body.question} Vote on the trip page.`, trx)
    await notifyMembers(trip.id, { type: 'POLL', title: `Vote: ${body.question}`, body: trip.title, link: `/trips/${trip.code}#polls` }, { except: req.user.id, trx })
  })
  res.status(201).json({ polls: await pollsFor(trip, req.user.id) })
})

async function pollOf(id, user, opts) {
  const poll = await db('trip_polls as p').join('trips as t', 't.id', 'p.trip_id').where('p.id', id).select('p.*', 't.code').first()
  if (!poll) throw notFound('This poll')
  return { poll, ...(await insider(poll.code, user, opts)) }
}
const pollId = (req) => parse(z.object({ id: z.coerce.number().int().positive() }), req.params).id

r.post('/polls/:id/vote', requireAuth, requireActive, async (req, res) => {
  const { option } = parse(z.object({ option: z.number().int().min(0).max(3) }), req.body)
  const { poll, trip, member } = await pollOf(pollId(req), req.user)
  if (!member) throw forbidden('Only people on this trip can vote.')
  if (poll.closed_at || new Date(poll.closes_at) <= now()) throw conflict('This poll is closed.')
  if (option >= json(poll.options, []).length) throw bad('Choose one of the answers.')
  await db('trip_poll_votes').insert({ poll_id: poll.id, user_id: req.user.id, option }).onConflict(['poll_id', 'user_id']).merge({ option })
  res.json({ polls: await pollsFor(trip, req.user.id) })
})

r.post('/polls/:id/close', requireAuth, async (req, res) => {
  const { poll, trip } = await pollOf(pollId(req), req.user, { organiser: true })
  await db('trip_polls').where({ id: poll.id }).whereNull('closed_at').update({ closed_at: now() })
  res.json({ polls: await pollsFor(trip, req.user.id) })
})

// ---------- Day plan: the times and choices the organiser changed (the website draws the rest from the route) ----------
const planSchema = z.object({
  start: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).default('08:30'),
  meals: z.object({ breakfast: z.boolean(), lunch: z.boolean(), dinner: z.boolean() }).default({ breakfast: true, lunch: true, dinner: true }),
  skip: z.array(z.string().max(60)).max(80).default([]),
  notes: z.record(z.string().regex(/^\d{1,2}$/), z.string().trim().max(300)).default({}),
  dry: z.record(z.string().regex(/^\d{1,2}$/), z.string().trim().min(2).max(80)).default({}), // the indoor place for a rainy day
})
r.put('/trips/:code/day-plan', requireAuth, requireActive, async (req, res) => {
  const body = parse(planSchema, req.body)
  const { trip } = await insider(req.params.code, req.user, { organiser: true })
  if (OVER.includes(trip.status)) throw conflict('This trip is over.')
  plain([...Object.values(body.notes), ...Object.values(body.dry)].join(' '), 'notes')
  await db('trips').where({ id: trip.id }).update({ day_plan: JSON.stringify(body) })
  res.json({ dayPlan: body })
})

// ---------- Arrived safely ----------
r.post('/trips/:code/arrived', requireAuth, async (req, res) => {
  const { trip, member } = await insider(req.params.code, req.user)
  const night = colomboDate()
  if (!member || trip.status !== 'ONGOING' || night < trip.start_date) throw conflict('This opens when the trip is on the road.')
  const [row] = await db('safe_arrivals').insert({ trip_id: trip.id, user_id: req.user.id, night }).onConflict(['trip_id', 'user_id', 'night']).ignore().returning('id')
  if (row) await history(trip.id, req.user.id, 'ARRIVED', `${req.user.full_name.split(' ')[0]} arrived safely`)
  res.json({ arrived: true, night })
})

// ---------- Family link: read-only, no login, ends with the trip ----------
r.post('/trips/:code/share', requireAuth, requireActive, limiter(20, 60), async (req, res) => {
  const { trip, member } = await insider(req.params.code, req.user)
  if (!member) throw forbidden()
  if (!['CONFIRMED', 'ONGOING'].includes(trip.status)) throw conflict('The family link opens when the trip is confirmed.')
  const token = randomToken(24)
  await db.transaction(async (trx) => {
    await trx('trip_shares').where({ trip_id: trip.id, user_id: req.user.id }).whereNull('revoked_at').update({ revoked_at: now() })
    await trx('trip_shares').insert({ trip_id: trip.id, user_id: req.user.id, token_hash: sha256(token) })
  })
  res.status(201).json({ link: `${env.appUrl}/follow/${token}` })
})
r.delete('/trips/:code/share', requireAuth, async (req, res) => {
  const { trip } = await insider(req.params.code, req.user)
  await db('trip_shares').where({ trip_id: trip.id, user_id: req.user.id }).whereNull('revoked_at').update({ revoked_at: now() })
  res.json({ ok: true })
})

r.get('/follow/:token', limiter(120), async (req, res) => {
  const share = await db('trip_shares').where({ token_hash: sha256(String(req.params.token)) }).whereNull('revoked_at').first()
  const trip = share && (await db('trips').where({ id: share.trip_id }).first())
  const person = share && (await db('trip_members as m').join('users as u', 'u.id', 'm.user_id').where({ 'm.trip_id': share.trip_id, 'm.user_id': share.user_id, 'm.status': 'APPROVED' }).select('u.full_name', 'm.checked_in_at').first())
  if (!trip || !person || !['CONFIRMED', 'ONGOING'].includes(trip.status)) throw notFound('This link has ended, or it')
  const ride = await db('bookings as b').join('vehicles as v', 'v.id', 'b.vehicle_id').join('users as u', 'u.id', 'b.partner_id').leftJoin('vehicle_types as vt', 'vt.id', 'v.type_id').where({ 'b.trip_id': trip.id, 'b.status': 'ACCEPTED' }).select('v.make', 'v.model', 'v.plate', 'vt.name_en as type', 'u.full_name as driver').first()
  const nights = await db('safe_arrivals').where({ trip_id: trip.id, user_id: share.user_id }).orderBy('night', 'desc')
  // Only this person's own news: nothing about the other travellers, no phone numbers, no money
  res.set('Cache-Control', 'no-store').json({
    person: person.full_name.split(' ')[0], checkedInAt: person.checked_in_at,
    title: trip.title, status: trip.status, startDate: trip.start_date, endDate: trip.end_date, dayPlan: json(trip.day_plan, null),
    stops: (await db('trip_stops').where({ trip_id: trip.id }).orderBy('position')).map((s) => ({ name: s.name, lat: Number(s.lat), lng: Number(s.lng), nights: s.nights, placeRef: s.place_ref })),
    legs: (await db('trip_legs').where({ trip_id: trip.id }).orderBy('position')).map((l) => ({ km: l.km, minutes: l.minutes })),
    vehicle: ride ? { name: `${ride.make} ${ride.model}`, type: ride.type, plate: ride.plate, driver: ride.driver.split(' ')[0] } : null,
    arrived: nights.map((n) => ({ night: n.night, at: n.created_at })),
  })
})

export default r

// Called at 11 pm (Sri Lanka time): who has not said they arrived?
export async function missingTonight(trip, night = colomboDate()) {
  const said = (await db('safe_arrivals').where({ trip_id: trip.id, night }).select('user_id')).map((x) => String(x.user_id))
  return (await activeMembers(trip.id)).filter((m) => !said.includes(String(m.user_id)))
}
