import { describe, expect, test } from 'vitest'
import { shorterOrder } from '../src/lib/optimise'
import { carbonSaved } from '../src/lib/green'
import { packingFor } from '../src/lib/packing'
import { routeIdeas } from '../src/lib/budget'
import { PLACE_BY_ID } from '../src/lib/places'
import { understand } from '../src/helper/understand'
import { planRoute } from '../src/helper/planner'
import { buildDays } from '../src/lib/dayplan'
import { rainDays, rainLevel } from '../src/lib/rain'
import { minus, trainPart, trainsOn } from '../src/lib/trains'
import { TRAINS } from '../src/data/trains'
import { PHRASES } from '../src/data/phrases'
import { readFileSync } from 'node:fs'

const at = (...ids) => ids.map((id) => PLACE_BY_ID[id])

describe('shorter order', () => {
  test('puts a zigzag in order and keeps both ends', () => {
    const s = shorterOrder(at('colombo', 'ella', 'kandy', 'mirissa', 'nuwara', 'galle'))
    expect(s.stops[0].id).toBe('colombo')
    expect(s.stops.at(-1).id).toBe('galle')
    expect(s.stops).toHaveLength(6)
    expect(s.stops.findIndex((p) => p.id === 'kandy')).toBeLessThan(s.stops.findIndex((p) => p.id === 'ella'))
    expect(s.saved).toBeGreaterThan(100)
  })
  test('says nothing when the order is already good, or with few stops', () => {
    expect(shorterOrder(at('colombo', 'kandy', 'nuwara', 'ella'))).toBeNull()
    expect(shorterOrder(at('colombo', 'ella', 'kandy'))).toBeNull()
  })
  test('works with many stops', () => {
    const ids = ['colombo', 'jaffna', 'galle', 'trincomalee', 'mirissa', 'anuradhapura', 'ella', 'sigiriya', 'yala', 'kandy', 'nuwara', 'negombo']
    const s = shorterOrder(at(...ids))
    expect(new Set(s.stops.map((p) => p.id))).toEqual(new Set(ids))
  })
})

test('CO2: a van for eight saves, two people in a car do not', () => {
  expect(carbonSaved({ km: 300, people: 8, vehicle: 'VAN' })).toEqual({ kg: 132, cars: 4 })
  expect(carbonSaved({ km: 300, people: 2, vehicle: 'CAR' })).toBeNull()
  expect(carbonSaved({ km: 0, people: 8 })).toBeNull()
})

test('packing follows the route', () => {
  const hills = packingFor(at('colombo', 'nuwara')).mine.map(([id]) => id)
  expect(hills).toContain('warm')
  expect(hills).not.toContain('swim')
  expect(packingFor(at('colombo', 'mirissa')).mine.map(([id]) => id)).toContain('swim')
})

test('budget ideas are different routes of the right length', () => {
  const ideas = routeIdeas({ days: 4, interests: ['Hills'], start: PLACE_BY_ID.colombo })
  expect(ideas.length).toBeGreaterThan(2)
  expect(new Set(ideas.map((i) => i.stops.map((s) => s.place.id).sort().join())).size).toBe(ideas.length)
  for (const i of ideas) expect(i.stops.reduce((n, s) => n + s.nights, 0)).toBe(3)
})

test('a sentence becomes a route and a day plan', () => {
  const u = understand('5 days from Negombo, hills and one beach for 4 people')
  expect([u.days, u.people, u.start.id]).toEqual([5, 4, 'negombo'])
  const plan = planRoute(u)
  const stops = plan.stops.map((s) => ({ ...s.place, nights: s.nights }))
  expect(buildDays({ stops })).toHaveLength(5)
})

test('Sinhala and Tamil have the same sentences, and every {0} is kept', () => {
  const [si, ta] = ['si', 'ta'].map((l) => JSON.parse(readFileSync(new URL(`../src/i18n/${l}.json`, import.meta.url), 'utf8')))
  expect(Object.keys(si).sort()).toEqual(Object.keys(ta).sort())
  const holes = (s) => (s.match(/\{\d+\}/g) ?? []).sort().join()
  for (const [k, v] of [...Object.entries(si), ...Object.entries(ta)]) expect(holes(v), k).toBe(holes(k))
})

// ---------- Rain plan, trains, phrases ----------
const trip = [{ name: 'Colombo', lat: 6.9271, lng: 79.8612, nights: 0 }, { name: 'Kandy', lat: 7.2906, lng: 80.6337, nights: 1 }, { name: 'Ella', lat: 6.8667, lng: 81.0466, nights: 2 }]
test('rain: the right day, place and dry ideas', () => {
  const days = buildDays({ stops: trip })
  const dry = { code: 1, mm: 0, chance: 10 }
  const forecast = ['2027-02-27', '2027-02-28', '2027-03-01', '2027-03-02'].map((d, i) => ({ [d]: i === 1 ? { code: 63, mm: 14, chance: 85 } : i === 3 ? { code: 96, mm: 70, chance: 90 } : dry }))
  const wet = rainDays({ stops: trip, startDate: '2027-02-27', days, forecast })
  expect(wet.map((d) => [d.n, d.date, d.stop.name, d.level])).toEqual([[2, '2027-02-28', 'Ella', 'wet'], [4, '2027-03-02', 'Ella', 'storm']])
  expect(wet[0].ideas[0].name).toBe('Halpewatte Tea Factory, Ella')
  expect(rainLevel({ code: 61, mm: 1, chance: 90 })).toBe('dry')
})
test('a rainy day keeps to places with a roof', () => {
  const plan = { dry: { 3: 'Halpewatte Tea Factory, Ella' } }
  const day = buildDays({ stops: trip, plan })[2]
  const visits = day.items.filter((x) => x.kind === 'visit')
  expect(visits[0].title).toBe('Halpewatte Tea Factory, Ella')
  expect(visits.slice(1).every((x) => ['culture', 'city'].includes(x.place.kind))).toBe(true)
  // A place that the plan already had on another day moves to the rainy one
  const moved = buildDays({ stops: trip, plan: { dry: { 2: 'Temple of the Tooth' } } }).map((d) => d.items.filter((x) => x.title === 'Temple of the Tooth').length)
  expect(moved).toEqual([0, 1, 0, 0])
  expect(buildDays({ stops: trip })[2].items.some((x) => x.title.startsWith('Halpewatte'))).toBe(false)
})
test('trains: Wednesday is different, and the trip page finds the right part', () => {
  expect(trainsOn('2027-01-06', 'badulla').map((t) => t.no)).toEqual(['1005', '1043'])
  expect(trainsOn('2027-01-07', 'nanuoya').map((t) => t.no)).toEqual(['1016', '1006'])
  expect(minus('09:00', 210)).toBe('05:30')
  expect(trainPart({ stops: trip, startDate: '2027-01-05' })).toMatchObject({ to: 'badulla', viaKandy: true, date: '2027-01-06' })
  expect(trainPart({ stops: [trip[0], trip[1]], startDate: null })).toBe(null)
  for (const t of TRAINS) expect(t.times.map(([, x]) => x)).toEqual([...t.times.map(([, x]) => x)].sort())
})
test('every phrase has both languages, a way to say it and a sound', () => {
  const ids = PHRASES.flatMap(([, list]) => list)
  for (const p of ids) {
    expect(p.length).toBe(6)
    expect(p[2]).toMatch(/^[\u0D80-\u0DFF\u200D ,?.]+$/)
    expect(p[4]).toMatch(/^[\u0B80-\u0BFF ,?.]+$/)
  }
  for (const l of ['si', 'ta']) expect(Object.keys(JSON.parse(readFileSync(new URL(`../src/data/sounds-${l}.json`, import.meta.url))))).toEqual(ids.map((p) => p[0]))
})
