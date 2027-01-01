import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { limiter, parse } from '../middleware/http.js'
import { requireActive, requireAuth } from '../middleware/auth.js'
import { bad, conflict, forbidden, notFound } from '../lib/errors.js'
import { maskContacts } from '../lib/mask.js'
import { colomboDate } from '../lib/time.js'
import { computeLegs } from '../services/routes.js'
import { notify } from '../services/notify.js'
import { activeMembers, notifyMembers, tripByCode } from '../services/trips.js'

// Where and when the trip starts, and who gets in on the way
export const TRIP_ACCESS = ['WHEELCHAIR', 'FEW_STAIRS', 'SLOW', 'OLDER']
export const VAN_ACCESS = ['WHEELCHAIR', 'LOW_STEP', 'HELP']
const MOST_KM = 12 // extra driving for one person
const STOP_MIN = 5 // each earlier pickup
const r = Router()
const PLANNING = ['OPEN', 'FULL', 'BOOKING', 'PAYMENT_DUE', 'CONFIRMED']

const clock = (start, minutes) => {
  if (!start) return null
  const [h, m] = start.split(':').map(Number)
  const t = h * 60 + m + minutes
  return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}
const late = (trip) => !PLANNING.includes(trip.status) || trip.start_date <= colomboDate()

// For the group and its driver only
export async function pickupsOf(trip, viewerId, { driver = false } = {}) {
  const people = await activeMembers(trip.id)
  const rows = (await db('trip_pickups').where({ trip_id: trip.id }).orderBy('minutes').orderBy('id')).filter((p) => people.some((m) => String(m.user_id) === String(p.user_id)) && (!driver || p.status === 'YES'))
  let before = 0
  return rows.map((p) => {
    const at = clock(trip.start_time, p.minutes + (p.status === 'YES' ? before++ : before) * STOP_MIN)
    return { id: p.id, name: p.name, lat: p.lat, lng: p.lng, extraKm: p.extra_km, status: p.status, at, who: people.find((m) => String(m.user_id) === String(p.user_id)).full_name.split(' ')[0], mine: String(p.user_id) === String(viewerId) }
  })
}
const driversOf = async (trip) => (await db('bookings').where({ trip_id: trip.id, kind: 'TRANSPORT', status: 'ACCEPTED' }).select('partner_id')).map((b) => b.partner_id)

r.put('/trips/:code/meeting', requireAuth, requireActive, async (req, res) => {
  const b = parse(z.object({ time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Choose a time'), place: z.string().trim().min(3, 'Where do you meet?').max(120) }), req.body)
  const trip = await tripByCode(req.params.code)
  if (String(trip.organiser_id) !== String(req.user.id)) throw forbidden('Only the organiser can do this.')
  if (late(trip)) throw conflict('The meeting point can no longer be changed here. Write it in the group chat.')
  if (maskContacts(b.place).found) throw bad('Please leave out phone numbers, emails and links.', { fields: { place: 'No contact details' } })
  // The driver of an empty van said when he leaves
  if (trip.deal_id) {
    const d = await db('van_deals').where({ id: trip.deal_id, status: 'TAKEN', trip_id: trip.id }).first()
    if (d && d.time !== b.time) throw conflict(`The driver of this empty van leaves at ${d.time}.`)
  }
  await db('trips').where({ id: trip.id }).update({ start_time: b.time, meet_place: b.place })
  if (trip.start_time !== b.time || trip.meet_place !== b.place) {
    const message = { type: 'MEETING', title: `${trip.title}: meet at ${b.time}`, body: b.place }
    await notifyMembers(trip.id, { ...message, link: `/trips/${trip.code}#meeting` }, { except: req.user.id })
    await notify(await driversOf(trip), { ...message, link: `/trips/${trip.code}` })
  }
  res.json({ ok: true })
})

async function member(req, trip) {
  const me = (await activeMembers(trip.id)).find((m) => String(m.user_id) === String(req.user.id))
  if (!me) throw forbidden('You are not a member of this trip.')
  return me
}

r.post('/trips/:code/pickup', requireAuth, requireActive, limiter(30, 60), async (req, res) => {
  const b = parse(z.object({ name: z.string().trim().min(2).max(120), lat: z.number().min(5.5).max(10.2, 'This place is not in Sri Lanka'), lng: z.number().min(79.3).max(82.2, 'This place is not in Sri Lanka') }), req.body)
  const trip = await tripByCode(req.params.code)
  const me = await member(req, trip)
  if (late(trip)) throw conflict('It is too late to change the pickup here. Ask in the group chat.')
  if (maskContacts(b.name).found) throw bad('Please leave out phone numbers, emails and links.')
  const [a, z1] = (await db('trip_stops').where({ trip_id: trip.id }).orderBy('position').limit(2)).map((s) => ({ name: s.name, lat: Number(s.lat), lng: Number(s.lng) }))
  if (!z1) throw conflict('This trip has only one place, so there is no road to be picked up on.')
  const [straight, via] = await Promise.all([computeLegs([a, z1]), computeLegs([a, b, z1])])
  const extra = Math.max(0, Math.round((via.totalKm - straight.totalKm) * 10) / 10)
  if (extra > MOST_KM) throw bad(`This is ${Math.round(extra)} km out of the way. Choose a place on the road from ${a.name} to ${z1.name}, at most ${MOST_KM} km extra.`, { code: 'TOO_FAR' })
  const mine = me.role === 'ORGANISER'
  const row = { name: b.name, lat: b.lat, lng: b.lng, extra_km: extra, minutes: via.legs[0].minutes, status: mine ? 'YES' : 'ASKED' }
  await db('trip_pickups').insert({ trip_id: trip.id, user_id: req.user.id, ...row }).onConflict(['trip_id', 'user_id']).merge(row)
  if (!mine) await notify(trip.organiser_id, { type: 'PICKUP', title: `${req.user.full_name.split(' ')[0]} asks to get in at ${b.name}`, body: `${extra} km extra. Say yes or no on the trip page.`, link: `/trips/${trip.code}#meeting` })
  res.status(201).json({ pickups: await pickupsOf(trip, req.user.id) })
})

r.delete('/trips/:code/pickup', requireAuth, async (req, res) => {
  const trip = await tripByCode(req.params.code)
  await member(req, trip)
  if (late(trip)) throw conflict('It is too late to change the pickup here. Ask in the group chat.')
  const had = await db('trip_pickups').where({ trip_id: trip.id, user_id: req.user.id }).first()
  await db('trip_pickups').where({ trip_id: trip.id, user_id: req.user.id }).del()
  if (had?.status === 'YES') await notify(await driversOf(trip), { type: 'PICKUP', title: `${trip.title}: no stop at ${had.name}`, body: 'This person comes to the meeting point.', link: `/trips/${trip.code}` })
  res.json({ pickups: await pickupsOf(trip, req.user.id) })
})

r.post('/trips/:code/pickups/:id', requireAuth, requireActive, async (req, res) => {
  const { ok, id } = parse(z.object({ ok: z.boolean(), id: z.coerce.number().int().positive() }), { ...req.body, id: req.params.id })
  const trip = await tripByCode(req.params.code)
  if (String(trip.organiser_id) !== String(req.user.id)) throw forbidden('Only the organiser can do this.')
  if (late(trip)) throw conflict('It is too late to change the pickup here. Ask in the group chat.')
  const p = await db('trip_pickups').where({ id, trip_id: trip.id }).first()
  if (!p) throw notFound('This pickup')
  await db('trip_pickups').where({ id }).update({ status: ok ? 'YES' : 'NO' })
  await notify(p.user_id, { type: 'PICKUP', title: ok ? `You can get in at ${p.name}` : `Please come to the meeting point, not ${p.name}`, body: trip.title, link: `/trips/${trip.code}#meeting` })
  if (ok) await notify(await driversOf(trip), { type: 'PICKUP', title: `${trip.title}: stop at ${p.name}`, body: 'One more person gets in there.', link: `/trips/${trip.code}` })
  res.json({ pickups: await pickupsOf(trip, req.user.id) })
})

// What a driver says about his vehicle
export const vanAccess = Router()
vanAccess.put('/vehicles/:id/access', requireAuth, requireActive, async (req, res) => {
  const { access } = parse(z.object({ access: z.array(z.enum(VAN_ACCESS)).max(VAN_ACCESS.length) }), req.body)
  const n = /^\d{1,18}$/.test(req.params.id) ? await db('vehicles').where({ id: req.params.id, owner_id: req.user.id }).update({ access: JSON.stringify([...new Set(access)]) }) : 0
  if (!n) throw notFound('This vehicle')
  res.json({ access: [...new Set(access)] })
})
export default r
