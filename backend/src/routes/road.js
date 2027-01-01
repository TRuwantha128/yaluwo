import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { limiter, parse } from '../middleware/http.js'
import { optionalAuth, requireActive, requireAuth, requireVerified } from '../middleware/auth.js'
import { bad, conflict, notFound } from '../lib/errors.js'
import { maskContacts } from '../lib/mask.js'
import { addDays, addHours, colomboDate, now } from '../lib/time.js'
import { haversineKm } from '../services/pricing.js'
import { notifyMembers } from '../services/trips.js'

// Road problems: seen by everyone, written only by people with a checked ID, gone after a day unless others confirm
const r = Router()
const KINDS = { FLOOD: 'Flood', LANDSLIDE: 'Landslide', CLOSED: 'Road closed', TREE: 'Fallen tree', ACCIDENT: 'Accident', OTHER: 'Problem' }
const HOURS = 24
const MOST_HOURS = 96
const NEAR_KM = 10

const open = () => db('road_reports').whereNull('cleared_at').where('expires_at', '>', now())
async function list(user) {
  const rows = await open().orderBy('id', 'desc').limit(200)
  const votes = rows.length ? await db('road_report_votes').whereIn('report_id', rows.map((x) => x.id)) : []
  return rows.map((x) => {
    const mine = votes.filter((v) => String(v.report_id) === String(x.id))
    return {
      id: x.id, kind: x.kind, lat: Number(x.lat), lng: Number(x.lng), place: x.place, note: x.note, at: x.created_at, until: x.expires_at, // never who wrote it
      still: mine.filter((v) => v.still).length, mine: Boolean(user && String(x.user_id) === String(user.id)), voted: user ? (mine.find((v) => String(v.user_id) === String(user.id))?.still ?? null) : null,
    }
  })
}

// How far a place is from the straight line between two stops, in km. Good enough to say "on your way".
export function kmFromLeg(p, a, b) {
  const k = Math.cos((p.lat * Math.PI) / 180)
  const [dx, dy, px, py] = [(b.lng - a.lng) * k, b.lat - a.lat, (p.lng - a.lng) * k, p.lat - a.lat]
  const len = dx * dx + dy * dy
  const t = len ? Math.max(0, Math.min(1, (px * dx + py * dy) / len)) : 0
  return haversineKm(p, { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t })
}

async function warnTrips(report, authorId) {
  const today = colomboDate()
  const trips = await db('trips').whereIn('status', ['CONFIRMED', 'ONGOING']).where('start_date', '<=', addDays(today, 1)).where('end_date', '>=', today)
  for (const t of trips) {
    const stops = (await db('trip_stops').where({ trip_id: t.id }).orderBy('position')).map((s) => ({ lat: Number(s.lat), lng: Number(s.lng) }))
    const near = stops.length === 1 ? haversineKm(report, stops[0]) : Math.min(...stops.slice(1).map((s, i) => kmFromLeg(report, stops[i], s)))
    if (near <= NEAR_KM) await notifyMembers(t.id, { type: 'ROAD', title: `${KINDS[report.kind]} near ${report.place}`, body: `A traveller reported it close to the route of ${t.title}. Ask your driver before you go.`, link: `/trips/${t.code}#roads` }, { except: authorId })
  }
}

r.get('/road-reports', optionalAuth, async (req, res) => res.json({ reports: await list(req.user) }))

r.post('/road-reports', requireAuth, requireActive, requireVerified, limiter(8, 60), async (req, res) => {
  const body = parse(z.object({
    kind: z.enum(Object.keys(KINDS)), lat: z.number().min(5.5).max(10.2, 'This place is not in Sri Lanka'), lng: z.number().min(79.3).max(82.2, 'This place is not in Sri Lanka'),
    place: z.string().trim().min(2, 'Say where it is').max(80), note: z.string().trim().max(160).optional(),
  }), req.body)
  if (maskContacts(`${body.place} ${body.note ?? ''}`).found) throw bad('Please leave out phone numbers, emails and links.', { fields: { note: 'No contact details' } })
  const same = (await open().where({ kind: body.kind })).find((x) => haversineKm(body, { lat: Number(x.lat), lng: Number(x.lng) }) < 1)
  if (same) throw conflict('Someone reported this already. Press "Still there" on that report.')
  await db('road_reports').insert({ user_id: req.user.id, ...body, note: body.note || null, expires_at: addHours(now(), HOURS) })
  await warnTrips(body, req.user.id)
  res.status(201).json({ reports: await list(req.user) })
})

r.post('/road-reports/:id/vote', requireAuth, requireActive, requireVerified, limiter(60, 60), async (req, res) => {
  const { id, still } = parse(z.object({ id: z.coerce.number().int().positive(), still: z.boolean() }), { ...req.body, id: req.params.id })
  const x = await open().where({ id }).first()
  if (!x) throw notFound('This report')
  const own = String(x.user_id) === String(req.user.id)
  if (own && still) throw conflict('Others confirm your report.')
  await db('road_report_votes').insert({ report_id: id, user_id: req.user.id, still }).onConflict(['report_id', 'user_id']).merge({ still })
  const votes = await db('road_report_votes').where({ report_id: id })
  const gone = votes.filter((v) => !v.still).length
  // The writer or the Yaluwo team can close it alone. Others need to be two, and more than those who still see it.
  if (!still && (own || req.user.isAdmin || (gone >= 2 && gone > votes.length - gone))) await db('road_reports').where({ id }).update({ cleared_at: now() })
  else if (still) await db('road_reports').where({ id }).update({ expires_at: new Date(Math.min(addHours(now(), HOURS), addHours(x.created_at, MOST_HOURS))) })
  res.json({ reports: await list(req.user) })
})

// ---------- What shared travel has done so far: numbers only, no names, no trip codes ----------
let impact = null
r.get('/impact', async (_req, res) => {
  if (!impact || Date.now() - impact.at > 10 * 60000) {
    const trips = await db('trips as t').whereIn('t.status', ['COMPLETED', 'CLOSED']).where('t.country', 'LK').whereNotNull('t.total_km').select('t.total_km', 't.vehicle_pref', db('trip_members as m').whereRaw("m.trip_id = t.id and m.status = 'APPROVED' and m.checked_in_at is not null").count().as('people')).limit(5000)
    const verified = await db('users').whereNotNull('id_verified_at').where({ status: 'ACTIVE' }).count({ n: '*' }).first()
    impact = { at: Date.now(), body: { trips: trips.map((t) => ({ km: Number(t.total_km), people: Number(t.people), vehicle: t.vehicle_pref })).filter((t) => t.people > 0), verified: Number(verified.n) } }
  }
  res.json(impact.body)
})
export const clearImpact = () => { impact = null }

export default r
