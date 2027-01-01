import { expect, test } from 'vitest'
import { budgetIn, dateIn, planFromTalk } from '../src/helper/talk'

const now = { earliest: '2027-01-06', today: new Date('2027-01-01T04:00:00Z') } // a Friday
test('a spoken trip becomes days, people, money and a date', () => {
  const p = planFromTalk('3 days in Ella with 4 friends, Rs 40,000, starting 20 January', now)
  expect([p.days, p.people, p.budget, p.startDate]).toEqual([3, 5, { amount: 40000, each: false }, '2027-01-20'])
  expect(p.stops.map((s) => s.placeRef)).toContain('ella')
  expect(p.stops.reduce((n, s) => n + s.nights, 0)).toBe(2)
  expect(planFromTalk('women only beach weekend for 6 people, 25k each', now)).toMatchObject({ days: 3, people: 6, womenOnly: true, budget: { amount: 25000, each: true }, startDate: '2027-01-08' })
  expect(planFromTalk('hello there', now)).toBeNull()
})
test('money is money, and years, people and days are not', () => {
  expect(budgetIn('a budget of 1 lakh').amount).toBe(100000)
  expect(budgetIn('LKR 65 000 for us').amount).toBe(65000)
  for (const t of ['5 days for 12 people', 'in March 2027', 'Ella']) expect(budgetIn(t)).toBeNull()
})
test('dates: never before the first day a trip may start', () => {
  const on = (t) => dateIn(t, now)
  expect(on('on the 3rd of January')).toBeNull()
  expect(on('march 5')).toBe('2027-03-05')
  expect(on('next friday')).toBe('2027-01-08')
  expect(on('next month')).toBe('2027-02-05')
  expect(on('in December')).toBe('2027-12-03')
  expect(on('31 february')).toBeNull()
  expect(on('we may go')).toBeNull()
})
