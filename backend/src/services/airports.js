import fs from 'node:fs'

// 7,393 airports with their time zones (github.com/mwgg/Airports; the big ones come first, from Natural Earth).
const LIST = JSON.parse(fs.readFileSync(new URL('../data/airports.json', import.meta.url))).map(([code, city, name, country, lat, lng, tz, rank]) => ({ code, city, name, country, lat, lng, tz, rank }))
const BY = new Map(LIST.map((a) => [a.code, a]))
export const airport = (code) => BY.get(String(code ?? '').toUpperCase()) ?? null
export const shapeAirport = (code) => { const a = airport(code); return a && { code: a.code, city: a.city, name: a.name, country: a.country } }
// New and busy names that the list does not know by city
const ALSO = { katunayake: 'CMB', negombo: 'CMB', bandaranaike: 'CMB', heathrow: 'LHR', gatwick: 'LGW', bangalore: 'BLR', bombay: 'BOM', madras: 'MAA', saigon: 'SGN' }
const plain = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export function findAirports(q, { country = null, most = 8 } = {}) {
  const w = plain(q).trim()
  const pool = country ? LIST.filter((a) => a.country === country) : LIST
  if (!w) return pool.slice(0, most)
  const rank = (a) => (a.code.toLowerCase() === w || ALSO[w] === a.code ? 0 : plain(a.city).startsWith(w) ? 1 : plain(a.name).startsWith(w) ? 2 : plain(a.name).split(/[\s-]/).some((x) => x.startsWith(w)) ? 3 : 9)
  return pool.map((a) => [rank(a), a]).filter(([n]) => n < 9).sort((x, y) => x[0] - y[0] || x[1].rank - y[1].rank).slice(0, most).map(([, a]) => a)
}

// "2027-05-03T22:10" on the clock of a place -> the moment. Asks the zone twice, so the days when clocks change are right too.
const offsetOf = (tz, at) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(at).map((x) => [x.type, Number(x.value)]))
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(at.getTime() / 60000) * 60000
}
export function momentAt(local, tz) {
  const asUtc = new Date(`${local}:00Z`)
  const first = new Date(asUtc.getTime() - offsetOf(tz, asUtc))
  return new Date(asUtc.getTime() - offsetOf(tz, first))
}
export const clockAt = (date, tz) => new Date(new Date(date).getTime() + offsetOf(tz, new Date(date))).toISOString().slice(0, 16)
