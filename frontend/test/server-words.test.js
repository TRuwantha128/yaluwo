import { expect, test } from 'vitest'
import { priceSteps } from '../src/lib/share.js'
import { buildDays } from '../src/lib/dayplan.js'

test('the price falls with every person, and only while there are seats', () => {
  const t = { status: 'OPEN', price: 2000, seats: 6, members: [1, 2] }
  expect(priceSteps(t)).toEqual({ people: 2, now: 6000, next: 4000, full: 2000, seats: 6, saves: 2000 })
  for (const x of [{ ...t, status: 'BOOKING' }, { ...t, price: null }, { ...t, members: [1, 2, 3, 4, 5, 6] }]) expect(priceSteps(x)).toBe(null)
})
test('the first day starts at the meeting time, the others as planned', () => {
  const stops = [{ name: 'Colombo', lat: 6.93, lng: 79.86, nights: 0 }, { name: 'Ella', lat: 6.87, lng: 81.05, nights: 1 }]
  const d = buildDays({ stops, startTime: '13:15' })
  expect(d[0].items[0]).toMatchObject({ kind: 'drive', time: 13 * 60 + 15 })
  expect(d[1].items[0]).toMatchObject({ title: 'Breakfast', time: 7 * 60 + 45 })
  expect(buildDays({ stops })[0].items[0].title).toBe('Breakfast')
})
