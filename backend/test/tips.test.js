// Tips for places, saving together, village hosts
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { call, createOwner, db, ok as okHelper, register, resetDb } from './helpers.js'
import { addDays, colomboDate } from '../src/lib/time.js'
import { goalJob } from '../src/routes/tips.js'

const ok = (res) => okHelper(res, res.status === 201 ? 201 : 200)
const p = []
let code, trip, admin
before(async () => {
  await resetDb()
  admin = await createOwner()
  for (const [i, n] of ['Asha Perera', 'Nimali Silva', 'Kavya Dias', 'Ruwan Jaya', 'Sunil Bandara'].entries()) p.push(await register({ name: n, email: `p${i}@example.lk`, phone: `071700040${i}` }))
  code = ok(await call('post', '/trips', p[0].token).send({ title: 'Hills', startDate: addDays(colomboDate(), 40), seats: 4, stops: [{ name: 'Colombo', lat: 6.9271, lng: 79.8612 }, { name: 'Ella', lat: 6.8667, lng: 81.0466, nights: 1, placeRef: 'ella' }] })).code
  await db('trips').where({ code }).update({ status: 'OPEN' })
  trip = await db('trips').where({ code }).first()
  await db('trip_members').insert({ trip_id: trip.id, user_id: p[1].user.id, role: 'MEMBER', status: 'APPROVED', decided_at: new Date() })
})
after(() => db.destroy())

test('saving together: others see only who is ready', async () => {
  const due = addDays(colomboDate(), 6)
  const put = (who, path, body) => call('put', `/trips/${code}/goal${path}`, who.token).send(body)
  assert.equal((await put(p[1], '/mine', { amount: 100 })).status, 409)
  assert.equal((await put(p[1], '', { amount: 20000, due })).status, 403)
  assert.equal((await put(p[0], '', { amount: 20000, due: addDays(colomboDate(), 41) })).status, 400)
  assert.equal((await call('get', `/trips/${code}/goal`, p[2].token)).status, 403)
  ok(await put(p[0], '', { amount: 20000, due }))
  ok(await put(p[1], '/mine', { amount: 7345 }))
  let g = ok(await call('get', `/trips/${code}/goal`, p[0].token))
  assert.ok(!JSON.stringify(g).includes('7345'))
  assert.deepEqual(g.people.map((x) => x.ready), [false, false])
  ok(await put(p[0], '/mine', { amount: 20000 }))
  assert.equal(await goalJob(), 1, 'only the person who is not ready')
  assert.equal(await goalJob(), 0, 'once')
  g = ok(await put(p[1], '/mine', { amount: 20000 }))
  assert.deepEqual(g.people.map((x) => x.ready), [true, true])
  assert.equal(ok(await call('delete', `/trips/${code}/goal`, p[0].token)).goal, null)
})
test('tips only from people who were there; three reports hide, the team decides', async () => {
  const write = (who, text) => call('put', '/places/ella/tips', who.token).send({ text })
  assert.equal((await write(p[0], 'Go before seven in the morning')).status, 403, 'not been there yet')
  await db('trips').where({ id: trip.id }).update({ status: 'COMPLETED' })
  assert.equal((await write(p[0], 'Go before seven in the morning')).status, 403, 'did not check in')
  await db('trip_members').where({ trip_id: trip.id }).update({ checked_in_at: new Date() })
  assert.equal((await write(p[0], 'Call me on 0771234567 please')).status, 400)
  assert.equal(ok(await write(p[0], 'Go before seven in the morning')).tips.length, 1)
  assert.equal(ok(await write(p[0], 'Go before six in the morning')).tips[0].text, 'Go before six in the morning')
  const open = ok(await call('get', '/places/ella/tips'))
  assert.deepEqual([open.tips[0].by, open.may, open.my], ['Asha', false, null])
  const id = open.tips[0].id
  assert.equal((await call('post', `/tips/${id}/report`, p[0].token)).status, 409)
  for (const w of [p[1], p[2], p[2]]) ok(await call('post', `/tips/${id}/report`, w.token))
  assert.equal(ok(await call('get', '/places/ella/tips')).tips.length, 1, 'two people are not three')
  ok(await call('post', `/tips/${id}/report`, p[3].token))
  assert.equal(ok(await call('get', '/places/ella/tips')).tips.length, 0)
  const rep = ok(await call('get', '/admin/reports', admin.token)).reports
  assert.equal(rep.length, 3)
  assert.match(rep[0].target.message, /before six/)
  ok(await call('post', `/admin/reports/${rep[0].id}/decide`, admin.token).send({ decision: 'DISMISS' }))
  assert.equal(ok(await call('get', '/places/ella/tips')).tips.length, 1)
  assert.equal(ok(await call('get', '/admin/reports', admin.token)).reports.length, 0)
  ok(await call('post', `/tips/${id}/report`, p[4].token))
  const [last] = ok(await call('get', '/admin/reports', admin.token)).reports
  ok(await call('post', `/admin/reports/${last.id}/decide`, admin.token).send({ decision: 'UPHOLD' }))
  assert.equal((await write(p[0], 'The same thing one more time')).status, 409)
})
test('a village host is a listing and is booked as an activity', async () => {
  const host = await register({ name: 'Malini Host', email: 'host@example.lk', phone: '0717000410', partnerRole: 'SUPPLIER' })
  const kinds = ok(await call('get', '/partner/listings', host.token)).kinds
  assert.ok(kinds.includes('MAKER'))
  const l = ok(await call('post', '/partner/listings', host.token).send({ kind: 'MAKER', name: 'Mask carving with Malini', description: 'See how a mask is carved and painted, then try it.', placeName: 'Ella', lat: 6.8667, lng: 81.0466 })).listing
  ok(await call('put', `/partner/listings/${l.id}/items`, host.token).send({ items: [{ name: 'Workshop', unit: 'PERSON', price: 1500, capacity: 1, quantity: 10 }] }))
  await db('listings').where({ id: l.id }).update({ status: 'APPROVED' })
  await db('users').where({ id: host.user.id }).update({ id_verified_at: new Date() })
  await db('trips').where({ id: trip.id }).update({ status: 'BOOKING' })
  const near = ok(await call('get', `/trips/${code}/services`, p[0].token))
  assert.equal(near.stops[1].listings[0].kind, 'MAKER')
  const day = near.stops[1].from
  ok(await call('post', `/trips/${code}/services`, p[0].token).send({ listingId: l.id, from: day, to: day, items: [{ itemId: near.stops[1].listings[0].items[0].id, quantity: 1 }] }))
  const b = await db('bookings').where({ listing_id: l.id }).first()
  assert.deepEqual([b.kind, Number(b.amount)], ['ACTIVITY', 3000])
  assert.equal(ok(await call('get', '/listings?kinds=MAKER')).listings.length, 1)
})
