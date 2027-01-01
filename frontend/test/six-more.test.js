import { expect, test } from 'vitest'
import { PLACE_BY_ID } from '../src/lib/places.js'
import { TICKETS } from '../src/data/tickets.js'
import { lengthOf, measure, stepAt, steps } from '../src/lib/replay.js'
import { seatRows } from '../src/lib/seats.js'
import { priceOf, ticketsOf } from '../src/lib/tickets.js'

test('every ticket belongs to a place, and says where the price is from', () => {
  for (const [id, t] of Object.entries(TICKETS)) expect([id, Boolean(PLACE_BY_ID[id]), /^https:/.test(t.url), /^202\d-\d\d$/.test(t.seen)]).toEqual([id, true, true, true])
})
test('tickets of a route', () => {
  const t = ticketsOf(['sigiriya', 'polonnaruwa', 'gal-vihara', 'ella', 'temple-of-the-tooth'], 'LK', 0.003)
  expect([t.rows.map((r) => r.id), t.total, t.unknown]).toEqual([['sigiriya', 'polonnaruwa', 'temple-of-the-tooth'], 120, 1])
  expect(ticketsOf(['sigiriya', 'peradeniya'], 'FX', 0.0035).total).toBe(13540)
  expect(priceOf(TICKETS.sigiriya, 'FX', null)).toEqual({ usd: 35 })
  expect([TICKETS.yala.lk, TICKETS.yala.fx.usd]).toEqual([177, 29.5])
})
test('the trip plays again', () => {
  const stops = [{ nights: 0 }, { nights: 2 }, { nights: 1 }]
  const list = steps({ stops, photos: [{ day: 1 }, { day: 2 }, { day: 4 }] })
  expect(list.map((x) => [x.kind, x.photos.length])).toEqual([['stop', 0], ['drive', 0], ['stop', 2], ['drive', 0], ['stop', 1]])
  expect(stepAt(list, list[1].from + 1300)).toMatchObject({ kind: 'drive', stop: 0, part: 0.5 })
  expect(stepAt(list, lengthOf(list)).part).toBe(1)
  const { marks, point } = measure([[0, 0], [3, 0], [3, 1]], [[0, 0], [3, 0], [3, 1]])
  expect([marks, point(0.5), point(1), point(0)]).toEqual([[0, 0.75, 1], [2, 0], [3, 1], [0, 0]])
})
test('seats', () => {
  expect(seatRows(4)).toEqual([[2, 3, 4]])
  expect(seatRows(9).flat()).toEqual([2, 3, 4, 5, 6, 7, 8, 9])
  expect(seatRows(25)[0]).toEqual([2, 3, null, 4, 5])
  expect(seatRows(25).flat().filter(Boolean).length).toBe(24)
})
