import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { limiter, parse } from '../middleware/http.js'
import { requireActive, requireAuth, requireRole } from '../middleware/auth.js'
import { bad, conflict, forbidden, notFound } from '../lib/errors.js'
import { maskContacts } from '../lib/mask.js'
import { addDays, addHours, colomboDate, daysBetween, now } from '../lib/time.js'
import { setting } from '../services/settings.js'
import { notify } from '../services/notify.js'
import { commissionOf, haversineKm, round2 } from '../services/pricing.js'
import { activeMembers, history, newCode, notifyMembers, tripByCode } from '../services/trips.js'
import { fmt } from '../services/money.js'
import { freeQuantity, priceService, shapeListing } from '../services/listings.js'

// Tour guides. A guide's profile is a listing of kind GUIDE with a checked SLTDA licence;
// this file adds the guide list, trips to offer on, their calendar and the sheet for the day.
const json = (v, d) => (v == null ? d : typeof v === 'string' ? JSON.parse(v) : v)
const guidesOf = (q = db) => q('listings as l').join('users as u', 'u.id', 'l.owner_id').where({ 'l.kind': 'GUIDE', 'l.status': 'APPROVED', 'u.status': 'ACTIVE' }).whereNotNull('u.id_verified_at').where((w) => w.whereNull('l.licence_expires').orWhere('l.licence_expires', '>=', colomboDate())).select('l.*')
const TRAVELS = ['NATIONAL', 'CHAUFFEUR'] // licensed for the whole island; area and site guides stay near their place
const LIVE = ['CONFIRMED', 'ONGOING']

export const publicGuides = Router()
publicGuides.get('/guides', limiter(240), async (req, res) => {
  const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()
  const q = parse(z.object({ from: day, to: day }), req.query)
  const rows = await guidesOf().orderBy([{ column: 'l.avg_rating', order: 'desc', nulls: 'last' }, { column: 'l.review_count', order: 'desc' }, { column: 'l.id' }]).limit(200)
  const out = []
  for (const l of rows) {
    const g = await shapeListing(l)
    if (!g.items.length) continue
    if (q.from) {
      const to = q.to && q.to >= q.from ? addDays(q.to, 1) : q.from
      const item = await db('listing_items').where({ id: g.items[0].id }).first()
      if ((await freeQuantity(item, q.from, to)) < 1) continue
    }
    const led = await db('bookings').where({ listing_id: l.id, status: 'COMPLETED' }).count({ n: '*' }).first()
    out.push({ ...g, tripsLed: Number(led.n) })
  }
  res.json({ guides: out })
})

// ---------- The organiser sees offers from guides ----------
publicGuides.get('/trips/:code/guide-offers', requireAuth, async (req, res) => {
  const trip = await tripByCode(req.params.code)
  if (!(await db('trip_members').where({ trip_id: trip.id, user_id: req.user.id, status: 'APPROVED' }).first()) && !req.user.isAdmin) throw forbidden()
  const rows = await db('guide_offers').where({ trip_id: trip.id, status: 'OPEN' }).where('valid_until', '>', now()).orderBy('id', 'desc')
  const out = []
  for (const o of rows) {
    const l = await db('listings').where({ id: o.listing_id, status: 'APPROVED' }).first()
    if (l) out.push({ id: o.id, price: o.price, note: o.note, from: o.date_from, to: o.date_to, validUntil: o.valid_until, guide: await shapeListing(l) })
  }
  res.json({ offers: out })
})

publicGuides.post('/guide-offers/:id/accept', requireAuth, requireActive, async (req, res) => {
  const { id } = parse(z.object({ id: z.coerce.number().int().positive() }), req.params)
  const out = await db.transaction(async (trx) => {
    const o = await trx('guide_offers').where({ id }).forUpdate().first()
    if (!o || o.status !== 'OPEN' || new Date(o.valid_until) < now()) throw conflict('This offer is no longer available.')
    const trip = await trx('trips').where({ id: o.trip_id }).forUpdate().first()
    if (String(trip.organiser_id) !== String(req.user.id)) throw forbidden('Only the organiser can accept offers.')
    if (trip.status !== 'BOOKING') throw conflict('Lock the group first, then accept an offer.')
    const listing = await trx('listings').where({ id: o.listing_id, status: 'APPROVED' }).first()
    if (!listing || (listing.licence_expires && listing.licence_expires < trip.end_date)) throw conflict('This guide is not available any more.')
    if (o.date_from < trip.start_date || o.date_to > trip.end_date) throw conflict('The trip dates have changed. Ask the guide for a new offer.')
    const people = (await activeMembers(trip.id, trx)).length
    // Checks the calendar and the group size again; the price is the one the guide offered
    const listed = await priceService({ listing, wanted: [{ itemId: o.item_id, quantity: 1 }], from: o.date_from, to: o.date_to, people }, trx)
    const price = Number(o.price)
    const pct = await setting('fees.commission_pct')
    const { commission, net } = commissionOf(price, pct)
    const code = await newCode('bookings', 'BK', trx)
    const lines = [...listed.lines.map((l) => ({ label: l.label, amount: l.amount })), ...(price < listed.total ? [{ label: 'Lower price for this group', amount: round2(price - listed.total) }] : [])]
    const [bid] = await trx('bookings').insert({
      code, trip_id: trip.id, partner_id: listing.owner_id, kind: 'GUIDE', listing_id: listing.id, offer_id: o.id, amount: price, commission_rate: pct, commission, partner_net: net,
      price_breakdown_json: JSON.stringify({ lines }), status: 'ACCEPTED', accepted_at: now(), date_from: o.date_from, date_to: o.date_to, people,
    })
    await trx('booking_items').insert(listed.lines.map((l) => ({ booking_id: bid, item_id: l.itemId, name: l.name, quantity: l.quantity, amount: price })))
    await trx('guide_offers').where({ id: o.id }).update({ status: 'ACCEPTED' })
    await notify(listing.owner_id, { type: 'OFFER_ACCEPTED', title: `Your offer for ${trip.title} was accepted`, body: 'The group pays next. You will see it as confirmed once everyone has paid.', link: '/partner', email: true }, trx)
    await history(trip.id, req.user.id, 'OFFER_ACCEPTED', `Guide chosen: ${listing.name}`, null, trx)
    return { id: bid, code }
  })
  res.json(out)
})

// ---------- For the guide ----------
export const guideDesk = Router()
guideDesk.use(requireAuth, requireRole('GUIDE'))

const mine = (userId, trx = db) => trx('listings').where({ owner_id: userId, kind: 'GUIDE' }).orderByRaw("CASE status WHEN 'APPROVED' THEN 0 WHEN 'PAUSED' THEN 1 ELSE 2 END, id").first()
const dayItem = (listingId, trx = db) => trx('listing_items').where({ listing_id: listingId, unit: 'DAY', active: true }).orderBy('price').first()

// The part of the trip this guide can lead: all of it, or the days near their place
async function daysFor(listing, trip, stops, radius) {
  if (TRAVELS.includes(json(listing.details, {}).guideType)) return { from: trip.start_date, to: trip.end_date, all: true }
  let day = trip.start_date
  for (const s of stops) {
    const to = addDays(day, s.nights)
    if (haversineKm({ lat: Number(s.lat), lng: Number(s.lng) }, { lat: Number(listing.lat), lng: Number(listing.lng) }) <= radius) return { from: day, to, all: false, stop: s.name }
    day = to
  }
  return null
}
const daysIn = (d) => daysBetween(d.from, d.to) + 1

guideDesk.get('/trips', async (req, res) => {
  const listing = await mine(req.user.id)
  if (!listing || listing.status !== 'APPROVED') return res.json({ trips: [], reason: 'NOT_READY' })
  const item = await dayItem(listing.id)
  if (!item) return res.json({ trips: [], reason: 'NO_DAY_PRICE' })
  const radius = await setting('partners.activity_radius_km')
  const trips = await db('trips').where({ country: 'LK' }).whereIn('status', ['OPEN', 'FULL', 'BOOKING']).where('start_date', '>', colomboDate()).where('hidden', false).whereNot('organiser_id', req.user.id).orderBy('start_date').limit(200)
  const out = []
  for (const t of trips) {
    if (listing.licence_expires && listing.licence_expires < t.end_date) continue
    const stops = await db('trip_stops').where({ trip_id: t.id }).orderBy('position')
    const days = stops.length && (await daysFor(listing, t, stops, radius))
    if (!days) continue
    const members = await activeMembers(t.id)
    if (members.some((m) => String(m.user_id) === String(req.user.id)) || members.length > item.capacity) continue
    if (await db('bookings').where({ trip_id: t.id, kind: 'GUIDE' }).whereIn('status', ['REQUESTED', 'ACCEPTED']).first()) continue
    if ((await freeQuantity(item, days.from, days.to)) < 1) continue
    const offered = await db('guide_offers').where({ trip_id: t.id, listing_id: listing.id, status: 'OPEN' }).where('valid_until', '>', now()).first()
    const full = round2(Number(item.price) * daysIn(days))
    out.push({
      code: t.code, title: t.private || t.circle_id ? 'A private group' : t.title, status: t.status, startDate: t.start_date, endDate: t.end_date, km: t.total_km, group: members.length, seats: t.seats, route: stops.map((s) => s.name),
      lead: { from: days.from, to: days.to, days: daysIn(days), stop: days.stop ?? null }, price: full, lowest: round2(full / 2), offered: offered ? { id: offered.id, price: offered.price, validUntil: offered.valid_until } : null,
    })
  }
  res.json({ trips: out })
})

guideDesk.post('/offers', requireActive, limiter(60, 60), async (req, res) => {
  const body = parse(z.object({ tripCode: z.string().max(24), price: z.coerce.number().positive(), note: z.string().trim().max(500).default('') }), req.body)
  if (!req.user.id_verified_at) throw forbidden('Verify your ID first (Profile → Verification).')
  const listing = await mine(req.user.id)
  if (!listing || listing.status !== 'APPROVED') throw conflict('Your guide profile is not approved yet.')
  const item = await dayItem(listing.id)
  if (!item) throw conflict('Add a price for a full day first.')
  const trip = await db('trips').where({ code: body.tripCode.toUpperCase(), country: 'LK' }).first()
  if (!trip || trip.hidden || !['OPEN', 'FULL', 'BOOKING'].includes(trip.status) || trip.start_date <= colomboDate()) throw conflict('This trip is not taking offers.')
  if (listing.licence_expires && listing.licence_expires < trip.end_date) throw conflict('Your licence ends before this trip does. Send the new one first.')
  if ((await activeMembers(trip.id)).some((m) => String(m.user_id) === String(req.user.id))) throw conflict('You are travelling on this trip yourself.')
  const stops = await db('trip_stops').where({ trip_id: trip.id }).orderBy('position')
  const days = await daysFor(listing, trip, stops, await setting('partners.activity_radius_km'))
  if (!days) throw conflict('This trip does not pass your area.')
  if ((await freeQuantity(item, days.from, days.to)) < 1) throw conflict('You are not free on these dates.')
  // Never more than the price on the profile; half of it is the lowest, so nobody is pushed to work for nothing
  const full = round2(Number(item.price) * daysIn(days))
  if (body.price > full || body.price < full / 2) throw bad(`Your price must be between ${fmt(full / 2)} and ${fmt(full)} for these days.`, { fields: { price: 'Check the price' } })
  if (maskContacts(body.note).found) throw bad('Please leave out phone numbers, emails and links.', { fields: { note: 'No contact details' } })
  const until = addHours(now(), await setting('partners.offer_valid_hours'))
  await db.transaction(async (trx) => {
    await trx('guide_offers').where({ trip_id: trip.id, listing_id: listing.id, status: 'OPEN' }).update({ status: 'WITHDRAWN' })
    await trx('guide_offers').insert({ trip_id: trip.id, listing_id: listing.id, item_id: item.id, guide_id: req.user.id, price: round2(body.price), date_from: days.from, date_to: days.to, note: body.note || null, valid_until: until })
    await notify(trip.organiser_id, { type: 'GUIDE_OFFER', title: `A guide wants to lead ${trip.title}: ${fmt(body.price)}`, body: `${listing.name}. See the profile and decide.`, link: `/trips/${trip.code}#guide`, email: true }, trx)
  })
  res.status(201).json({ validUntil: until })
})

guideDesk.post('/offers/:id/withdraw', async (req, res) => {
  const { id } = parse(z.object({ id: z.coerce.number().int().positive() }), req.params)
  const n = await db('guide_offers').where({ id, guide_id: req.user.id, status: 'OPEN' }).update({ status: 'WITHDRAWN' })
  if (!n) throw conflict('This offer is not open.')
  res.json({ ok: true })
})

guideDesk.get('/calendar', async (req, res) => {
  const listing = await mine(req.user.id)
  if (!listing) return res.json({ listing: null, closed: [], booked: [] })
  const today = colomboDate()
  const closed = await db('availability').where({ owner_type: 'LISTING', owner_id: listing.id }).where('date', '>=', today)
  const booked = await db('bookings as b').join('trips as t', 't.id', 'b.trip_id').where({ 'b.listing_id': listing.id }).whereIn('b.status', ['REQUESTED', 'ACCEPTED']).where('b.date_to', '>=', today).select('b.date_from', 'b.date_to', 'b.status', 't.title', 't.code')
  res.json({ listing: { id: listing.id, name: listing.name }, closed: closed.map((c) => c.date), booked: booked.map((b) => ({ from: b.date_from, to: b.date_to, title: b.title, code: b.code, accepted: b.status === 'ACCEPTED' })) })
})

async function myJob(req, trx = db) {
  const { id } = parse(z.object({ id: z.coerce.number().int().positive() }), req.params)
  const b = await trx('bookings').where({ id, partner_id: req.user.id, kind: 'GUIDE', status: 'ACCEPTED' }).first()
  const trip = b && (await trx('trips').where({ id: b.trip_id }).first())
  if (!trip) throw notFound('This job')
  if (!LIVE.includes(trip.status)) throw conflict('The guide sheet opens when the trip is confirmed.')
  return { b, trip }
}

// Everything the guide needs for the day, and nothing more: no surnames, no money of others
guideDesk.get('/jobs/:id/sheet', async (req, res) => {
  const { b, trip } = await myJob(req)
  const members = await activeMembers(trip.id)
  const ids = members.map((m) => m.user_id)
  const prefs = await db('preferences').whereIn('user_id', ids).select('food')
  const profiles = await db('profiles').whereIn('user_id', ids).select('languages')
  const tally = (list) => list.reduce((o, x) => ({ ...o, [x]: (o[x] ?? 0) + 1 }), {})
  const organiser = members.find((m) => m.role === 'ORGANISER')
  const ride = await db('bookings as b').join('vehicles as v', 'v.id', 'b.vehicle_id').join('users as u', 'u.id', 'b.partner_id').where({ 'b.trip_id': trip.id, 'b.status': 'ACCEPTED' }).select('v.make', 'v.model', 'v.plate', 'u.full_name', 'u.phone').first()
  res.set('Cache-Control', 'no-store').json({
    booking: { id: b.id, code: b.code, from: b.date_from, to: b.date_to, net: b.partner_net, note: b.note, guideNote: b.partner_note ?? '' },
    trip: { code: trip.code, title: trip.title, status: trip.status, startDate: trip.start_date, endDate: trip.end_date, children: Boolean(trip.children_welcome), dayPlan: json(trip.day_plan, null) },
    stops: (await db('trip_stops').where({ trip_id: trip.id }).orderBy('position')).map((s) => ({ name: s.name, lat: Number(s.lat), lng: Number(s.lng), nights: s.nights, placeRef: s.place_ref })),
    legs: (await db('trip_legs').where({ trip_id: trip.id }).orderBy('position')).map((l) => ({ km: l.km, minutes: l.minutes })),
    people: members.map((m) => ({ name: m.full_name.split(' ')[0], checkedIn: Boolean(m.checked_in_at) })),
    meals: tally(prefs.map((p) => p.food).filter((f) => f && f !== 'ANYTHING')),
    languages: tally(profiles.flatMap((p) => json(p.languages, []))),
    organiser: organiser ? { name: organiser.full_name.split(' ')[0], phone: organiser.phone } : null,
    vehicle: ride ? { name: `${ride.make} ${ride.model}`, plate: ride.plate, driver: ride.full_name.split(' ')[0], phone: ride.phone } : null,
  })
})

// "Wear shoes you can take off, we meet at 5.30": shown to the group on the trip page
guideDesk.put('/jobs/:id/note', requireActive, async (req, res) => {
  const { note } = parse(z.object({ note: z.string().trim().max(1000) }), req.body)
  const { b, trip } = await myJob(req)
  await db('bookings').where({ id: b.id }).update({ partner_note: note || null })
  if (note && note !== b.partner_note) await notifyMembers(trip.id, { type: 'GUIDE_NOTE', title: `A note from your guide: ${trip.title}`, body: note.slice(0, 140), link: `/trips/${trip.code}#guide` })
  res.json({ ok: true })
})
