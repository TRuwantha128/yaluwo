import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { parse } from '../middleware/http.js'
import { optionalAuth, requireActive, requireAuth } from '../middleware/auth.js'
import { bad, conflict, forbidden, notFound } from '../lib/errors.js'
import { addDays, addHours, colomboDate, now } from '../lib/time.js'
import { setting, settings } from '../services/settings.js'
import { notify } from '../services/notify.js'
import { commissionOf, haversineKm } from '../services/pricing.js'
import { activeMembers, history, newCode, tripByCode } from '../services/trips.js'
import { fmt } from '../services/money.js'
import { BOOKING_KIND, KIND_LABEL, priceService, shapeListing } from '../services/listings.js'
import { reviewsOf } from './trust.js'

const r = Router()

// ---------- Public: Stays & food, Experiences ----------
r.get('/listings', async (req, res) => {
  const q = parse(z.object({ kinds: z.string().max(40).optional(), place: z.string().max(60).optional() }), req.query)
  const rows = db('listings as l').join('users as u', 'u.id', 'l.owner_id').where({ 'l.status': 'APPROVED', 'u.status': 'ACTIVE' }).select('l.*').orderBy([{ column: 'l.avg_rating', order: 'desc', nulls: 'last' }, { column: 'l.id' }]).limit(100)
  if (q.kinds) rows.whereIn('l.kind', q.kinds.split(','))
  if (q.place) rows.where((w) => w.where('l.place_name', 'ilike', `%${q.place}%`).orWhere('l.name', 'ilike', `%${q.place}%`))
  res.json({ listings: await Promise.all((await rows).map((l) => shapeListing(l))) })
})

r.get('/listings/:id', optionalAuth, async (req, res) => {
  const l = await db('listings').where({ id: req.params.id }).first()
  if (!l || (l.status !== 'APPROVED' && String(l.owner_id) !== String(req.user?.id) && !req.user?.isAdmin)) throw notFound('This listing')
  res.json({ listing: { ...(await shapeListing(l)), status: l.status }, reviews: await reviewsOf('LISTING', l.id) })
})

// ---------- For one trip: what is near each stop, on the day the group is there ----------
r.get('/trips/:code/services', requireAuth, async (req, res) => {
  const trip = await tripByCode(req.params.code)
  const member = await db('trip_members').where({ trip_id: trip.id, user_id: req.user.id, status: 'APPROVED' }).first()
  if (!member && !req.user.isAdmin) throw forbidden()
  const radius = await settings({ STAY: 'partners.stay_radius_km', FOOD: 'partners.meal_radius_km', ACTIVITY: 'partners.activity_radius_km' })
  radius.GUIDE = radius.ACTIVITY
  radius.MAKER = radius.ACTIVITY
  const stops = await db('trip_stops').where({ trip_id: trip.id }).orderBy('position')
  const listings = await db('listings as l').join('users as u', 'u.id', 'l.owner_id').where({ 'l.status': 'APPROVED', 'u.status': 'ACTIVE' }).whereNotNull('u.id_verified_at').whereNot('l.owner_id', trip.organiser_id).select('l.*')
  const out = []
  let day = 0
  for (const s of stops) {
    const from = addDays(trip.start_date, day)
    const to = addDays(from, s.nights)
    day += s.nights
    const near = []
    for (const l of listings) {
      const km = haversineKm({ lat: Number(s.lat), lng: Number(s.lng) }, { lat: Number(l.lat), lng: Number(l.lng) })
      // A national or chauffeur guide travels with the group from anywhere
      const travels = l.kind === 'GUIDE' && ['NATIONAL', 'CHAUFFEUR'].includes((typeof l.details === 'string' ? JSON.parse(l.details) : l.details)?.guideType) && s.position === 0
      if ((km > radius[l.kind] && !travels) || (l.kind === 'STAY' && s.nights < 1)) continue
      if (l.licence_expires && l.licence_expires < trip.end_date) continue
      near.push({ ...(await shapeListing(l)), km: Math.round(km * 10) / 10 })
    }
    out.push({ position: s.position, name: s.name, nights: s.nights, from, to, listings: near.sort((a, b) => a.km - b.km) })
  }
  res.json({ stops: out, people: (await activeMembers(trip.id)).length, startDate: trip.start_date, endDate: trip.end_date })
})

const wish = z.object({
  listingId: z.coerce.number().int(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  items: z.array(z.object({ itemId: z.coerce.number().int(), quantity: z.coerce.number().int().min(1).max(100) })).min(1, 'Choose what to book').max(20),
  note: z.string().max(500).default(''),
})

r.post('/trips/:code/services', requireAuth, requireActive, async (req, res) => {
  const body = parse(wish, req.body)
  const out = await db.transaction(async (trx) => {
    const trip = await tripByCode(req.params.code, trx, { lock: true })
    if (trip.organiser_id !== req.user.id) throw forbidden('Only the organiser can book.')
    if (trip.status !== 'BOOKING') throw conflict('Lock the group first, then book.')
    if (body.from < trip.start_date || body.to > trip.end_date || body.from < colomboDate()) throw bad('The dates must be inside the trip.')
    if (new Set(body.items.map((i) => i.itemId)).size !== body.items.length) throw bad('Choose each item once.')
    const listing = await trx('listings').where({ id: body.listingId, status: 'APPROVED' }).first()
    if (!listing) throw conflict('This listing is not available any more.')
    if (String(listing.owner_id) === String(req.user.id)) throw conflict('You cannot book your own listing.')
    if (listing.licence_expires && listing.licence_expires < trip.end_date) throw conflict('This partner cannot be booked for these dates.')
    const people = (await activeMembers(trip.id, trx)).length
    const price = await priceService({ listing, wanted: body.items, from: body.from, to: body.to, people }, trx)
    const pct = await setting('fees.commission_pct')
    const { commission, net } = commissionOf(price.total, pct)
    const hours = await setting('partners.reply_hours')
    const code = await newCode('bookings', 'BK', trx)
    const [id] = await trx('bookings').insert({
      code, trip_id: trip.id, partner_id: listing.owner_id, kind: BOOKING_KIND[listing.kind] ?? listing.kind, listing_id: listing.id, amount: price.total, commission_rate: pct, commission, partner_net: net,
      price_breakdown_json: JSON.stringify({ lines: price.lines.map((l) => ({ label: l.label, amount: l.amount })) }), status: 'REQUESTED', expires_at: addHours(now(), hours), date_from: body.from, date_to: body.to, people, note: body.note || null,
    })
    await trx('booking_items').insert(price.lines.map((l) => ({ booking_id: id, item_id: l.itemId, name: l.name, quantity: l.quantity, amount: l.amount })))
    await notify(listing.owner_id, { type: 'BOOKING_REQUEST', title: `New request: ${listing.name}`, body: `${body.from}, ${people} people, ${fmt(price.total)}. Accept or decline within ${hours} hours.`, link: '/partner/requests', email: true, sms: true }, trx)
    await history(trip.id, req.user.id, 'BOOKING_REQUESTED', `Asked to book a ${KIND_LABEL[listing.kind]}: ${listing.name}`, null, trx)
    return { id, code, amount: price.total }
  })
  res.status(201).json(out)
})

export default r
