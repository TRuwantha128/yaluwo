// Shared expenses in other money
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { call, db, ok as okHelper, register, resetDb } from './helpers.js'
import { addDays, colomboDate } from '../src/lib/time.js'

const ok = (res) => okHelper(res, res.status === 201 ? 201 : 200)
let asha, nimali, code
const add = (b, who = asha) => call('post', `/trips/${code}/expenses`, who.token).send({ title: 'Ramen in Kyoto', category: 'FOOD', paidBy: asha.user.id, sharedWith: [asha.user.id, nimali.user.id], ...b })
before(async () => {
  await resetDb()
  asha = await register({ name: 'Asha Perera', email: 'asha@example.lk', phone: '0717000201' })
  nimali = await register({ name: 'Nimali Silva', email: 'nimali@example.lk', phone: '0717000202' })
  code = ok(await call('post', '/trips', asha.token).send({ title: 'Temples', startDate: addDays(colomboDate(), 40), seats: 4, stops: [{ name: 'Colombo', lat: 6.9271, lng: 79.8612 }, { name: 'Ella', lat: 6.8667, lng: 81.0466, nights: 1 }] })).code
  const t = await db('trips').where({ code }).first()
  await db('trips').where({ id: t.id }).update({ status: 'ONGOING', country: 'JP' })
  await db('trip_members').insert({ trip_id: t.id, user_id: nimali.user.id, role: 'MEMBER', status: 'APPROVED', decided_at: new Date() })
})
after(() => db.destroy())

test('without a rate today the rupees are needed; with them it works', async () => {
  await db('fx_rates').del()
  assert.equal((await add({ amount: 3000, currency: 'JPY' })).status, 409)
  const b = ok(await add({ amount: 3000, currency: 'JPY', rupees: 6200 }))
  assert.deepEqual([b.expenses[0].amount, b.expenses[0].currency, b.expenses[0].paid], [6200, 'JPY', 3000])
  ok(await call('delete', `/expenses/${b.expenses[0].id}`, asha.token))
})
test('yen become rupees with the rate of the day, and stay so', async () => {
  await db('fx_rates').insert({ rates: JSON.stringify({ USD: 0.0033, JPY: 0.5 }), created_at: new Date(), rate_time: new Date() })
  let b = ok(await add({ amount: 3000, currency: 'JPY' }))
  assert.equal(b.total, 6000)
  assert.deepEqual(b.settle, [{ from: String(nimali.user.id), to: String(asha.user.id), amount: 3000 }])
  await db('fx_rates').update({ rates: JSON.stringify({ USD: 0.0033, JPY: 0.25 }) })
  b = ok(await add({ amount: 1000, title: 'Tuk-tuk' }))
  assert.equal(b.total, 7000, 'rupees as before, and the old yen did not change')
  assert.equal(b.expenses[0].currency, undefined)
})
test('wrong amounts are refused', async () => {
  for (const x of [{ amount: 0 }, { amount: 0.5 }, { amount: 3000, currency: 'yen' }, { amount: 3000, currency: 'JPY', rupees: 120000 }, { amount: 9e9, currency: 'JPY' }, { amount: 6e6 }]) assert.ok([400, 409].includes((await add(x)).status), JSON.stringify(x))
  assert.equal((await add({ amount: 10, currency: 'XXX' })).status, 409, 'money nobody has')
})
