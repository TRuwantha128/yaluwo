import { db } from '../db/knex.js'
import { now } from '../lib/time.js'
import { haversineKm } from './pricing.js'
import { notify } from './notify.js'

// Do two people go the same way from the airport? Near each other, or one place lies on the way to the other.
export function wayMatches(from, a, b) {
  const between = haversineKm(a, b)
  if (between <= 25) return true
  const [near, far] = [haversineKm(from, a), haversineKm(from, b)].sort((x, y) => x - y)
  return near + between <= far * 1.18
}
const HOURS = 3.5 * 36e5
// A van from an airport has just opened: tell the people who land before it leaves and go the same way
export async function tellArrivals(trip, trx = db) {
  const stops = (await trx('trip_stops').where({ trip_id: trip.id }).orderBy('position')).map((s) => ({ ref: s.place_ref, lat: Number(s.lat), lng: Number(s.lng) }))
  const code = /^air:([A-Z]{3})$/.exec(stops[0]?.ref ?? '')?.[1]
  if (!code || stops.length < 2 || !trip.start_time) return 0
  const leaves = new Date(new Date(`${String(trip.start_date).slice(0, 10)}T${trip.start_time}:00Z`).getTime() - 330 * 60000)
  const rows = await trx('airport_arrivals').where({ airport: code }).whereNull('trip_id').whereNot('user_id', trip.organiser_id).where('lands_at', '<=', new Date(leaves - 45 * 60000)).where('lands_at', '>=', new Date(leaves - HOURS - 90 * 60000))
  const who = [...new Set(rows.filter((x) => stops.slice(1).some((s) => wayMatches(stops[0], { lat: Number(x.lat), lng: Number(x.lng) }, s))).map((x) => x.user_id))]
  if (who.length) await notify(who, { type: 'AIRPORT_VAN', title: `A shared van: ${trip.title}`, body: `It leaves at ${trip.start_time}, after you land. Ask for a seat.`, link: `/trips/${trip.code}`, email: true }, trx)
  return who.length
}
export const forgetArrivals = () => db('airport_arrivals').where('lands_at', '<', new Date(now().getTime() - 3 * 864e5)).del()
