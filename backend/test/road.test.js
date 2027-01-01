// Road reports, warnings on trips, the driver on the live map, and the numbers of shared travel
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { call, createOwner, db, ok, register, resetDb, verifyNic } from './helpers.js'
import { addDays, colomboDate } from '../src/lib/time.js'
import { clearImpact, kmFromLeg } from '../src/routes/road.js'

let admin, asha, nimali, kavya, driver, stranger, trip
const COLOMBO = { name: 'Colombo', lat: 6.9271, lng: 79.8612, nights: 0 }
const ELLA = { name: 'Ella', lat: 6.8667, lng: 81.0466, nights: 2 }
const halfway = { lat: (COLOMBO.lat + ELLA.lat) / 2, lng: (COLOMBO.lng + ELLA.lng) / 2 }
const report = (who, body = {}) => call('post', '/road-reports', who.token).send({ kind: 'LANDSLIDE', ...halfway, place: 'Near the bridge', ...body })
const vote = (who, id, still) => call('post', `/road-reports/${id}/vote`, who.token).send({ still })
const seen = async (who) => ok(await call('get', '/road-reports', who?.token)).reports
const warnings = async (who) => Number((await db('notifications').where({ user_id: who.user.id, type: 'ROAD' }).count({ n: '*' }).first()).n)

before(async () => {
  await resetDb()
  admin = await createOwner()
  const person = async (name, n, check = true) => {
    const p = await register({ name, email: `${name.split(' ')[0].toLowerCase()}@example.lk`, phone: `071400000${n}` })
    if (check) await verifyNic(p, `1995569${String(n).padStart(5, '0')}`, admin)
    return p
  }
  asha = await person('Asha Perera', 1)
  nimali = await person('Nimali Silva', 2)
  kavya = await person('Kavya Raj', 3)
  driver = await person('Sunil Bandara', 4)
  stranger = await person('Ruwan Dias', 5, false)
  const code = ok(await call('post', '/trips', asha.token).send({ title: 'Ella weekend', startDate: addDays(colomboDate(), 20), seats: 4, stops: [COLOMBO, ELLA] }), 201).code
  trip = await db('trips').where({ code }).first()
})
after(() => db.destroy())

test('a report needs a checked ID, a real place, and holds no contact details', async () => {
  assert.equal((await call('post', '/road-reports').send({ kind: 'FLOOD', ...halfway, place: 'Here' })).status, 401)
  assert.equal((await report(stranger)).status, 403)
  for (const body of [{ lat: 51.5, lng: 0 }, { kind: 'NONSENSE' }, { place: '' }, { note: 'Call me 0771234567' }]) assert.equal((await report(asha, body)).status, 400, JSON.stringify(body))
  assert.equal((await seen()).length, 0)
})

test('only trips close by, today or tomorrow, are warned, and nobody sees who wrote it', async () => {
  ok(await report(nimali), 201)
  assert.equal(await warnings(asha), 0, 'a trip in 20 days is not warned')
  await db('trips').where({ id: trip.id }).update({ status: 'ONGOING', start_date: colomboDate(), end_date: addDays(colomboDate(), 2) })
  ok(await report(nimali, { kind: 'FLOOD', lat: 9.66, lng: 80.02, place: 'Jaffna' }), 201)
  assert.equal(await warnings(asha), 0, 'Jaffna is far away')
  ok(await report(nimali, { kind: 'TREE' }), 201)
  assert.equal(await warnings(asha), 1)
  const [r] = await seen()
  assert.deepEqual(Object.keys(r).sort(), ['at', 'id', 'kind', 'lat', 'lng', 'mine', 'note', 'place', 'still', 'until', 'voted'])
  assert.equal((await report(kavya, { kind: 'TREE' })).status, 409, 'the same thing twice')
  assert.ok(kmFromLeg(halfway, COLOMBO, ELLA) < 1)
})

test('one stranger cannot close a report, two can, the writer can, and old ones disappear', async () => {
  const id = async (kind) => (await seen()).find((x) => x.kind === kind)?.id
  const tree = await id('TREE')
  assert.equal((await vote(nimali, tree, true)).status, 409, 'not your own')
  assert.equal((await vote(stranger, tree, false)).status, 403)
  ok(await vote(asha, tree, false))
  ok(await vote(asha, tree, false))
  assert.ok(await id('TREE'), 'the same person twice counts once')
  ok(await vote(kavya, tree, false))
  assert.equal(await id('TREE'), undefined)
  ok(await vote(nimali, await id('FLOOD'), false))
  assert.equal(await id('FLOOD'), undefined)
  await db('road_reports').update({ expires_at: new Date(Date.now() - 1000) })
  assert.equal((await seen()).length, 0)
})

test('the booked driver can show the van but never sees the travellers', async () => {
  const live = (who) => call('get', `/trips/${trip.code}/live`, who.token)
  const show = (who, at) => call('post', `/trips/${trip.code}/live`, who.token).send({ ...at, accuracy: 10, until: new Date(Date.now() + 36e5).toISOString() })
  assert.equal((await live(driver)).status, 403)
  const row = { trip_id: trip.id, partner_id: driver.user.id, kind: 'TRANSPORT', amount: 1000, commission_rate: 10, commission: 100, partner_net: 900, price_breakdown_json: '{}', code: 'B1' }
  await db('bookings').insert({ ...row, status: 'REQUESTED' })
  assert.equal((await show(driver, halfway)).status, 403, 'not before the booking is accepted')
  await db('bookings').update({ status: 'ACCEPTED' })
  ok(await show(asha, ELLA))
  ok(await show(driver, halfway))
  const d = ok(await live(driver))
  assert.deepEqual([d.driver, d.people.map((p) => p.name)], [true, ['Sunil']])
  const g = ok(await live(asha))
  assert.deepEqual(g.people.map((p) => [p.name, p.driver ?? false]).sort(), [['Asha', false], ['Sunil', true]])
  await db('bookings').update({ status: 'CANCELLED' })
  assert.equal((await live(driver)).status, 403)
  assert.deepEqual(ok(await live(asha)).people.map((p) => p.name), ['Asha'])
})

test('the impact page counts finished trips and people who came, without names', async () => {
  clearImpact()
  assert.deepEqual(ok(await call('get', '/impact')).trips, [])
  await db('trips').where({ id: trip.id }).update({ status: 'COMPLETED', total_km: 200 })
  await db('trip_members').where({ trip_id: trip.id }).update({ checked_in_at: new Date() })
  clearImpact()
  const body = ok(await call('get', '/impact'))
  assert.deepEqual([body.trips.length, body.trips[0].km, body.trips[0].people], [1, 200, 1])
  assert.ok(!JSON.stringify(body).match(/Asha|Ella|YLW|code/))
})
