import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { limiter, parse } from '../middleware/http.js'
import { requireActive, requireAuth, requireRole, requireVerified } from '../middleware/auth.js'
import { bad, conflict, forbidden, notFound } from '../lib/errors.js'
import { maskContacts } from '../lib/mask.js'
import { randomToken } from '../lib/crypto.js'
import { addDays, colomboDate, colomboMidnight, now } from '../lib/time.js'
import { setting, activeRateCard, vehicleRates } from '../services/settings.js'
import { haversineKm, round2, suggestedTransportPrice } from '../services/pricing.js'
import { computeLegs } from '../services/routes.js'
import { signedUrl } from '../services/files.js'
import { notify } from '../services/notify.js'
import { createThread } from '../services/chat.js'
import { checkStartDate, history, newTripCode, setStatus } from '../services/trips.js'
import { fmt } from '../services/money.js'
import { firstDealDay, promised, pullDeal } from '../services/deals.js'
import { tellFollowers } from '../services/follows.js'
import { tellAboutDeal } from '../services/alerts.js'
import { overlapsConfirmed, saveRoute } from './trips.js'

const MOST_PCT = 85 // of the normal price: otherwise it is not a deal
const LEAST = 1000
const LATEST = 60 // days ahead
const list = (v) => (v == null ? [] : typeof v === 'string' ? JSON.parse(v) : v)
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Choose a time')
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date')
const place = z.object({ name: z.string().trim().min(2).max(120), lat: z.coerce.number().min(5.5).max(10.2, 'This place is not in Sri Lanka'), lng: z.coerce.number().min(79.3).max(82.2, 'This place is not in Sri Lanka') })

// What a group would normally pay for this one-way road, without the empty way back
async function normalPrice(vehicle, km, trx = db) {
  const card = await activeRateCard('VEHICLE', now(), trx)
  const rates = (await vehicleRates(card.id, trx)).find((x) => x.vehicle_type_id === vehicle.type_id)
  if (!rates) throw conflict('There is no price list for this vehicle type.')
  return { total: Math.round(suggestedTransportPrice({ km, days: 1, nights: 0, flexible: false, rates }).total), cardId: card.id }
}
const highest = (normal) => Math.floor((normal * MOST_PCT) / 100 / 10) * 10

async function jobsOn(vehicleId, date, trx = db) {
  return trx('bookings as b').join('trips as t', 't.id', 'b.trip_id').where({ 'b.vehicle_id': vehicleId }).where('b.status', 'ACCEPTED').whereNotIn('t.status', ['CANCELLED']).where('t.start_date', '<=', date).where('t.end_date', '>=', date).select('b.id', 't.end_date', 't.start_date', 't.code')
}

// ---------- For travellers ----------
export const publicDeals = Router()

publicDeals.get('/van-deals', async (_req, res) => {
  const fee = await setting('fees.booking_fee_pct')
  const rows = await db('van_deals as d').join('vehicles as v', 'v.id', 'd.vehicle_id').join('vehicle_types as vt', 'vt.id', 'v.type_id').join('users as u', 'u.id', 'd.driver_id')
    .where({ 'd.status': 'OPEN', 'v.status': 'APPROVED', 'u.status': 'ACTIVE' }).where('d.date', '>=', await firstDealDay()).orderBy('d.date').orderBy('d.time').limit(60)
    .select('d.*', 'v.make', 'v.model', 'v.seats', 'v.ac', 'v.access', 'vt.name_en as type', 'u.full_name')
  res.json({
    deals: await Promise.all(rows.map(async (d) => {
      const photo = await db('vehicle_photos').where({ vehicle_id: d.vehicle_id }).orderBy('id').first()
      const p = await db('profiles').where({ user_id: d.driver_id }).first()
      return {
        id: d.id, from: { name: d.from_name, lat: d.from_lat, lng: d.from_lng }, to: { name: d.to_name, lat: d.to_lat, lng: d.to_lng }, date: d.date, time: d.time, km: d.km, minutes: d.minutes, seats: d.seats,
        weekly: Boolean(d.run), price: d.price, normal: d.normal_price, saves: Math.round((1 - d.price / d.normal_price) * 100), each: round2((d.price * (1 + fee / 100)) / d.seats), feePct: fee, note: d.note,
        vehicle: { name: `${d.make} ${d.model}`, type: d.type, ac: Boolean(d.ac), access: list(d.access), photo: signedUrl(photo?.file_key, 3600) },
        driver: { id: d.driver_id, firstName: d.full_name.split(' ')[0], rating: p?.avg_rating ?? null, reviews: p?.review_count ?? 0 },
      }
    })),
  })
})

// The one who takes it becomes the organiser of a normal trip, with the driver's price already waiting
publicDeals.post('/van-deals/:id/take', requireAuth, requireActive, requireVerified, limiter(20, 60), async (req, res) => {
  const body = parse(z.object({ seats: z.coerce.number().int().min(2, 'At least 2 people'), genderRule: z.enum(['MIXED', 'WOMEN', 'MEN']).default('MIXED') }), req.body)
  const code = await db.transaction(async (trx) => {
    const d = await trx('van_deals').where({ id: req.params.id }).forUpdate().first()
    if (!d) throw notFound('This deal')
    if (d.status !== 'OPEN') throw conflict('Somebody was faster. This van is taken.')
    if (String(d.driver_id) === String(req.user.id)) throw conflict('This is your own van.')
    const blocked = await trx('blocks').where((w) => w.where({ user_id: req.user.id, blocked_user_id: d.driver_id }).orWhere({ user_id: d.driver_id, blocked_user_id: req.user.id })).first()
    if (blocked) throw forbidden("You can't take this van.")
    await checkStartDate(d.date)
    const vehicle = await trx('vehicles').where({ id: d.vehicle_id, status: 'APPROVED' }).first()
    if (!vehicle) throw conflict('This van is not available any more.')
    if (body.seats > vehicle.seats) throw bad(`The van has ${vehicle.seats} seats.`, { fields: { seats: `Max ${vehicle.seats}` } })
    if (body.genderRule !== 'MIXED' && (!req.user.gender_verified || req.user.gender !== (body.genderRule === 'WOMEN' ? 'FEMALE' : 'MALE'))) throw bad(`Only a ${body.genderRule === 'WOMEN' ? 'woman' : 'man'} with a checked ID can do this.`)
    if (await overlapsConfirmed(req.user.id, { id: 0, start_date: d.date, end_date: d.date }, trx)) throw conflict('You are already going on another trip on these dates.')

    const fee = await setting('fees.booking_fee_pct')
    const stops = [{ name: d.from_name, lat: d.from_lat, lng: d.from_lng, nights: 0 }, { name: d.to_name, lat: d.to_lat, lng: d.to_lng, nights: 0 }]
    const type = await trx('vehicle_types').where({ id: vehicle.type_id }).first()
    const [id] = await trx('trips').insert({
      code: await newTripCode(trx), organiser_id: req.user.id, title: `${d.from_name} to ${d.to_name}`.slice(0, 80), description: d.note ?? '', start_date: d.date, end_date: d.date, seats: body.seats,
      gender_rule: body.genderRule, tags: '[]', vehicle_pref: type.code, status: 'DRAFT', deal_id: d.id, start_time: d.time, access: JSON.stringify(list(vehicle.access).includes('WHEELCHAIR') ? ['WHEELCHAIR'] : []),
    })
    const route = await saveRoute(trx, id, stops, d.date)
    await trx('trips').where({ id }).update({ total_km: route.totalKm, total_minutes: route.totalMinutes, route_source: route.source, price_estimate: round2((Number(d.price) * (1 + fee / 100)) / body.seats) })
    await trx('trip_members').insert({ trip_id: id, user_id: req.user.id, role: 'ORGANISER', status: 'APPROVED', decided_at: now() })
    await createThread({ type: 'TRIP', refId: id, tripId: id, userIds: [req.user.id] }, trx)
    await trx('van_deals').where({ id: d.id }).update({ status: 'TAKEN', trip_id: id })
    const { cardId } = await normalPrice(vehicle, Number(d.km), trx)
    await trx('driver_offers').insert({
      trip_id: id, vehicle_id: d.vehicle_id, driver_id: d.driver_id, price: d.price, pricing: 'FIXED', note: 'Empty van deal', valid_until: colomboMidnight(addDays(d.date, -(await setting('trips.complete_days_before')))), rate_card_id: cardId,
      price_breakdown_json: JSON.stringify({ lines: [{ label: 'Normal price', amount: d.normal_price }, { label: 'Empty van deal', amount: d.price, bold: true }] }),
    })
    const trip = await trx('trips').where({ id }).first()
    await history(id, req.user.id, 'CREATED', `Made from an empty van deal: ${fmt(d.price)} for the whole van`, null, trx)
    await setStatus(trip, 'OPEN', { actorId: req.user.id, trx, text: 'The trip is live on the Trip Board.', extra: { submitted_at: now(), published_at: now() } })
    await notify(d.driver_id, { type: 'DEAL', title: `A group took your empty van: ${d.from_name} to ${d.to_name}`, body: `${d.date}, ${d.time}. Keep this day free. You are paid like for every trip, after everyone has paid.`, link: '/partner/empty', email: true }, trx)
    return trip.code
  })
  res.status(201).json({ code })
})

// ---------- For drivers ----------
export const driverDeals = Router()
driverDeals.use('/empty', requireAuth, requireRole('DRIVER', 'FLEET'))

driverDeals.get('/empty', async (req, res) => {
  const first = await firstDealDay()
  const vehicles = await db('vehicles').where({ owner_id: req.user.id, status: 'APPROVED' })
  const deals = await db('van_deals as d').leftJoin('trips as t', 't.id', 'd.trip_id').join('vehicles as v', 'v.id', 'd.vehicle_id').where('d.driver_id', req.user.id).whereIn('d.status', ['OPEN', 'TAKEN']).where('d.date', '>=', colomboDate()).orderBy('d.date')
    .select('d.*', 't.code as trip_code', 't.status as trip_status', 't.seats as trip_seats', 'v.make', 'v.model', db('trip_members as m').whereRaw("m.trip_id = d.trip_id and m.status = 'APPROVED'").count().as('people'))
  // Jobs that end far from home: the road back is empty
  const jobs = vehicles.length ? await db('bookings as b').join('trips as t', 't.id', 'b.trip_id').whereIn('b.vehicle_id', vehicles.map((v) => v.id)).where('b.status', 'ACCEPTED').whereIn('t.status', ['BOOKING', 'PAYMENT_DUE', 'CONFIRMED', 'ONGOING']).where('t.end_date', '>=', first).orderBy('t.end_date').select('b.id', 'b.vehicle_id', 't.id as trip_id', 't.title', 't.end_date') : []
  const ideas = []
  for (const j of jobs) {
    const v = vehicles.find((x) => x.id === j.vehicle_id)
    const last = await db('trip_stops').where({ trip_id: j.trip_id }).orderBy('position', 'desc').first()
    if (!v.base_lat || haversineKm({ lat: last.lat, lng: last.lng }, { lat: v.base_lat, lng: v.base_lng }) < 25) continue
    if (deals.some((d) => d.vehicle_id === v.id && d.date === j.end_date)) continue
    ideas.push({ vehicleId: v.id, trip: j.title, date: j.end_date, from: { name: last.name, lat: last.lat, lng: last.lng }, to: { name: v.base_name, lat: v.base_lat, lng: v.base_lng } })
  }
  res.json({
    first, last: addDays(colomboDate(), LATEST), ideas,
    vehicles: vehicles.map((v) => ({ id: v.id, name: `${v.make} ${v.model}`, seats: v.seats, base: { name: v.base_name, lat: v.base_lat, lng: v.base_lng } })),
    deals: deals.map((d) => ({ id: d.id, from: d.from_name, to: d.to_name, date: d.date, time: d.time, price: d.price, normal: d.normal_price, status: d.status, run: d.run, vehicle: `${d.make} ${d.model}`, trip: d.trip_code && { code: d.trip_code, status: d.trip_status, people: Number(d.people), seats: d.trip_seats } })),
  })
})

const roadSchema = z.object({ vehicleId: z.coerce.number().int(), from: place, to: place })
async function road(req, b) {
  const v = await db('vehicles').where({ id: b.vehicleId, owner_id: req.user.id }).first()
  if (!v) throw notFound('This vehicle')
  if (v.status !== 'APPROVED') throw conflict('This vehicle is not approved yet.')
  const route = await computeLegs([b.from, b.to])
  if (route.totalKm < 20) throw bad('This road is too short for a deal. 20 km or more.')
  const normal = (await normalPrice(v, route.totalKm)).total
  return { v, km: Math.round(route.totalKm), minutes: route.totalMinutes, normal, max: highest(normal) }
}

driverDeals.post('/empty/price', limiter(60, 60), async (req, res) => {
  const { km, minutes, normal, max } = await road(req, parse(roadSchema, req.body))
  res.json({ km, minutes, normal, max, min: LEAST, idea: Math.round((normal * 0.6) / 100) * 100 })
})

driverDeals.post('/empty', requireActive, requireVerified, limiter(20, 60), async (req, res) => {
  const b = parse(roadSchema.extend({ date: day, time, price: z.coerce.number().positive(), note: z.string().trim().max(200).default(''), weeks: z.coerce.number().int().min(1).max(8).default(1) }), req.body)
  if (maskContacts(`${b.note} ${b.from.name} ${b.to.name}`).found) throw bad('Please leave out phone numbers, emails and links.', { fields: { note: 'No contact details' } })
  const first = await firstDealDay()
  const end = addDays(colomboDate(), LATEST)
  if (b.date < first || b.date > end) throw bad(`Choose a day from ${first} on, and at most ${LATEST} days ahead. Travellers need time to find each other and pay.`, { fields: { date: `${first} or later` } })
  const { v, km, minutes, normal, max } = await road(req, b)
  if (b.price > max) throw bad(`A deal must be clearly cheaper than the normal ${fmt(normal)}. ${fmt(max)} or less.`, { fields: { price: `Max ${max}` } })
  if (b.price < LEAST) throw bad(`At least ${fmt(LEAST)}.`, { fields: { price: `Min ${LEAST}` } })
  // The same road on the same weekday: a day that does not work is left out, and the driver sees which
  const dates = Array.from({ length: b.weeks }, (_, i) => addDays(b.date, i * 7)).filter((d) => d <= end)
  const run = dates.length > 1 ? randomToken(9) : null
  const { made, skipped } = await db.transaction(async (trx) => {
    await trx('vehicles').where({ id: v.id }).forUpdate().first()
    const made = []
    const skipped = []
    for (const date of dates) {
      const licence = await trx('verifications').where({ user_id: req.user.id, type: 'LICENCE', status: 'APPROVED' }).where('expires_on', '>', date).first()
      const jobs = await jobsOn(v.id, date, trx)
      const why = !licence ? 'Your driving licence must be checked and valid on this day.'
        : (v.insurance_expires && v.insurance_expires < date) || (v.licence_expires && v.licence_expires < date) ? 'The insurance and revenue licence must be valid on this day.'
          : jobs.some((j) => j.end_date !== date) ? 'This vehicle has a job on this day.'
            : (await trx('availability').where({ owner_type: 'VEHICLE', owner_id: v.id, date, status: 'BLOCKED' }).first()) ? 'You blocked this day in your calendar.'
              : (await trx('van_deals').where({ vehicle_id: v.id, date }).whereIn('status', ['OPEN', 'TAKEN']).first()) || (await promised(v.id, { id: 0, start_date: date, end_date: date }, trx)) ? 'This vehicle already has a deal on this day.' : null
      if (why) { if (!run) throw conflict(why); skipped.push({ date, why }); continue }
      const [id] = await trx('van_deals').insert({
        driver_id: req.user.id, vehicle_id: v.id, from_name: b.from.name, from_lat: b.from.lat, from_lng: b.from.lng, to_name: b.to.name, to_lat: b.to.lat, to_lng: b.to.lng,
        date, time: b.time, km, minutes, price: round2(b.price), normal_price: normal, note: b.note || null, source_booking_id: jobs[0]?.id ?? null, run,
      })
      made.push(id)
    }
    if (!made.length) throw conflict(skipped[0].why)
    const row = await trx('van_deals').where({ id: made[0] }).first()
    const who = req.user.full_name.split(' ')[0]
    const heard = await tellFollowers(req.user.id, { title: run ? `${who} drives every week: ${b.from.name} to ${b.to.name}` : `${who} sells an empty way home: ${b.from.name} to ${b.to.name}`, body: 'You follow this driver.', link: run ? '/regular' : '/vans' }, trx)
    await tellAboutDeal(row, { seats: v.seats, feePct: await setting('fees.booking_fee_pct'), access: list(v.access) }, trx, heard)
    return { made, skipped }
  })
  res.status(201).json({ id: made[0], made: made.length, skipped })
})

// All weeks that nobody took yet
driverDeals.delete('/empty/run/:run', async (req, res) => {
  const n = await db('van_deals').where({ run: String(req.params.run), driver_id: req.user.id, status: 'OPEN' }).update({ status: 'WITHDRAWN' })
  if (!n) throw notFound('This deal')
  res.json({ ok: true, n })
})
driverDeals.delete('/empty/:id', async (req, res) => {
  await db.transaction(async (trx) => {
    const d = await trx('van_deals').where({ id: req.params.id, driver_id: req.user.id }).forUpdate().first()
    if (!d || !['OPEN', 'TAKEN'].includes(d.status)) throw notFound('This deal')
    if (d.trip_id && await trx('bookings').where({ trip_id: d.trip_id, vehicle_id: d.vehicle_id, status: 'ACCEPTED' }).first()) throw conflict('The group has booked you. Cancel the booking under Requests instead.')
    await pullDeal(d, trx)
  })
  res.json({ ok: true })
})
