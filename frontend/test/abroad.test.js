// Trips in other countries: regions, flights and the day plan around a landing
import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import FILES from '../src/data/regionFiles.json'
import { dayGap, flightTimes, hotelLinks, isAway, nightsOf, plusDays, searchLinks } from '../src/lib/abroad'
import { buildDays } from '../src/lib/dayplan'
import { allPlaces, regionAt } from '../src/lib/regions'
import { COUNTRIES, COUNTRY } from '../src/lib/world'
import { makeGame } from '../src/pages/world/GuessPage'
import { tabOf } from '../src/pages/trip/TripTabs'

const files = {}
const regions = (cc) => {
  const n = FILES[cc]
  files[n] ??= JSON.parse(readFileSync(new URL(`../public/regions/${n}.json`, import.meta.url), 'utf8'))
  return files[n][cc].map((r) => ({ id: r.id, name: r.name, rings: r.rings.map((f) => f.reduce((o, v, i) => (i % 2 ? o[o.length - 1].push(v) : o.push([v]), o), [])) }))
}
const where = (cc, lat, lng) => { const l = regions(cc); return l.find((r) => r.id === regionAt(l, lat, lng))?.name }

test('the region files hold regions with shapes, and places fall into the right one', () => {
  const have = COUNTRIES.filter((c) => FILES[c.cc])
  expect(have.length).toBeGreaterThan(170)
  for (const c of have) for (const r of regions(c.cc)) expect(Boolean(r.name && r.rings.length && r.rings[0].length > 2), `${c.cc} ${r.id}`).toBe(true)
  expect(where('JP', 35.0142, 135.7481)).toMatch(/Ky/)
  expect(where('FR', 48.8584, 2.2945)).toMatch(/Paris|France/)
  expect(where('IN', 27.1751, 78.0421)).toMatch(/Uttar/)
  expect(regionAt(regions('JP'), 0, 0)).toBe(null)
})
test('our own places come first and nothing is there twice', () => {
  const c = COUNTRY.JP
  const more = [{ id: 'Q1', name: c.places[0].name, title: c.places[0].title, lat: 1, lng: 2, about: 'x' }, { id: 'Q2', name: 'New place', title: 'New place', lat: 3, lng: 4 }]
  const l = allPlaces(c, more)
  expect(l.length).toBe(c.places.length + 1)
  expect(l[0].lat).toBe(1)
  expect(l.at(-1).id).toBe('Q2')
})
test('the flight search opens with the airports, the dates and the people', () => {
  const [g, s] = searchLinks({ from: 'CMB', to: 'NRT', out: '2027-02-09', back: '2027-02-14', people: 4 })
  expect(decodeURIComponent(g[1])).toContain('Flights from CMB to NRT on 2027-02-09 through 2027-02-14 for 4 adults')
  expect(s[1]).toContain('/cmb/nrt/270209/270214/?adultsv2=4')
  expect([plusDays('2027-02-28', 1), dayGap('2027-02-27', '2027-03-02')]).toEqual(['2027-03-01', 3])
})
test('the plan waits for the landing and ends in time for the flight home', () => {
  const stops = [{ name: 'Nijō Castle', lat: 35.0142, lng: 135.7481, nights: 1 }, { name: 'Sensō-ji', lat: 35.7147, lng: 139.7966, nights: 0 }]
  expect(isAway(stops)).toBe(true)
  const f = flightTimes({ startDate: '2027-02-10', endDate: '2027-02-11' }, { readyLocal: '2027-02-10T12:30', landsLocal: '2027-02-10T11:00', airportBy: '2027-02-11T15:00' })
  expect(f).toEqual({ lands: '11:00', by: '15:00' })
  const days = buildDays({ stops, flights: f })
  const first = days[0].items
  expect(first[0].title).toBe('The last plane lands')
  expect(first.some((x) => x.title === 'Breakfast')).toBe(false)
  const last = days.at(-1).items
  const end = last.find((x) => x.title === 'Be at the airport')
  expect(end.time).toBe(15 * 60)
  expect(last.every((x) => x.time <= end.time)).toBe(true)
})
test('two friends get the same photos, and the right country is always there', () => {
  expect(makeGame(77)).toEqual(makeGame(77))
  for (let s = 1; s < 200; s++) {
    const g = makeGame(s)
    expect(g.length).toBe(8)
    for (const r of g) { expect(new Set(r.options).size).toBe(4); expect(r.options.some((cc) => COUNTRY[cc].places.includes(r.place))).toBe(true) }
  }
})
test('the flights are in the plan tab', () => { expect(tabOf('flights')).toBe('plan') })
test('a long way in another country is not a day in a van, and the night comes last', () => {
  const stops = [{ name: 'Tokyo', lat: 35.6762, lng: 139.6503, nights: 1 }, { name: 'Kyoto', lat: 35.0116, lng: 135.7681, nights: 1 }]
  const days = buildDays({ stops, legs: [{ km: 468, minutes: 738 }] })
  const items = days[1].items
  expect(items.find((x) => x.kind === 'drive').text).toBe('468 km. By train or plane often about 4 hours. Check the real time.')
  for (const d of days.slice(0, -1)) expect(d.items.at(-1).kind).toBe('sleep')
})
test('hotel search gets the right nights', () => {
  const n = nightsOf({ startDate: '2027-02-27', stops: [{ name: 'Tokyo', nights: 2, lat: 1, lng: 2 }, { name: 'Nara', nights: 0 }, { name: 'Kyoto', nights: 1, lat: 1, lng: 2 }] })
  expect(n.map((x) => [x.name, x.from, x.to])).toEqual([['Tokyo', '2027-02-27', '2027-03-01'], ['Kyoto', '2027-03-01', '2027-03-02']])
  const u = new URL(hotelLinks(n[1], 3)[0][1])
  expect([u.hostname, u.searchParams.get('checkin'), u.searchParams.get('no_rooms')]).toEqual(['www.booking.com', '2027-03-01', '2'])
})
test('the saved trip keeps my flights when a later save knows less', async () => {
  const store = {}
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v }, removeItem: (k) => { delete store[k] } }
  const { readPass, savePass } = await import('../src/lib/pass')
  const trip = { code: 'YLW-1', title: 'x', status: 'BOOKING', startDate: '2027-02-27', stops: [], members: [], country: 'JP' }
  savePass(trip, 'Asha', { flights: [{ numbers: 'UL 454' }], hotels: [], sos: '110 / 119' })
  savePass(trip, 'Asha')
  expect([readPass('ylw-1').flights[0].numbers, readPass('YLW-1').sos]).toEqual(['UL 454', '110 / 119'])
})
