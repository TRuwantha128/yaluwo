import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { limiter, parse } from '../middleware/http.js'
import { requireActive, requireAuth } from '../middleware/auth.js'
import { conflict, forbidden } from '../lib/errors.js'
import { addDays, addHours, colomboDate, now } from '../lib/time.js'
import { notify } from '../services/notify.js'
import { emitToUser } from '../services/realtime.js'
import { setting } from '../services/settings.js'
import { activeMembers, checkStartDate, history, notifyMembers, tripDays } from '../services/trips.js'
import { wayStops } from '../services/wayside.js'
import { pickupsOf } from './pickups.js'
import { clean, insider } from './together.js'

// Before the van leaves: a date for everyone, the check the day before, seats, stops on the way
const r = Router()
const name = (m) => m.full_name.split(' ')[0]
const same = (a, b) => String(a) === String(b)
const list = (v) => (v == null ? [] : typeof v === 'string' ? JSON.parse(v) : v)
const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date')
const isLead = (trip, me) => same(trip.organiser_id, me)
const leadOnly = (trip, me) => { if (!isLead(trip, me)) throw forbidden('Only the organiser can do this.') }

// ---------- Find a date together (private trips) ----------
const WEEKS = 12
const choosing = (trip) => Boolean(trip.private) && !trip.deal_id && ['OPEN', 'FULL'].includes(trip.status)
const lengthOf = async (trip) => tripDays(await db('trip_stops').where({ trip_id: trip.id }).orderBy('position'))

// Every start day in the window: who is free on all days of the trip
export function bestDates({ from, to, length, answers }) {
  const out = []
  for (let d = from; addDays(d, length - 1) <= to; d = addDays(d, 1)) {
    const need = Array.from({ length }, (_, i) => addDays(d, i))
    const free = answers.filter((a) => need.every((x) => a.days.has(x)))
    if (free.length) out.push({ date: d, end: need.at(-1), free: free.length, missing: answers.filter((a) => !free.includes(a)).map((a) => a.name) })
  }
  return out.sort((a, b) => b.free - a.free || (a.date < b.date ? -1 : 1))
}
async function datesOf(trip, members, me) {
  if (!choosing(trip)) return { open: false }
  const from = addDays(colomboDate(), await setting('trips.min_days_ahead'))
  const to = addDays(from, WEEKS * 7 - 1)
  const length = await lengthOf(trip)
  const rows = (await db('trip_free_days').where({ trip_id: trip.id })).filter((x) => members.some((m) => same(m.user_id, x.user_id)))
  const answers = rows.map((x) => ({ id: String(x.user_id), name: name(members.find((m) => same(m.user_id, x.user_id))), days: new Set(list(x.days)) }))
  const count = {}
  for (const a of answers) for (const d of a.days) if (d >= from && d <= to) count[d] = (count[d] ?? 0) + 1
  const mine = answers.find((a) => a.id === String(me))
  return {
    open: true, from, to, length, lead: isLead(trip, me), date: trip.start_date, asked: Boolean(trip.dates_asked_at), people: members.length, count,
    mine: mine ? [...mine.days].filter((d) => d >= from && d <= to).sort() : null,
    waiting: members.filter((m) => !answers.some((a) => a.id === String(m.user_id))).map(name),
    best: answers.length > 1 ? bestDates({ from, to, length, answers }).slice(0, 4) : [],
  }
}
const datesFor = async (req) => { const x = await insider(req.params.code, req.user); return { ...x, send: async (trip = x.trip) => datesOf(trip, x.members, req.user.id) } }
r.get('/trips/:code/dates', requireAuth, async (req, res) => res.json(await (await datesFor(req)).send()))
r.put('/trips/:code/dates', requireAuth, requireActive, limiter(120, 60), async (req, res) => {
  const { days } = parse(z.object({ days: z.array(ymd).max(200) }), req.body)
  const { trip, send } = await datesFor(req)
  if (!choosing(trip)) throw conflict('The date of this trip is fixed now.')
  const row = { days: JSON.stringify([...new Set(days)].sort()) }
  await db('trip_free_days').insert({ trip_id: trip.id, user_id: req.user.id, ...row }).onConflict(['trip_id', 'user_id']).merge(row)
  res.json(await send())
})
r.post('/trips/:code/dates/ask', requireAuth, requireActive, limiter(6, 60), async (req, res) => {
  const { trip, members, send } = await datesFor(req)
  leadOnly(trip, req.user.id)
  if (!choosing(trip)) throw conflict('The date of this trip is fixed now.')
  const said = (await db('trip_free_days').where({ trip_id: trip.id }).pluck('user_id')).map(String)
  await notify(members.map((m) => m.user_id).filter((x) => !same(x, req.user.id) && !said.includes(String(x))), { type: 'DATES', title: `When are you free for ${trip.title}?`, body: 'Tap the days that are good for you.', link: `/trips/${trip.code}#dates` })
  await db('trips').where({ id: trip.id }).update({ dates_asked_at: now() })
  res.json(await send({ ...trip, dates_asked_at: now() }))
})
r.post('/trips/:code/dates/choose', requireAuth, requireActive, limiter(20, 60), async (req, res) => {
  const { date } = parse(z.object({ date: ymd }), req.body)
  const { trip, send } = await datesFor(req)
  leadOnly(trip, req.user.id)
  await checkStartDate(date)
  const end = addDays(date, (await lengthOf(trip)) - 1)
  // The status is part of the change: a group that was locked a moment ago keeps its date
  if (!choosing(trip) || !(await db('trips').where({ id: trip.id }).whereIn('status', ['OPEN', 'FULL']).update({ start_date: date, end_date: end, updated_at: now() }))) throw conflict('The date of this trip is fixed now.')
  if (date !== trip.start_date) {
    await history(trip.id, req.user.id, 'EDITED', `The trip starts on ${date}`)
    await notifyMembers(trip.id, { type: 'DATES', title: `${trip.title}: the new date is ${date}`, body: 'Look at the trip, and tell the organiser if it is not possible for you.', link: `/trips/${trip.code}` }, { except: req.user.id })
  }
  res.json(await send({ ...trip, start_date: date }))
})
export async function forgetFreeDays() {
  return db('trip_free_days').whereIn('trip_id', db('trips').whereNotIn('status', ['OPEN', 'FULL', 'UNDER_REVIEW']).select('id')).del()
}

// ---------- Ready? The day before ----------
const readyOpen = (trip) => (trip.status === 'CONFIRMED' && trip.start_date <= addDays(colomboDate(), 1)) || (trip.status === 'ONGOING' && trip.start_date === colomboDate())
const startFor = (trip, pickups, userId) => {
  const mine = pickups.find((p) => p.status === 'YES' && same(p.userId, userId))
  return mine ? { time: mine.at, place: mine.name, pickup: true } : { time: trip.start_time, place: trip.meet_place, pickup: false }
}
const pickupsWithIds = async (trip) => {
  const ids = Object.fromEntries((await db('trip_pickups').where({ trip_id: trip.id }).select('id', 'user_id')).map((p) => [String(p.id), p.user_id]))
  return (await pickupsOf(trip, null)).map((p) => ({ ...p, userId: ids[String(p.id)] }))
}
async function readyOf(trip, members, me) {
  if (!readyOpen(trip)) return { open: false }
  const rows = await db('trip_ready').where({ trip_id: trip.id })
  const of = (m) => rows.find((x) => same(x.user_id, m.user_id))
  const lead = isLead(trip, me)
  const mine = rows.find((x) => same(x.user_id, me))
  return {
    open: true, lead, date: trip.start_date, start: startFor(trip, await pickupsWithIds(trip), me), mine: mine ? { answer: mine.answer, note: mine.note ?? '' } : null,
    people: members.length, yes: members.filter((m) => of(m)?.answer === 'YES').length,
    // A problem is for the organiser, not for the whole group
    list: lead ? members.map((m) => ({ name: name(m), answer: of(m)?.answer ?? null, note: of(m)?.note ?? null })) : null,
  }
}
r.get('/trips/:code/ready', requireAuth, async (req, res) => {
  const { trip, members } = await insider(req.params.code, req.user)
  res.json(await readyOf(trip, members, req.user.id))
})
r.put('/trips/:code/ready', requireAuth, limiter(30, 60), async (req, res) => {
  const b = parse(z.object({ answer: z.enum(['YES', 'PROBLEM']), note: z.string().trim().max(160).default('') }), req.body)
  const { trip, members } = await insider(req.params.code, req.user)
  if (!readyOpen(trip)) throw conflict('This opens the day before the trip.')
  if (b.note) clean(b.note, 'note')
  const before = await db('trip_ready').where({ trip_id: trip.id, user_id: req.user.id }).first()
  const row = { answer: b.answer, note: b.answer === 'PROBLEM' ? b.note || null : null }
  await db('trip_ready').insert({ trip_id: trip.id, user_id: req.user.id, ...row }).onConflict(['trip_id', 'user_id']).merge(row)
  const view = await readyOf(trip, members, req.user.id)
  if (!isLead(trip, req.user.id)) {
    const link = `/trips/${trip.code}#ready`
    if (b.answer === 'PROBLEM') await notify(trip.organiser_id, { type: 'READY', title: `${req.user.full_name.split(' ')[0]} has a problem for tomorrow`, body: b.note || trip.title, link })
    else if (before?.answer !== 'YES' && view.yes === view.people) await notify(trip.organiser_id, { type: 'READY', title: 'Everyone is ready', body: trip.title, link })
  }
  res.json(view)
})
// 4 pm the day before: the question. 8 pm: once more, and the organiser hears who is missing.
export async function readyJob() {
  const hour = Number(addHours(now(), 5.5).toISOString().slice(11, 13))
  if (hour < 16) return 0
  const trips = await db('trips').where({ status: 'CONFIRMED', start_date: addDays(colomboDate(), 1) }).where((q) => q.whereNull('ready_asked_at').orWhereNull('ready_told_at'))
  let n = 0
  for (const trip of trips) {
    const link = `/trips/${trip.code}#ready`
    const members = await activeMembers(trip.id)
    if (!trip.ready_asked_at) {
      if (!(await db('trips').where({ id: trip.id }).whereNull('ready_asked_at').update({ ready_asked_at: now() }))) continue
      const pickups = await pickupsWithIds(trip)
      for (const m of members) {
        const s = startFor(trip, pickups, m.user_id)
        await notify(m.user_id, { type: 'READY', title: `Tomorrow: ${trip.title}. Are you ready?`, body: s.time && s.place ? `${s.time}, ${s.place}` : 'Say yes on the trip page.', link })
      }
      n++
      continue
    }
    // Asked late in the evening: give people an hour first
    if (hour < 20 || trip.ready_told_at || addHours(trip.ready_asked_at, 1) > now()) continue
    if (!(await db('trips').where({ id: trip.id }).whereNull('ready_told_at').update({ ready_told_at: now() }))) continue
    const said = (await db('trip_ready').where({ trip_id: trip.id }).pluck('user_id')).map(String)
    const quiet = members.filter((m) => !said.includes(String(m.user_id)))
    const others = quiet.filter((m) => !isLead(trip, m.user_id))
    await notify(quiet.map((m) => m.user_id), { type: 'READY', title: `You have not answered yet: ${trip.title}`, body: 'Are you ready for tomorrow?', link })
    if (others.length) await notify(trip.organiser_id, { type: 'READY', title: `No answer yet: ${others.map(name).join(', ')}`, body: trip.title, link })
    n++
  }
  return n
}

// ---------- Seats in the van ----------
const RIDING = ['BOOKING', 'PAYMENT_DUE', 'CONFIRMED', 'ONGOING']
const carsOf = (trip, trx = db) => trx('bookings as b').join('vehicles as v', 'v.id', 'b.vehicle_id').where({ 'b.trip_id': trip.id, 'b.kind': 'TRANSPORT', 'b.status': 'ACCEPTED' }).orderBy('b.id').select('b.id', 'v.make', 'v.model', 'v.seats')
async function seatsOf(trip, members, me) {
  const cars = RIDING.includes(trip.status) ? await carsOf(trip) : []
  if (!cars.length) return { open: false }
  const inGroup = (x) => members.some((m) => same(m.user_id, x.user_id))
  const who = (id) => name(members.find((m) => same(m.user_id, id)))
  const taken = (await db('trip_seats').where({ trip_id: trip.id }).whereIn('booking_id', cars.map((c) => c.id))).filter(inGroup)
  const asks = (await db('trip_front_asks').where({ trip_id: trip.id }).orderBy('created_at')).filter((x) => inGroup(x) && !taken.some((t) => t.seat === 1 && same(t.user_id, x.user_id)))
  return {
    open: true, me: String(me),
    cars: cars.map((c) => ({ id: String(c.id), name: `${c.make} ${c.model}`, seats: c.seats, taken: taken.filter((t) => same(t.booking_id, c.id)).map((t) => ({ seat: t.seat, id: String(t.user_id), name: who(t.user_id) })) })),
    asks: asks.map((x) => ({ id: String(x.user_id), name: who(x.user_id) })),
    without: members.filter((m) => !taken.some((t) => same(t.user_id, m.user_id))).map(name),
  }
}
const seatsFor = async (req) => {
  const x = await insider(req.params.code, req.user)
  if (!RIDING.includes(x.trip.status) && req.method !== 'GET') throw conflict('Seats open when a vehicle is booked.')
  return { ...x, done: async (res) => { for (const m of x.members) emitToUser(m.user_id, 'seats', { code: x.trip.code }); res.json(await seatsOf(x.trip, x.members, req.user.id)) } }
}
r.get('/trips/:code/seats', requireAuth, async (req, res) => {
  const { trip, members } = await seatsFor(req)
  res.json(await seatsOf(trip, members, req.user.id))
})
r.put('/trips/:code/seats', requireAuth, requireActive, limiter(60), async (req, res) => {
  const b = parse(z.object({ car: z.coerce.number().int().positive(), seat: z.coerce.number().int().min(1).max(80) }), req.body)
  const { trip, members, done } = await seatsFor(req)
  const car = (await carsOf(trip)).find((c) => same(c.id, b.car))
  if (!car || b.seat > car.seats) throw conflict('This seat is not in your vehicle.')
  // Someone who left the group no longer holds a seat
  await db('trip_seats').where({ trip_id: trip.id }).whereNotIn('user_id', members.map((m) => m.user_id)).del()
  try {
    const row = { booking_id: car.id, seat: b.seat }
    await db('trip_seats').insert({ trip_id: trip.id, user_id: req.user.id, ...row }).onConflict(['trip_id', 'user_id']).merge(row)
  } catch (e) {
    if (e.code === '23505') throw conflict('Someone was faster. Choose another seat.')
    throw e
  }
  await done(res)
})
r.delete('/trips/:code/seats', requireAuth, async (req, res) => {
  const { trip, done } = await seatsFor(req)
  await db('trip_seats').where({ trip_id: trip.id, user_id: req.user.id }).del()
  await done(res)
})
// "The road makes me feel sick": the group sees the question, and the person in front may say yes
r.post('/trips/:code/seats/front', requireAuth, requireActive, limiter(20, 60), async (req, res) => {
  const { ask } = parse(z.object({ ask: z.boolean() }), req.body)
  const { trip, members, done } = await seatsFor(req)
  const mine = { trip_id: trip.id, user_id: req.user.id }
  if (!ask) await db('trip_front_asks').where(mine).del()
  else {
    const fresh = await db('trip_front_asks').insert(mine).onConflict(['trip_id', 'user_id']).ignore().returning('user_id')
    const front = (await db('trip_seats').where({ trip_id: trip.id, seat: 1 }).pluck('user_id')).filter((id) => !same(id, req.user.id) && members.some((m) => same(m.user_id, id)))
    if (fresh.length && front.length) await notify(front, { type: 'SEAT', title: `${req.user.full_name.split(' ')[0]} asks for the front seat`, body: 'You can give your seat on the trip page.', link: `/trips/${trip.code}#seats` })
  }
  await done(res)
})
r.post('/trips/:code/seats/give', requireAuth, requireActive, limiter(20, 60), async (req, res) => {
  const { to } = parse(z.object({ to: z.coerce.string().max(20) }), req.body)
  const { trip, members, done } = await seatsFor(req)
  await db.transaction(async (trx) => {
    const rows = await trx('trip_seats').where({ trip_id: trip.id }).whereIn('user_id', [req.user.id, to]).forUpdate()
    const mine = rows.find((x) => same(x.user_id, req.user.id))
    const theirs = rows.find((x) => same(x.user_id, to))
    const asked = await trx('trip_front_asks').where({ trip_id: trip.id, user_id: to }).first()
    if (mine?.seat !== 1 || !asked || !members.some((m) => same(m.user_id, to))) throw conflict('This question is not open any more.')
    await trx('trip_seats').where({ trip_id: trip.id }).whereIn('user_id', [req.user.id, to]).del()
    await trx('trip_seats').insert([{ trip_id: trip.id, user_id: to, booking_id: mine.booking_id, seat: 1 }, ...(theirs ? [{ trip_id: trip.id, user_id: req.user.id, booking_id: theirs.booking_id, seat: theirs.seat }] : [])])
    await trx('trip_front_asks').where({ trip_id: trip.id, user_id: to }).del()
  })
  await notify(to, { type: 'SEAT', title: `${req.user.full_name.split(' ')[0]} gave you the front seat`, body: trip.title, link: `/trips/${trip.code}#seats` })
  await done(res)
})

// ---------- Toilets, fuel and tea on the road ----------
const wayStop = z.object({ name: z.string().trim().min(1).max(120), lat: z.coerce.number().min(5.5).max(10.2, 'Stops must be in Sri Lanka'), lng: z.coerce.number().min(79.3).max(82.2, 'Stops must be in Sri Lanka') })
r.post('/way-stops', limiter(30), async (req, res) => {
  const { stops } = parse(z.object({ stops: z.array(wayStop).min(2).max(20) }), req.body)
  res.json(await wayStops(stops))
})
export default r
