// The live trip map: only the group, only on trip days, only as long as the person chose, and never saved
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { call, createOwner, db, ok, register, resetDb, verifyNic } from './helpers.js'
import { addDays, colomboDate } from '../src/lib/time.js'

let admin, asha, nimali, outsider, code
const until = (h = 1) => new Date(Date.now() + h * 36e5).toISOString()
const look = (who) => call('get', `/trips/${code}/live`, who.token)
const show = (who, body = {}) => call('post', `/trips/${code}/live`, who.token).send({ lat: 6.8667, lng: 81.0466, accuracy: 12.4, until: until(), ...body })

before(async () => {
  await resetDb()
  admin = await createOwner()
  const person = async (name, n) => {
    const p = await register({ name, email: `${name.split(' ')[0].toLowerCase()}@example.lk`, phone: `071300000${n}` })
    await verifyNic(p, `1995569${String(n).padStart(5, '0')}`, admin)
    return p
  }
  asha = await person('Asha Perera', 1)
  nimali = await person('Nimali Silva', 2)
  outsider = await person('Kavya Raj', 3)
  code = ok(await call('post', '/trips', asha.token).send({ title: 'Ella weekend', startDate: addDays(colomboDate(), 20), seats: 4, stops: [{ name: 'Colombo', lat: 6.9271, lng: 79.8612, nights: 0 }, { name: 'Ella', lat: 6.8667, lng: 81.0466, nights: 2 }] }), 201).code
  ok(await call('post', `/trips/${code}/submit`, asha.token))
  ok(await call('post', `/trips/${code}/join-requests`, nimali.token).send({ message: 'Hello, I love trains.' }), 201)
  const [ask] = ok(await call('get', `/trips/${code}`, asha.token)).trip.requests
  ok(await call('post', `/trips/${code}/members/${ask.memberId}/approve`, asha.token))
})
after(() => db.destroy())

test('closed before the trip, open on the trip, for the group only', async () => {
  assert.equal(ok(await look(asha)).open, false)
  assert.equal((await show(asha)).status, 409)
  await db('trips').where({ code }).update({ status: 'ONGOING' })
  for (const who of [outsider, admin]) {
    assert.equal((await look(who)).status, 403)
    assert.equal((await show(who)).status, 403)
  }
  assert.equal((await call('get', `/trips/${code}/live`)).status, 401)
  for (const bad of [{ lat: 91 }, { lng: 'x' }, { until: 'soon' }, { lat: null }]) assert.equal((await show(asha, bad)).status, 400)
  assert.equal((await show(asha, { until: until(-1) })).status, 409)
  ok(await show(asha))
  const seen = ok(await look(nimali))
  assert.deepEqual(seen.people.map((p) => [p.name, p.lat, p.lng, p.accuracy]), [['Asha', 6.8667, 81.0466, 12]])
  assert.deepEqual(Object.keys(seen.people[0]).sort(), ['accuracy', 'at', 'id', 'lat', 'lng', 'name'], 'no phone, no full name')
})

test('it ends when the person stops, when the time is over, when they leave and when the trip ends', async () => {
  const names = async () => ok(await look(asha)).people.map((p) => p.name)
  ok(await show(nimali))
  assert.deepEqual((await names()).sort(), ['Asha', 'Nimali'])
  ok(await call('delete', `/trips/${code}/live`, asha.token))
  assert.deepEqual(await names(), ['Nimali'])
  ok(await show(asha, { until: new Date(Date.now() + 400).toISOString() }))
  await new Promise((r) => setTimeout(r, 600))
  assert.deepEqual(await names(), ['Nimali'])
  await db('trip_members').where({ user_id: nimali.user.id }).update({ status: 'LEFT' })
  assert.deepEqual(await names(), [])
  assert.equal((await look(nimali)).status, 403)
  await db('trip_members').where({ user_id: nimali.user.id }).update({ status: 'APPROVED' })
  await db('trips').where({ code }).update({ status: 'COMPLETED' })
  assert.deepEqual(ok(await look(asha)), { open: false, me: String(asha.user.id), driver: false, speed: { limit: 105, road: 70, last: null }, people: [] })
  assert.equal((await show(asha)).status, 409)
})

test('a place is never written to the database', async () => {
  const tables = (await db('information_schema.columns').whereIn('column_name', ['lat', 'lng']).where({ table_schema: 'public' }).distinct('table_name')).map((r) => r.table_name)
  for (const t of tables.filter((x) => !['trip_stops', 'listings', 'places'].includes(x))) assert.equal((await db(t).where({ lat: 6.8667 })).length, 0, t)
  assert.equal((await db('audit_log').whereRaw("cast(details as text) like '%81.0466%'")).length, 0)
})
