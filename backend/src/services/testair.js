import { createHash } from 'node:crypto'
import { airport, clockAt, momentAt } from './airports.js'

// "Test Air": an airline that does not exist. It answers like a real ticket seller, so the whole way from search to
// ticket can be shown. Times and prices are made up. A real seller needs the same two functions, search and book;
// see routes/tickets.js.
export const TEST_AIR = { code: 'TEST', airline: 'Test Air', test: true }
const rad = (x) => (x * Math.PI) / 180
export const kmBetween = (a, b) => 2 * 6371 * Math.asin(Math.sqrt(Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2))
// The same question always gets the same answer
const dice = (...x) => { const h = createHash('sha256').update(x.join('|')).digest(); return (i, n) => h[i] % n }
const HUBS = ['DXB', 'DOH', 'SIN', 'BKK', 'DEL', 'IST', 'LHR', 'HKG', 'NBO', 'LAX']
const air = (km) => Math.round((km / 840 * 60 + 35) / 5) * 5 // minutes in the air, with start and landing

function one(from, to, date, k, via) {
  const d = dice(from.code, to.code, date, k)
  const leaves = `${date}T${String([1, 7, 13, 20][k] + d(0, 3)).padStart(2, '0')}:${String(d(1, 12) * 5).padStart(2, '0')}`
  const start = momentAt(leaves, from.tz)
  const parts = via ? [kmBetween(from, via), kmBetween(via, to)] : [kmBetween(from, to)]
  const minutes = parts.reduce((s, km) => s + air(km), 0) + (via ? 75 + d(2, 24) * 5 : 0)
  const km = parts.reduce((a, b) => a + b, 0)
  const price = Math.round((9000 + km * (via ? 9.5 : 12.5)) * (0.85 + d(3, 40) / 100) / 500) * 500
  const no = 100 + d(4, 200) * 4 + k
  return { numbers: via ? `XX ${no}, XX ${no + 1}` : `XX ${no}`, from: from.code, to: to.code, via: via?.code ?? null, leaves, lands: clockAt(new Date(start.getTime() + minutes * 60000), to.tz), minutes, price }
}
export function search({ from, to, date }) {
  const a = airport(from)
  const b = airport(to)
  const km = kmBetween(a, b)
  const hub = HUBS.map(airport).filter((h) => h && h.code !== a.code && h.code !== b.code).map((h) => [kmBetween(a, h) + kmBetween(h, b), h]).sort((x, y) => x[0] - y[0])[0]
  const far = km > 2500 && hub[0] < km * 1.6 ? hub[1] : null
  // Nobody flies 15,000 km without a stop
  return [0, 1, 2, 3].map((k) => one(a, b, date, k, km > 14500 || (far && k % 2) ? far ?? hub[1] : null)).sort((x, y) => x.leaves.localeCompare(y.leaves))
}
export const BAG = 9500
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const book = async () => ({ ref: `T${[...createHash('sha256').update(`${Date.now()}${Math.random()}`).digest().subarray(0, 5)].map((n) => LETTERS[n % LETTERS.length]).join('')}` })
