import { expect, test } from 'vitest'
import { inMoney } from '../src/lib/currency.js'
import { sunTimes } from '../src/lib/sun.js'

const hm = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`
test('the sun over Sri Lanka', () => {
  const near = (got, want) => expect(Math.abs(got - want), `${hm(got)} against ${hm(want)}`).toBeLessThanOrEqual(3)
  const jan = sunTimes('2027-01-01', 6.9271, 79.8612)
  near(jan.rise, 6 * 60 + 23); near(jan.set, 18 * 60 + 4)
  const jun = sunTimes('2027-06-21', 6.9271, 79.8612)
  near(jun.rise, 5 * 60 + 55); near(jun.set, 18 * 60 + 28)
  expect(sunTimes('2027-01-01', 6.8667, 81.0466).rise).toBeLessThan(jan.rise) // the east sees it first
})
test('prices in other money are round', () => {
  expect([inMoney(10500, 'USD', 0.002993), inMoney(1000, 'USD', 0.002993), inMoney(10500, 'JPY', 0.486452)]).toEqual(['$31', '$3', '¥5,110'])
})
