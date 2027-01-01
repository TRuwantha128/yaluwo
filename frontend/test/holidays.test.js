import { expect, test } from 'vitest'
import { EVENTS, HOLIDAYS, YEAR } from '../src/data/holidays.js'
import { longWeekend, onTheseDays } from '../src/lib/holidays.js'
import { PLACE_BY_ID } from '../src/lib/places.js'

test('the list is in order, once per day, in one year, and every event place exists', () => {
  const days = HOLIDAYS.map(([d]) => d)
  expect(days).toEqual([...new Set(days)].sort())
  expect(days.every((d) => d.startsWith(`${YEAR}-`) && !Number.isNaN(Date.parse(d)))).toBe(true)
  expect(HOLIDAYS.filter(([, , k]) => k === 'poya').length).toBeGreaterThanOrEqual(12)
  for (const e of EVENTS) for (const p of e.places ?? []) expect(PLACE_BY_ID[p], p).toBeTruthy()
})
test('long weekends', () => {
  expect(longWeekend('2027-01-15')).toEqual({ from: '2027-01-15', to: '2027-01-17', days: 3 }) // a Friday
  expect(longWeekend('2027-02-04')).toBe(null) // a Thursday
})
test('a trip hears about its own days and places only', () => {
  const kandy = PLACE_BY_ID.kandy ?? PLACE_BY_ID['temple-of-the-tooth']
  const names = (r) => r.events.map((e) => e.id)
  expect(names(onTheseDays('2027-08-10', '2027-08-12', [kandy]))).toContain('kandy')
  expect(names(onTheseDays('2027-08-10', '2027-08-12', [{ lat: 5.95, lng: 80.46 }]))).toEqual([])
  expect(onTheseDays('2027-05-18', '2027-05-19', []).holidays.map((h) => h.name)).toEqual(['Vesak Poya'])
  expect(onTheseDays('2027-06-01', '2027-06-03', [])).toEqual({ holidays: [], events: [], long: null })
})
