import { expect, test } from 'vitest'
import { PLACES } from '../src/lib/places.js'
import { districtOf, frameOf, stampsFrom } from '../src/lib/stamps.js'

test('a stop without our own place number still finds its district', () => {
  const wrong = PLACES.filter((p) => ![p.district, ...(p.also ?? [])].includes(districtOf({ lat: p.lat, lng: p.lng })))
  // The drawn borders are simplified, so a place on a border can fall on the other side
  expect(wrong.map((p) => `${p.id}:${p.district}>${districtOf({ lat: p.lat, lng: p.lng })}`).length).toBeLessThan(PLACES.length * 0.12)
  expect(districtOf({ lat: 6.9271, lng: 79.8612 })).toBe('colombo')
  expect(districtOf({ lat: 9.6615, lng: 80.0255 })).toBe('jaffna')
  expect(districtOf({ lat: 3, lng: 70 })).toBe(null)
})
test('the first trip to a district gives the stamp', () => {
  const s = stampsFrom([{ code: 'A', title: 'a', date: '2026-01-01', stops: [{ placeRef: 'kandy' }] }, { code: 'B', title: 'b', date: '2026-02-01', stops: [{ placeRef: 'kandy' }, { placeRef: 'ella' }] }])
  expect([s.kandy.code, s.badulla.code, Object.keys(s).length]).toEqual(['A', 'B', 2])
  expect(frameOf('kandy').split(' ').map(Number).every(Number.isFinite)).toBe(true)
})
