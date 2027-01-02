import { get } from '../api/client'
import { demoOn } from '../demo/flag'
import { abroadTrip } from './abroad'

// Trip passes kept on this phone, so they open without signal. Removed at logout.
const KEY = 'yaluwo.passes'
const all = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    return {}
  }
}
export const readPass = (code) => all()[code?.toUpperCase()]
export const savedPasses = () => Object.values(all())
export function savePass(trip, userName, more) {
  const pass = {
    code: trip.code, title: trip.title, status: trip.status, startDate: trip.startDate, stops: trip.stops.map(({ name, lat, lng, nights, placeRef }) => ({ name, lat, lng, nights, placeRef })), legs: trip.legs, dayPlan: trip.dayPlan, startTime: trip.startTime, meetPlace: trip.meetPlace, pickup: trip.pickups?.find((p) => p.mine && p.status === 'YES') ?? null, who: userName, passCode: trip.passCode,
    people: trip.members.map((m) => m.name), savedAt: new Date().toISOString(),
    country: trip.country ?? 'LK', ...(more ?? pickMore(readPass(trip.code))),
    bookings: (trip.bookings ?? []).filter((b) => b.status === 'ACCEPTED').map((b) => ({ code: b.code, name: b.listing?.name ?? b.vehicle?.name, detail: b.vehicle?.plate ?? b.listing?.place, person: b.partner.firstName, phone: b.partner.phone })),
  }
  try {
    // The five newest are kept
    const rest = Object.fromEntries(Object.entries(all()).filter(([c]) => c !== trip.code).slice(-4))
    localStorage.setItem(KEY, JSON.stringify({ ...rest, [trip.code]: pass }))
  } catch {
    /* storage is full or blocked: the pass still shows now */
  }
  return pass
}
const pickMore = (p) => (p ? { flights: p.flights, times: p.times, hotels: p.hotels, sos: p.sos, shift: p.shift } : {})
// Everything for a day without internet: the plan, my flights, my hotels and the emergency number of the country.
// The page that shows it is loaded too, so it is on the phone before somebody needs it.
export async function keepPass(trip, userName) {
  if (demoOn()) return null
  import('../pages/trip/PassPage').catch(() => null)
  const away = abroadTrip(trip)
  const [f, h, world] = await Promise.all([get(`/trips/${trip.code}/flights`).catch(() => null), away ? get(`/trips/${trip.code}/hotels`).catch(() => null) : null, away ? import('./world') : null])
  if (!f || (away && !h)) return savePass(trip, userName)
  const my = (way) => f.flights.find((x) => x.way === way && x.id === f.mine[way]?.flightId)
  const flight = (x) => ({ way: x.way, numbers: x.numbers, from: x.from, to: x.to, leaves: x.leaves, lands: x.lands, newLands: x.newLands, minutes: x.minutes, test: x.test })
  return savePass(trip, userName, {
    flights: [my('OUT'), my('HOME')].filter(Boolean).map(flight), times: f.flights.length ? { ...f.times, end: String(trip.endDate ?? trip.startDate).slice(0, 10) } : null, sos: world?.COUNTRY[trip.country]?.sos ?? null, shift: world?.COUNTRY[trip.country] ? world.hoursFrom(world.COUNTRY[trip.country].tz, new Date(`${trip.startDate}T06:00:00Z`)) : 0,
    hotels: (h?.hotels ?? []).filter((x) => x.mine === 'BOOKED').map(({ stop, name, url }) => ({ stop, name, url })),
  })
}
export const clearPasses = () => {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* nothing to clear */
  }
}
