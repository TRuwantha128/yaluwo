import { expect, test } from 'vitest'
import { READY, daysOf } from '../src/data/readyTrips'
import { PLACE_BY_ID } from '../src/lib/places'
import { weekly } from '../src/pages/trip/GoalPanel'

test('every ready-made trip has real places with photos', () => {
  expect(new Set(READY.map((r) => r.id)).size).toBe(READY.length)
  for (const r of READY) {
    expect(PLACE_BY_ID[r.cover]?.photos.length, r.cover).toBeGreaterThan(0)
    for (const [id] of r.stops) expect(PLACE_BY_ID[id], id).toBeTruthy()
    expect(daysOf(r)).toBeGreaterThan(1)
  }
})
test('the weekly part covers what is left', () => {
  const now = Date.parse('2027-01-02T12:00:00Z')
  expect(weekly(20000, '2027-01-30', now)).toBe(5000)
  expect(weekly(1010, '2027-01-03', now)).toBe(1050)
})
