import { expect, test } from 'vitest'
globalThis.window ??= { location: { origin: 'https://demo.test' } }
const { answer } = await import('../src/demo/server.js')
const wait = (ms) => new Promise((done) => setTimeout(done, ms))

test('the demo follows a whole trip: accept, lock, book, pay, confirmed', async () => {
  const c = '/trips/DEMO-SOUTH'
  const now = async () => (await answer('GET', c)).trip
  await answer('POST', `${c}/members/205/approve`)
  expect((await now()).members).toHaveLength(3)
  await answer('POST', `${c}/lock`)
  await answer('POST', `${c}/bookings`, { vehicleId: 31 })
  expect((await now()).bookings[0].status).toBe('REQUESTED')
  await wait(3600)
  expect((await now()).bookings[0].status).toBe('ACCEPTED')
  await answer('POST', `${c}/request-payment`)
  const { checkout } = await answer('POST', `${c}/payments`, { channel: 'PAYHERE' })
  await answer('POST', `/payments/${checkout.fields.order_id}/simulate`, { outcome: 'SUCCESS' })
  await wait(5300)
  const t = await now()
  expect([t.status, t.myMoney.balance]).toEqual(['CONFIRMED', 0])
}, 20000)
test('the demo never lets a change or a personal page reach the real server', async () => {
  for (const [m, p] of [['POST', '/auth/login'], ['POST', '/me/verifications'], ['POST', '/support/tickets'], ['GET', '/me/export'], ['GET', '/admin/users'], ['POST', '/listings/1'], ['POST', '/trips/DEMO-HILLS/sos']]) await expect(answer(m, p, {}), `${m} ${p}`).rejects.toThrow()
  expect(await answer('GET', '/help')).toBeUndefined()
})
test('shared costs in the demo add up', async () => {
  const b = await answer('GET', '/trips/DEMO-HILLS/expenses')
  expect(Math.round(b.people.reduce((n, p) => n + p.balance, 0))).toBe(0)
  expect(b.total).toBe(10600)
})
