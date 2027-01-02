import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { limiter, parse } from '../middleware/http.js'
import { requireActive, requireAuth, requireRole } from '../middleware/auth.js'
import { conflict, notFound } from '../lib/errors.js'
import { addDays, colomboDate, daysBetween } from '../lib/time.js'
import { activeMembers, tripByCode } from '../services/trips.js'
import { pickupsOf } from './pickups.js'
import { checkMemberIn } from './trips.js'
import { insider } from './together.js'

const same = (a, b) => String(a) === String(b)
const ymd = (d) => String(d).slice(0, 10)

/* The driver's day: who gets in where, the road of this day, and what he keeps -------------------- */
// The stops of one day: where the van slept, and every place it reaches on this day
export function dayRoad(stops, legs, day) {
  let arrives = 0
  const rows = stops.map((s, i) => { const at = arrives; arrives += Number(s.nights || 0); return { name: s.name, lat: Number(s.lat), lng: Number(s.lng), at, i } })
  const now = rows.filter((s) => s.at === day)
  const before = rows.filter((s) => s.at < day).at(-1)
  const list = before ? [before, ...now] : now
  const on = list.slice(0, -1).map((s) => legs.find((l) => Number(l.position) === s.i)).filter(Boolean)
  return { stops: list.map(({ name, lat, lng }) => ({ name, lat, lng })), km: Math.round(on.reduce((s, l) => s + Number(l.km || 0), 0)), minutes: on.reduce((s, l) => s + Number(l.minutes || 0), 0) }
}
export const driverDay = Router()
driverDay.use('/day', requireAuth, requireRole('DRIVER', 'FLEET'))
const jobs = (id) => db('bookings as b').join('trips as t', 't.id', 'b.trip_id').leftJoin('vehicles as v', 'v.id', 'b.vehicle_id').where({ 'b.partner_id': id, 'b.kind': 'TRANSPORT' }).whereIn('b.status', ['ACCEPTED', 'COMPLETED']).whereIn('t.status', ['CONFIRMED', 'ONGOING', 'COMPLETED', 'CLOSED'])

driverDay.get('/day', async (req, res) => {
  const today = colomboDate()
  const { date = today } = parse(z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date').optional() }), req.query)
  const rows = await jobs(req.user.id).where('t.start_date', '<=', date).where('t.end_date', '>=', date).orderBy('t.start_time').select('b.id', 'b.partner_net', 'b.partner_checked_in_at', 't.id as trip_id', 't.code', 'v.make', 'v.model', 'v.plate')
  const out = []
  for (const b of rows) {
    const trip = await tripByCode(b.code)
    const day = daysBetween(ymd(trip.start_date), date)
    const people = await activeMembers(trip.id)
    const stops = await db('trip_stops').where({ trip_id: trip.id }).orderBy('position')
    const live = ['CONFIRMED', 'ONGOING'].includes(trip.status)
    const wait = await db('trip_pickups').where({ trip_id: trip.id, status: 'YES' })
    const ups = wait.map((p) => String(p.user_id))
    const lead = people.find((m) => m.role === 'ORGANISER')
    out.push({
      id: b.id, code: trip.code, title: trip.title, status: trip.status, vehicle: b.make ? `${b.make} ${b.model}` : null, plate: b.plate, day: day + 1, days: daysBetween(ymd(trip.start_date), ymd(trip.end_date)) + 1,
      meet: day === 0 ? { time: trip.start_time, place: trip.meet_place } : null, pickups: day === 0 ? (await pickupsOf(trip, req.user.id, { driver: true })).map((u) => ({ ...u, member: people.find((m) => same(m.user_id, wait.find((w) => same(w.id, u.id))?.user_id))?.id ?? null })) : [],
      road: dayRoad(stops, await db('trip_legs').where({ trip_id: trip.id }).orderBy('position'), day),
      lead: live && lead ? { name: lead.full_name.split(' ')[0], phone: lead.phone } : null,
      // Another person's number only if that person said yes for this trip, and only while it runs
      people: people.map((m) => ({ id: m.id, name: m.full_name.split(' ')[0], in: Boolean(m.checked_in_at), atMeeting: !ups.includes(String(m.user_id)), phone: live && m.share_phone ? m.phone : null })),
      started: Boolean(b.partner_checked_in_at), mayTick: live && ymd(trip.start_date) <= today, net: Number(b.partner_net),
    })
  }
  const next = await jobs(req.user.id).where('t.start_date', '>', date).whereIn('t.status', ['CONFIRMED', 'ONGOING']).orderBy('t.start_date').limit(5).select('t.code', 't.title', 't.start_date', 't.start_time')
  const from = addDays(date, -((new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7)) // Monday
  const sum = async (a, z1) => Number((await jobs(req.user.id).where('t.end_date', '>=', a).where('t.end_date', '<=', z1).sum({ s: 'b.partner_net' }).first()).s ?? 0)
  const month = `${date.slice(0, 7)}-01`
  const last = new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)), 0)).toISOString().slice(0, 10)
  res.json({ date, today, jobs: out, next: next.map((t) => ({ title: t.title, date: ymd(t.start_date), time: t.start_time })), money: { week: await sum(from, addDays(from, 6)), month: await sum(month, last) } })
})
// The driver ticks a person who got in, when the organiser sits in the back
driverDay.post('/day/:booking/in/:member', requireActive, limiter(200, 60), async (req, res) => {
  const p = parse(z.object({ booking: z.coerce.number().int().positive(), member: z.coerce.number().int().positive() }), req.params)
  res.json(await db.transaction(async (trx) => {
    const b = await trx('bookings').where({ id: p.booking, partner_id: req.user.id, kind: 'TRANSPORT', status: 'ACCEPTED' }).first()
    if (!b) throw notFound('This booking')
    return checkMemberIn(req, await trx('trips').where({ id: b.trip_id }).forUpdate().first(), p.member, 'ticked by the driver', trx)
  }))
})

/* Pickup time and place by WhatsApp. The message opens ready in the sender's own WhatsApp; Yaluwo sends nothing. */
const r = Router()
const ENDED = ['COMPLETED', 'CLOSED', 'CANCELLED']
async function reach(trip, members, me) {
  const lead = same(trip.organiser_id, me)
  const live = !ENDED.includes(trip.status)
  const ups = (await pickupsOf(trip, me)).filter((p) => p.status === 'YES')
  const owners = Object.fromEntries((await db('trip_pickups').where({ trip_id: trip.id })).map((p) => [String(p.id), String(p.user_id)]))
  return {
    open: live && Boolean(trip.start_time && trip.meet_place), lead, mine: Boolean(members.find((m) => same(m.user_id, me))?.share_phone),
    people: lead ? members.filter((m) => !same(m.user_id, me)).map((m) => {
      const up = ups.find((p) => owners[String(p.id)] === String(m.user_id))
      return { id: m.id, name: m.full_name.split(' ')[0], phone: live && m.share_phone ? m.phone : null, pickup: up ? { name: up.name, at: up.at, lat: Number(up.lat), lng: Number(up.lng) } : null }
    }) : [],
  }
}
r.get('/trips/:code/reach', requireAuth, async (req, res) => { const { trip, members } = await insider(req.params.code, req.user); res.json(await reach(trip, members, req.user.id)) })
r.put('/trips/:code/reach', requireAuth, requireActive, limiter(40, 60), async (req, res) => {
  const { share } = parse(z.object({ share: z.boolean() }), req.body)
  const { trip } = await insider(req.params.code, req.user)
  if (share && ENDED.includes(trip.status)) throw conflict('This trip is over.')
  await db('trip_members').where({ trip_id: trip.id, user_id: req.user.id }).update({ share_phone: share })
  res.json(await reach(trip, await activeMembers(trip.id), req.user.id))
})
export default r
