// The driver's side of the demo: Sunil and his van, on the morning of a trip
import { PLACE_BY_ID } from '../lib/places'

const day = (n) => new Date(Date.now() + 330 * 60000 + n * 864e5).toISOString().slice(0, 10)
const at = (id) => { const p = PLACE_BY_ID[id]; return { name: p.name, lat: p.lat, lng: p.lng } }
const roadOf = (ids, km, minutes) => ({ stops: ids.map(at), km, minutes })
const VAN = { id: 31, name: 'Toyota KDH', seats: 9, base: at('colombo') }
const people = [
  { id: 1, name: 'Ruwani', in: false, atMeeting: true, phone: null }, { id: 2, name: 'Nuwan', in: false, atMeeting: true, phone: null }, { id: 3, name: 'Fathima', in: false, atMeeting: true, phone: null },
  { id: 4, name: 'Kasun', in: false, atMeeting: false, phone: null }, { id: 5, name: 'Meera', in: false, atMeeting: false, phone: null },
]
const ROADS = [roadOf(['colombo', 'kandy'], 116, 205), roadOf(['kandy', 'nuwara'], 77, 165), roadOf(['nuwara', 'ella'], 56, 120), roadOf(['ella'], 0, 0)]
const nextDate = day(9)
const jobOn = (n) => (n < 0 || n > 3 ? [] : [{
  id: 701, code: 'DEMO-HILLS', title: 'Tea hills with the office', status: 'ONGOING', vehicle: VAN.name, plate: 'DEMO 1234', day: n + 1, days: 4,
  meet: n ? null : { time: '06:00', place: 'Colombo Fort station, main gate' },
  pickups: n ? [] : [{ id: 1, name: 'Kadawatha', lat: 7.0013, lng: 79.953, at: '06:35', member: 4 }, { id: 2, name: 'Kegalle', lat: 7.2513, lng: 80.3464, at: '07:50', member: 5 }],
  road: ROADS[n], lead: null, people, started: true, mayTick: n === 0, net: 57600,
}])
let deals = []
let next = 800
const normal = 32000
const code = (path, i) => decodeURIComponent(path.split('/')[i])
const ROUTES = [
  ['GET', '/partner/day', (_p, _b, q) => {
    const date = q.date ?? day(0)
    return { date, today: day(0), jobs: jobOn(Math.round((new Date(date) - new Date(day(0))) / 864e5)), next: date < nextDate ? [{ title: 'Whales in Mirissa', date: nextDate, time: '05:30' }] : [], money: { week: 57600, month: 148500 } }
  }],
  ['POST', '/partner/day/:b/in/:m', (p) => { const x = people.find((y) => String(y.id) === code(p, 5)); x.in = true; return { name: x.name, here: people.filter((y) => y.in).length, of: people.length } }],
  ['GET', '/partner/dashboard', () => ({ next: null, steps: [], requests: [], upcoming: [{ id: 702, code: 'DEMO-B8', trip: 'Whales in Mirissa', tripCode: 'DEMO-SOUTH', startDate: nextDate, endDate: day(10), tripStatus: 'CONFIRMED', amount: 38000, net: 34200 }], earnings: { HELD: 91800, READY: 0, SENT: 0, PAID: 412300 }, vehicles: 1 })],
  ['GET', '/partner/stats', () => ({ months: [3, 5, 4, 6, 7, 4].map((trips, i) => { const d = new Date(Date.now() + 330 * 60000); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 5 + i); return { month: d.toISOString().slice(0, 7), trips, net: [96400, 161200, 128900, 203700, 241500, 148500][i] } }), accepted: 88, answered: 25, offers: { sent: 14, won: 6 }, rating: 4.9, reviews: 31 })],
  ['GET', '/partner/requests', () => ({ bookings: [] })],
  ['GET', '/partner/trips-nearby', () => ({ trips: [] })],
  ['GET', '/partner/vehicles', () => ({ vehicles: [], types: [], minPhotos: 6 })],
  ['GET', '/partner/availability', () => ({ days: [] })],
  ['GET', '/partner/bank-accounts', () => ({ accounts: [{ id: 1, bank: 'Bank of Ceylon', branch: 'Kandy', account: '••••••4821', holder: 'Sunil Perera', status: 'VERIFIED', reason: null, payoutsHoldUntil: null }] })],
  ['GET', '/partner/payouts', () => ({ payouts: [] })],
  ['GET', '/partner/empty', () => ({ first: day(5), last: day(60), ideas: [{ vehicleId: VAN.id, trip: 'Whales in Mirissa', date: day(10), from: at('mirissa'), to: at('colombo') }], vehicles: [VAN], deals })],
  ['POST', '/partner/empty/price', () => ({ km: 152, minutes: 190, normal, max: normal * 0.85, min: 1000, idea: 19200 })],
  ['POST', '/partner/empty', (_p, b) => {
    const run = b.weeks > 1 ? `r${++next}` : null
    for (let i = 0; i < b.weeks; i++) deals.push({ id: ++next, run, from: b.from.name, to: b.to.name, date: new Date(new Date(b.date).getTime() + i * 7 * 864e5).toISOString().slice(0, 10), time: b.time, price: b.price, normal, status: 'OPEN', vehicle: VAN.name, trip: null })
    return { id: next, made: b.weeks, skipped: [] }
  }],
  ['DELETE', '/partner/empty/run/:r', (p) => { deals = deals.filter((d) => d.run !== code(p, 4)); return { ok: true } }],
  ['DELETE', '/partner/empty/:id', (p) => { deals = deals.filter((d) => String(d.id) !== code(p, 3)); return { ok: true } }],
]
export const DRIVER = ROUTES.map(([method, path, fn]) => [method, new RegExp(`^${path.replace(/:\w+/g, '[^/]+')}$`), fn])
