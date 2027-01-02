import { db } from '../db/knex.js'
import { addDays, daysBetween } from '../lib/time.js'
import { bad, conflict } from '../lib/errors.js'
import { signedUrl } from './files.js'
import { round2 } from './pricing.js'

// Hotels, restaurants, guides and activities. One listing sells one or more items:
//   NIGHT   a room, per night        PERSON  per person (a set menu, a surf lesson)
//   GROUP   per group (a safari jeep) DAY    per day (a guide)
export const KINDS = { STAY: ['NIGHT'], FOOD: ['PERSON', 'GROUP'], GUIDE: ['DAY', 'GROUP'], ACTIVITY: ['PERSON', 'GROUP'], MAKER: ['PERSON', 'GROUP'] }
export const KIND_ROLE = { STAY: 'SUPPLIER', FOOD: 'SUPPLIER', GUIDE: 'GUIDE', ACTIVITY: 'ACTIVITY', MAKER: 'SUPPLIER' }
// A visit to a craft host is booked and paid like an activity
export const BOOKING_KIND = { MAKER: 'ACTIVITY' }
export const KIND_LABEL = { STAY: 'stay', FOOD: 'restaurant', GUIDE: 'guide', ACTIVITY: 'activity', MAKER: 'village visit' }
const json = (v, d) => (v == null ? d : typeof v === 'string' ? JSON.parse(v) : v)

export const shapeItem = (i) => ({ id: i.id, name: i.name, description: i.description, unit: i.unit, price: i.price, capacity: i.capacity, quantity: i.quantity, active: Boolean(i.active) })

export async function shapeListing(l, { items = true, trx = db } = {}) {
  const owner = await trx('users').where({ id: l.owner_id }).first()
  const rows = items ? await trx('listing_items').where({ listing_id: l.id }).orderBy('price') : []
  return {
    id: l.id, kind: l.kind, name: l.name, description: l.description, place: l.place_name, lat: Number(l.lat), lng: Number(l.lng), details: json(l.details, {}),
    photos: json(l.photo_keys, []).map((k) => signedUrl(k, 3600)), rating: l.avg_rating, reviews: l.review_count,
    host: { id: l.owner_id, firstName: owner.full_name.split(' ')[0], verified: Boolean(owner.id_verified_at) },
    items: rows.filter((i) => i.active).map(shapeItem),
    from: rows.filter((i) => i.active).length ? Math.min(...rows.filter((i) => i.active).map((i) => Number(i.price))) : null,
    fromUnit: rows.find((i) => i.active)?.unit ?? null,
  }
}

// How many of an item are still free on every date of the stay
export async function freeQuantity(item, from, to, trx = db, exceptBooking = 0) {
  const last = to > from ? addDays(to, -1) : from
  const blocked = await trx('availability').where({ owner_type: 'LISTING', owner_id: item.listing_id }).whereBetween('date', [from, last]).first()
  if (blocked) return 0
  const rows = await trx('booking_items as bi').join('bookings as b', 'b.id', 'bi.booking_id').where('bi.item_id', item.id).whereIn('b.status', ['REQUESTED', 'ACCEPTED']).whereNot('b.id', exceptBooking)
    .where('b.date_from', '<=', last).select('b.date_from', 'b.date_to', 'bi.quantity')
  let most = 0
  for (let d = from; d <= last; d = addDays(d, 1)) {
    const used = rows.filter((r) => r.date_from <= d && (r.date_to > d || r.date_from === d)).reduce((s, r) => s + r.quantity, 0)
    most = Math.max(most, used)
  }
  return Math.max(0, item.quantity - most)
}

// The price is always worked out here, never taken from the browser
export async function priceService({ listing, wanted, from, to, people }, trx = db) {
  const nights = daysBetween(from, to)
  if (nights < 0 || nights > 30) throw bad('Check the dates.')
  if (listing.kind === 'STAY' && nights < 1) throw bad('Choose at least one night.')
  const lines = []
  let total = 0
  let beds = 0
  let perPerson = false
  for (const w of wanted) {
    const item = await trx('listing_items').where({ id: w.itemId, listing_id: listing.id, active: true }).forUpdate().first()
    if (!item) throw bad('One of the items is no longer offered.')
    const quantity = item.unit === 'PERSON' ? people : w.quantity
    const free = await freeQuantity(item, from, to, trx)
    if (free < quantity) throw conflict(free ? `Only ${free} of "${item.name}" ${free === 1 ? 'is' : 'are'} free on these dates.` : `"${item.name}" is fully booked on these dates.`)
    if (item.unit === 'PERSON') perPerson = true
    const times = item.unit === 'NIGHT' ? nights : item.unit === 'DAY' ? nights + 1 : 1
    const amount = round2(Number(item.price) * quantity * times)
    const unit = { NIGHT: times === 1 ? 'night' : 'nights', DAY: times === 1 ? 'day' : 'days' }[item.unit]
    lines.push({ itemId: item.id, name: item.name, quantity, amount, label: `${item.name}: ${quantity}${unit ? ` × ${times} ${unit}` : item.unit === 'PERSON' ? ' people' : ''} × Rs ${Number(item.price).toLocaleString('en-LK')}` })
    total += amount
    beds += item.capacity * quantity
  }
  if (!lines.length) throw bad('Choose at least one item.')
  if (listing.kind !== 'FOOD' && !perPerson && beds < people) {
    throw conflict(`This has room for ${beds} of your ${people} people. Add more.`)
  }
  return { total: round2(total), lines }
}
