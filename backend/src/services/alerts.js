import { db } from '../db/knex.js'
import { isAbroad } from '../lib/countries.js'
import { onlyCampus } from './campus.js'
import { notify } from './notify.js'
import { haversineKm, round2 } from './pricing.js'

const NEAR_KM = 15
const list = (v) => (v == null ? [] : typeof v === 'string' ? JSON.parse(v) : v)

// x: { stops: [{name, lat, lng}], date, price, tags, access, women }
export function fits(a, x) {
  if (x.abroad && !a.place) return false // an alert without a place is about Sri Lanka
  if (a.month && !String(x.date ?? '').startsWith(a.month)) return false
  if (a.max_price != null && !(x.price != null && Number(x.price) <= Number(a.max_price))) return false
  if (a.tag && !x.tags.includes(a.tag)) return false
  if (a.access && !x.access.includes(a.access)) return false
  if (a.women && !x.women) return false
  if (a.place) {
    const q = a.place.toLowerCase()
    const near = (s) => a.lat != null && haversineKm({ lat: Number(a.lat), lng: Number(a.lng) }, { lat: Number(s.lat), lng: Number(s.lng) }) <= NEAR_KM
    if (!x.stops.some((s) => s.name.toLowerCase().includes(q) || near(s))) return false
  }
  return true
}

async function tell(x, { except, gender = null, campus = null, message, heard = [] }, trx) {
  const q = trx('trip_alerts as a').join('users as u', 'u.id', 'a.user_id').where('u.status', 'ACTIVE').whereNot('a.user_id', except).select('a.*', 'u.gender')
    .whereNotExists(trx('blocks as b').whereRaw('(b.user_id = a.user_id and b.blocked_user_id = ?) or (b.blocked_user_id = a.user_id and b.user_id = ?)', [except, except]))
  if (gender) q.where('u.gender', gender)
  q.modify(onlyCampus(campus, 'a.user_id', trx))
  const hits = (await q).filter((a) => fits(a, x))
  if (!hits.length) return 0
  await trx('trip_alerts').whereIn('id', hits.map((a) => a.id)).increment('found', 1)
  // Once per person, and by email only to those who asked for it
  const mail = new Set(hits.filter((a) => a.email).map((a) => a.user_id).filter((id) => !heard.includes(id)))
  const quiet = new Set(hits.filter((a) => !mail.has(a.user_id) && !heard.includes(a.user_id)).map((a) => a.user_id))
  await notify([...mail], { ...message, email: true }, trx)
  await notify([...quiet], message, trx)
  return hits.length
}

export async function tellAboutTrip(trip, trx = db, heard = []) {
  const stops = await trx('trip_stops').where({ trip_id: trip.id }).orderBy('position')
  const price = trip.price_estimate
  return tell({ abroad: isAbroad(trip), stops, date: trip.start_date, price, tags: list(trip.tags), access: list(trip.access), women: trip.gender_rule === 'WOMEN' }, {
    heard, except: trip.organiser_id, campus: trip.campus, gender: { WOMEN: 'FEMALE', MEN: 'MALE' }[trip.gender_rule] ?? null,
    message: { type: 'ALERT', title: `New trip for you: ${trip.title}`, body: price ? `About Rs ${Math.round(price).toLocaleString('en-LK')} each. Ask to join before it is full.` : 'Ask to join before it is full.', link: `/trips/${trip.code}` },
  }, trx)
}

export async function tellAboutDeal(deal, { seats, feePct, access = [] }, trx = db, heard = []) {
  const price = round2((Number(deal.price) * (1 + feePct / 100)) / seats)
  const stops = [{ name: deal.from_name, lat: deal.from_lat, lng: deal.from_lng }, { name: deal.to_name, lat: deal.to_lat, lng: deal.to_lng }]
  return tell({ stops, date: deal.date, price, tags: [], access, women: false }, {
    heard, except: deal.driver_id,
    message: { type: 'ALERT', title: `Empty van: ${deal.from_name} to ${deal.to_name}`, body: `From Rs ${Math.round(price).toLocaleString('en-LK')} each when the van is full.`, link: '/vans' },
  }, trx)
}
