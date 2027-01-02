import { lang } from '../i18n/runtime.js'

// Is a place in Sri Lanka? The same box as on the server.
export const inSriLanka = (s) => s.lat >= 5.5 && s.lat <= 10.2 && s.lng >= 79.3 && s.lng <= 82.2
export const isAway = (stops) => Boolean(stops?.length) && !stops.every(inSriLanka)
export const abroadTrip = (trip) => Boolean(trip?.country && trip.country !== 'LK')
export const ABROAD_DAYS = 14

// 2027-05-03T22:10 -> parts that a page can show. No time zone is touched: this is the clock at that airport.
export const splitLocal = (x) => ({ date: x.slice(0, 10), time: x.slice(11, 16) })
export const plusDays = (ymd, n) => { const d = new Date(`${ymd}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
export const dayGap = (a, b) => Math.round((new Date(`${b}T00:00:00Z`) - new Date(`${a}T00:00:00Z`)) / 864e5)

// Real flight search sites, filled in. Yaluwo gets nothing for these links.
export function searchLinks({ from, to, out, back, people = 1 }) {
  const q = `Flights from ${from} to ${to} on ${out}${back ? ` through ${back}` : ' one way'}${people > 1 ? ` for ${people} adults` : ''}`
  const short = (d) => d.slice(2).replace(/-/g, '')
  return [
    ['Google Flights', `https://www.google.com/travel/flights?q=${encodeURIComponent(q)}`],
    ['Skyscanner', `https://www.skyscanner.net/transport/flights/${from.toLowerCase()}/${to.toLowerCase()}/${short(out)}/${back ? `${short(back)}/` : ''}?adultsv2=${people}`],
  ]
}

// For the day plan: when the first day begins with a landing, and when the last day ends at the airport
export function flightTimes(trip, t) {
  if (!trip || !t) return null
  const first = String(trip.startDate).slice(0, 10)
  const lands = t.readyLocal?.slice(0, 10) === first ? t.landsLocal?.slice(11, 16) : null
  const by = t.airportBy?.slice(0, 10) === String(trip.endDate).slice(0, 10) ? t.airportBy.slice(11, 16) : null
  return lands || by ? { lands: lands ?? null, by } : null
}

// The name of a country without the large country file
export const countryLabel = (cc) => { try { return new Intl.DisplayNames([lang], { type: 'region' }).of(cc) } catch { return cc } }

// The nights at each stop, with the day you come and the day you leave
export function nightsOf(trip) {
  let at = String(trip.startDate).slice(0, 10)
  return trip.stops.flatMap((s) => { const n = Number(s.nights) || 0; if (!n) return []; const from = at; at = plusDays(at, n); return [{ name: s.name, lat: s.lat, lng: s.lng, nights: n, from, to: at }] })
}
// Hotel search, filled in. Yaluwo gets nothing for these links.
export const hotelLinks = (s, people = 1) => [
  ['Booking.com', `https://www.booking.com/searchresults.html?${new URLSearchParams({ ss: s.name, checkin: s.from, checkout: s.to, group_adults: String(people), no_rooms: String(Math.ceil(people / 2)), group_children: '0' })}`],
  ['Google Maps', `https://www.google.com/maps/search/hotels/@${s.lat},${s.lng},14z`],
]
