// A date for everyone, the check the day before, seats, stops on the way
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { call, createOwner, db, ok, register, resetDb, verifyNic } from './helpers.js'
import { addDays, colomboDate, setClock } from '../src/lib/time.js'
import { bestDates, forgetFreeDays, readyJob } from '../src/routes/before.js'
import { alongRoad, readLine, spread } from '../src/services/wayside.js'
import { readPlaces } from '../src/services/help.js'

let asha, nimali, kavya, outsider, code, trip
const told = async (who, type) => (await db('notifications').where({ user_id: who.user.id, type }).orderBy('id')).map((n) => n.title)
const go = (method, path, who, body = {}) => call(method, `/trips/${code}/${path}`, who.token).send(body)

before(async () => {
  await resetDb()
  const admin = await createOwner()
  let n = 0
  const person = async (name) => {
    n++
    const p = await register({ name, email: `${name.split(' ')[0].toLowerCase()}@example.lk`, phone: `07170000${String(n).padStart(2, '0')}` })
    await verifyNic(p, `1995569${String(n).padStart(5, '0')}`, admin)
    return p
  }
  asha = await person('Asha Perera')
  nimali = await person('Nimali Silva')
  kavya = await person('Kavya Raj')
  outsider = await person('Dilan Jay')
  code = ok(await call('post', '/trips', asha.token).send({ title: 'Ella by train', startDate: addDays(colomboDate(), 20), seats: 5, private: true, stops: [{ name: 'Colombo', lat: 6.9271, lng: 79.8612, nights: 0 }, { name: 'Ella', lat: 6.8667, lng: 81.0466, nights: 2 }] }), 201).code
  ok(await call('post', `/trips/${code}/submit`, asha.token))
  trip = await db('trips').where({ code }).first()
  for (const p of [nimali, kavya]) await db('trip_members').insert({ trip_id: trip.id, user_id: p.user.id, role: 'MEMBER', status: 'APPROVED' })
})
after(() => { setClock(() => new Date()); return db.destroy() })

test('a date for everyone', async () => {
  const d = (n) => addDays(colomboDate(), n)
  const run = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => d(a + i))
  assert.equal((await go('get', 'dates', outsider)).status, 403)
  ok(await go('put', 'dates', asha, { days: run(25, 40) }))
  assert.equal((await go('post', 'dates/ask', nimali)).status, 403)
  ok(await go('post', 'dates/ask', asha))
  assert.deepEqual([(await told(asha, 'DATES')).length, (await told(nimali, 'DATES')).length], [0, 1])
  ok(await go('put', 'dates', nimali, { days: [...run(30, 32), ...run(36, 38)] }))
  const v = ok(await go('put', 'dates', kavya, { days: run(36, 38) }))
  assert.deepEqual(v.best[0], { date: d(36), end: d(38), free: 3, missing: [] })
  assert.deepEqual([v.best[1].date, v.best[1].missing], [d(30), ['Kavya']])
  assert.deepEqual([v.waiting, v.count[d(36)], v.mine.length, v.length], [[], 3, 3, 3])
  assert.equal((await go('post', 'dates/choose', kavya, { date: d(36) })).status, 403)
  assert.equal((await go('post', 'dates/choose', asha, { date: d(1) })).status, 400)
  ok(await go('post', 'dates/choose', asha, { date: d(36) }))
  const t = await db('trips').where({ code }).first()
  assert.deepEqual([t.start_date, t.end_date], [d(36), d(38)])
  assert.match((await told(kavya, 'DATES')).at(-1), /the new date is/)
  await db('trips').where({ id: trip.id }).update({ status: 'CONFIRMED' })
  assert.equal(ok(await go('get', 'dates', asha)).open, false)
  assert.equal((await go('put', 'dates', kavya, { days: [] })).status, 409)
  await forgetFreeDays()
  assert.equal(await db('trip_free_days').where({ trip_id: trip.id }).first(), undefined)
  assert.deepEqual(bestDates({ from: '2027-02-01', to: '2027-02-03', length: 2, answers: [{ name: 'A', days: new Set(['2027-02-01']) }] }), [])
})

test('ready? the day before', async () => {
  const start = addDays(colomboDate(), 36)
  await db('trips').where({ id: trip.id }).update({ status: 'CONFIRMED', start_time: '06:30', meet_place: 'Fort station' })
  assert.equal((await go('put', 'ready', nimali, { answer: 'YES' })).status, 409, 'too early')
  const clock = (h) => setClock(() => new Date(`${addDays(start, -1)}T${h}:05:00+05:30`))
  clock('15'); await readyJob()
  assert.equal((await told(nimali, 'READY')).length, 0)
  clock('16'); await readyJob(); await readyJob()
  const n = await db('notifications').where({ user_id: nimali.user.id, type: 'READY' })
  assert.deepEqual([n.length, n[0].body], [1, '06:30, Fort station'])
  await db('trip_ready').insert({ trip_id: trip.id, user_id: kavya.user.id, answer: 'YES' })
  clock('20'); await readyJob(); await readyJob()
  assert.equal((await told(nimali, 'READY')).length, 2)
  assert.equal((await told(kavya, 'READY')).length, 1, 'she already answered')
  assert.equal((await told(asha, 'READY')).at(-1), 'No answer yet: Nimali')
  setClock(() => new Date())
  await db('trips').where({ id: trip.id }).update({ start_date: addDays(colomboDate(), 1), end_date: addDays(colomboDate(), 3) })
  const p = ok(await go('put', 'ready', nimali, { answer: 'PROBLEM', note: 'My bus is late' }))
  assert.deepEqual([p.list, p.yes, p.start.time], [null, 1, '06:30'], 'only the organiser sees who')
  assert.equal((await go('put', 'ready', nimali, { answer: 'PROBLEM', note: 'Call 0771234567' })).status, 400)
  assert.match((await told(asha, 'READY')).at(-1), /^Nimali has a problem/)
  assert.deepEqual(ok(await go('get', 'ready', asha)).list.map((x) => [x.name, x.answer, x.note]), [['Asha', null, null], ['Nimali', 'PROBLEM', 'My bus is late'], ['Kavya', 'YES', null]])
  ok(await go('put', 'ready', asha, { answer: 'YES' }))
  ok(await go('put', 'ready', nimali, { answer: 'YES' }))
  assert.equal((await told(asha, 'READY')).at(-1), 'Everyone is ready')
})

test('seats in the van', async () => {
  assert.equal(ok(await go('get', 'seats', asha)).open, false)
  const type = await db('vehicle_types').first()
  const [v] = await db('vehicles').insert({ owner_id: outsider.user.id, type_id: type.id, make: 'Toyota', model: 'KDH', year: 2018, plate: 'AB-1234', seats: 9, status: 'APPROVED' })
  const [b] = await db('bookings').insert({ code: 'B-SEAT', trip_id: trip.id, partner_id: outsider.user.id, kind: 'TRANSPORT', vehicle_id: v, status: 'ACCEPTED', amount: 1000, commission_rate: 12, commission: 120, partner_net: 880, price_breakdown_json: '{}' })
  const sit = (who, seat) => go('put', 'seats', who, { car: b, seat })
  ok(await sit(asha, 1))
  assert.equal((await sit(nimali, 1)).status, 409)
  assert.equal((await sit(nimali, 10)).status, 409)
  ok(await sit(nimali, 2))
  const s = ok(await sit(nimali, 4))
  assert.deepEqual(s.cars[0].taken.map((t) => [t.name, t.seat]).sort(), [['Asha', 1], ['Nimali', 4]], 'one seat each')
  assert.deepEqual(s.without, ['Kavya'])
  ok(await go('post', 'seats/front', nimali, { ask: true }))
  ok(await go('post', 'seats/front', nimali, { ask: true }))
  assert.deepEqual(await told(asha, 'SEAT'), ['Nimali asks for the front seat'])
  assert.equal((await go('post', 'seats/give', kavya, { to: nimali.user.id })).status, 409)
  const g = ok(await go('post', 'seats/give', asha, { to: nimali.user.id }))
  assert.deepEqual(g.cars[0].taken.map((t) => [t.name, t.seat]).sort(), [['Asha', 4], ['Nimali', 1]])
  assert.deepEqual(g.asks, [])
  ok(await go('delete', 'seats', asha))
  ok(await sit(kavya, 4))
  assert.equal((await go('put', 'seats', outsider, { car: b, seat: 5 })).status, 403)
})

test('stops on the way, in order and close to the road', async () => {
  assert.deepEqual(readLine('_p~iF~ps|U_ulLnnqC_mqNvxq`@'), [[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]])
  const line = [[7, 80], [7, 80.1], [7.1, 80.1]]
  const at = (id, kind, lat, lng) => ({ id, kind, lat, lng })
  const { length, places } = alongRoad(line, [at('b', 'FUEL', 7.05, 80.101), at('a', 'TOILET', 7.001, 80.03), at('far', 'CAFE', 7.05, 80.05), at('c', 'TOILET', 7.001, 80.032)])
  assert.ok(Math.abs(length - 22.1) < 0.3)
  assert.deepEqual(places.map((p) => p.id), ['a', 'c', 'b'])
  assert.ok(Math.abs(places[2].km - 16.6) < 0.3)
  assert.deepEqual(spread(places).map((p) => p.id), ['a', 'b'])
  const e = (tags) => ({ type: 'node', id: 1, lat: 7, lon: 80, tags })
  assert.deepEqual(readPlaces({ elements: [e({ amenity: 'toilets' }), e({ amenity: 'toilets', access: 'private' }), e({ amenity: 'cafe' }), e({ amenity: 'cafe', name: 'Tea' }), e({ amenity: 'fuel', name: 'Ceypetco' })] }).map((p) => p.kind), ['TOILET', 'CAFE', 'FUEL'])
  const ask = (stops) => call('post', '/way-stops').send({ stops })
  const road = [{ name: 'Colombo', lat: 6.9271, lng: 79.8612 }, { name: 'Ella', lat: 6.8667, lng: 81.0466 }]
  assert.equal((await ask(road.slice(1))).status, 400)
  await db('help_loads').insert({ ok: true, version: 2, places: 1 })
  const r = ok(await ask(road))
  assert.deepEqual([r.road, r.ready], [false, true], 'without the real road there is no list')
})
