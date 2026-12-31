import { describe, expect, test } from 'vitest'
import { shorterOrder } from '../src/lib/optimise'
import { carbonSaved } from '../src/lib/green'
import { packingFor } from '../src/lib/packing'
import { routeIdeas } from '../src/lib/budget'
import { PLACE_BY_ID } from '../src/lib/places'
import { understand } from '../src/helper/understand'
import { planRoute } from '../src/helper/planner'
import { buildDays } from '../src/lib/dayplan'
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
