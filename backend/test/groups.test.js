// Groups of a company, trips that go again and again, the driver's day, WhatsApp numbers, and the launch list
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { call, createOwner, db, ok, png, register, resetDb, verifyNic } from './helpers.js'
import { addDays, colomboDate } from '../src/lib/time.js'
import { dayRoad } from '../src/routes/day.js'
import { runRepeat } from '../src/services/repeats.js'

const COLOMBO = { name: 'Colombo', lat: 6.9271, lng: 79.8612 }
const ELLA = { name: 'Ella', lat: 6.8667, lng: 81.0466 }
const p = {}
let admin, group, tripCode
const told = async (who, type) => (await db('notifications').where({ user_id: who.user.id, type }).orderBy('id')).map((n) => n.title)
const newTrip = async (who, over = {}) => ok(await call('post', '/trips', who.token).send({ title: 'Office hills', startDate: addDays(colomboDate(), 12), seats: 4, stops: [{ ...COLOMBO, nights: 0 }, { ...ELLA, nights: 2 }], ...over }), 201).code
const publish = async (who, code) => ok(await call('post', `/trips/${code}/submit`, who.token).send({}))
before(async () => {
  await resetDb()
  admin = await createOwner()
  for (const [i, [k, name, gender, role]] of [['asha', 'Asha Perera', 'FEMALE'], ['nimali', 'Nimali Silva', 'FEMALE'], ['ravi', 'Ravi Dias', 'MALE'], ['kavya', 'Kavya Jaya', 'FEMALE'], ['sunil', 'Sunil Bandara', 'MALE', 'DRIVER']].entries()) {
    p[k] = await register({ name, gender, email: `${k}@example.lk`, phone: `071700050${i}`, partnerRole: role ?? null })
    await verifyNic(p[k], `1995${gender === 'MALE' ? '069' : '569'}${String(i + 1).padStart(5, '0')}`, admin)
  }
})
after(() => db.destroy())

test('a group: only by its link, and taking somebody out changes the link', async () => {
  assert.equal((await call('post', '/circles', p.asha.token).send({ name: 'Call 0771234567', kind: 'COMPANY' })).status, 400)
  group = ok(await call('post', '/circles', p.asha.token).send({ name: 'Blue Lanka office', kind: 'COMPANY' }), 201)
  assert.ok(group.lead && group.joinKey)
  assert.equal((await call('get', `/circles/${group.code}`, p.nimali.token)).status, 404, 'the code alone opens nothing')
  const seen = ok(await call('get', `/circles/join/${group.joinKey}`))
  assert.deepEqual(seen, { name: 'Blue Lanka office', kind: 'COMPANY', people: 1, code: null })
  for (const who of [p.nimali, p.ravi, p.nimali]) ok(await call('post', `/circles/join/${group.joinKey}`, who.token))
  assert.deepEqual(await told(p.asha, 'CIRCLE'), ['Nimali joined the group Blue Lanka office', 'Ravi joined the group Blue Lanka office'], 'once for each person')
  assert.equal((await call('put', `/circles/${group.code}`, p.nimali.token).send({ name: 'Mine', kind: 'CLUB' })).status, 403)
  const now = ok(await call('delete', `/circles/${group.code}/people/${p.ravi.user.id}`, p.asha.token))
  assert.deepEqual(now.people.map((x) => x.name), ['Asha', 'Nimali'])
  assert.equal((await call('post', `/circles/join/${group.joinKey}`, p.ravi.token)).status, 404, 'the old link is dead')
  group = now
})
test('a trip of a group is invisible to everybody else, everywhere', async () => {
  assert.equal((await call('post', '/trips', p.ravi.token).send({ title: 'Trick', startDate: addDays(colomboDate(), 12), seats: 4, circle: group.code, stops: [COLOMBO, ELLA] })).status, 400, 'not his group')
  await call('post', '/me/alerts', p.kavya.token).send({ place: 'Ella' })
  tripCode = await newTrip(p.asha, { circle: group.code })
  await publish(p.asha, tripCode)
  assert.deepEqual(await told(p.nimali, 'CIRCLE'), ['New trip in Blue Lanka office: Office hills'])
  assert.equal((await told(p.kavya, 'ALERT')).length, 0)
  const list = async (who, q = '') => ok(await call('get', `/trips${q}`, who?.token)).trips.map((t) => t.code)
  assert.deepEqual([await list(null), await list(p.ravi), await list(p.ravi, `?circle=${group.code}`), await list(p.nimali, `?circle=${group.code}`)], [[], [], [], [tripCode]])
  assert.deepEqual(ok(await call('get', `/trips/${tripCode}`, p.ravi.token)), { trip: null, circle: true }, 'not even the name')
  assert.equal(ok(await call('get', `/trips/${tripCode}`, p.nimali.token)).trip.circle.name, 'Blue Lanka office')
  assert.equal((await call('post', `/trips/${tripCode}/join-requests`, p.ravi.token).send({ message: 'Let me in please' })).status, 403)
  ok(await call('post', `/trips/${tripCode}/join-requests`, p.nimali.token).send({ message: 'I work there too' }), 201)
})
test('the leader goes: the next one leads; the group ends: its trips stay closed', async () => {
  ok(await call('post', `/circles/${group.code}/leave`, p.asha.token))
  assert.ok(ok(await call('get', `/circles/${group.code}`, p.nimali.token)).lead)
  assert.equal((await call('post', `/trips/${tripCode}/again`, p.asha.token).send({ startDate: addDays(colomboDate(), 30) })).status >= 400, true)
  ok(await call('delete', `/circles/${group.code}`, p.nimali.token))
  const t = await db('trips').where({ code: tripCode }).first()
  assert.ok(t.private && t.join_key && !t.circle_id)
  assert.equal((await call('get', `/trips/${tripCode}`)).status, 404)
})

test('regular trips: everyone sees the dates, and followers hear about each new one', async () => {
  const code = await newTrip(p.asha, { title: 'Ella every week' })
  await publish(p.asha, code)
  ok(await call('post', `/trips/${code}/repeat`, p.asha.token).send({ every: 'WEEK', times: 4 }), 201)
  let [x] = ok(await call('get', '/regular')).trips
  assert.equal(x.every, 'WEEK')
  assert.equal(x.dates[0].date, addDays(colomboDate(), 12))
  assert.equal(x.dates.length + x.later.length, 5)
  ok(await call('post', `/regular/${x.id}/follow`, p.ravi.token))
  const rep = await db('trip_repeats').where({ id: x.id }).first()
  await db('trip_repeats').where({ id: x.id }).update({ made: rep.made - 1 })
  await runRepeat(x.id)
  assert.deepEqual(await told(p.ravi, 'REPEAT'), ['New date: Ella every week'])
  await db('trips').where({ id: rep.trip_id }).update({ private: true, join_key: 'x'.repeat(12) })
  await db('trip_repeats').where({ id: x.id }).update({ made: rep.made - 1, active: true })
  await runRepeat(x.id)
  assert.equal((await told(p.ravi, 'REPEAT')).length, 1, 'a closed trip is not told to others')
  ok(await call('delete', `/regular/${x.id}/follow`, p.ravi.token))
  await db('trips').where({ repeat_id: x.id }).update({ gender_rule: 'WOMEN' })
  ;[x] = ok(await call('get', '/regular')).trips
  assert.equal(x.organiser.firstName, 'Verified woman')
  assert.equal((await call('post', `/regular/${x.id}/follow`, p.ravi.token)).status, 403)
})

let van
test('a van that drives every week; a day that does not work is left out', async () => {
  const lic = ok(await call('post', '/me/verifications', p.sunil.token).field('type', 'LICENCE').field('number', 'B7654321').field('expiresOn', addDays(colomboDate(), 900)).attach('front', png(), 'f.png').attach('back', png(), 'b.png'), 201)
  ok(await call('post', `/admin/verifications/${lic.id}/decide`, admin.token).send({ decision: 'APPROVE' }))
  const type = ok(await call('get', '/partner/vehicles', p.sunil.token)).types.find((t) => t.code === 'VAN')
  van = ok(await call('post', '/partner/vehicles', p.sunil.token).send({ typeId: type.id, make: 'Toyota', model: 'KDH', year: 2018, plate: 'NB-7788', seats: 9, baseName: 'Colombo', baseLat: COLOMBO.lat, baseLng: COLOMBO.lng }), 201).vehicle.id
  await db('vehicles').where({ id: van }).update({ status: 'APPROVED', insurance_expires: addDays(colomboDate(), 300), licence_expires: addDays(colomboDate(), 300) })
  const date = addDays(colomboDate(), 20)
  ok(await call('put', '/partner/availability', p.sunil.token).send({ vehicleId: van, dates: [addDays(date, 7)], blocked: true }))
  const made = ok(await call('post', '/partner/empty', p.sunil.token).send({ vehicleId: van, from: COLOMBO, to: ELLA, date, time: '06:00', price: 15000, weeks: 4 }), 201)
  assert.equal(made.made, 3)
  assert.deepEqual(made.skipped.map((s) => s.date), [addDays(date, 7)])
  const [v] = ok(await call('get', '/regular')).vans
  assert.deepEqual(v.dates, [date, addDays(date, 14), addDays(date, 21)])
  assert.equal((await call('delete', `/partner/empty/run/${v.id}`, p.asha.token)).status, 403)
  ok(await call('delete', `/partner/empty/run/${v.id}`, p.sunil.token))
  assert.equal(ok(await call('get', '/regular')).vans.length, 0)
})

test('the road of one day', () => {
  const stops = [{ name: 'A', nights: 0 }, { name: 'B', nights: 0 }, { name: 'C', nights: 2 }, { name: 'D', nights: 1 }]
  const legs = [{ position: 0, km: 10, minutes: 20 }, { position: 1, km: 30, minutes: 60 }, { position: 2, km: 50, minutes: 90 }]
  const names = (d) => dayRoad(stops, legs, d).stops.map((s) => s.name).join('')
  assert.deepEqual([names(0), names(1), names(2), names(3)], ['ABC', 'C', 'CD', 'D'])
  assert.deepEqual([dayRoad(stops, legs, 0).km, dayRoad(stops, legs, 1).km, dayRoad(stops, legs, 2).minutes], [40, 0, 90])
})
test("the driver's day, and numbers only with a yes", async () => {
  const today = colomboDate()
  const code = await newTrip(p.asha, { title: 'Today to Ella' })
  const trip = await db('trips').where({ code }).first()
  await db('trip_members').insert([p.nimali, p.ravi].map((x) => ({ trip_id: trip.id, user_id: x.user.id, role: 'MEMBER', status: 'APPROVED', decided_at: new Date() })))
  await db('trips').where({ id: trip.id }).update({ status: 'CONFIRMED', start_date: today, end_date: addDays(today, 2), start_time: '06:30', meet_place: 'Fort station' })
  await db('trip_pickups').insert({ trip_id: trip.id, user_id: p.nimali.user.id, name: 'Kadawatha', lat: 7, lng: 79.95, extra_km: 1, minutes: 30, status: 'YES' })
  await db('bookings').insert({ code: 'BK-T-1', trip_id: trip.id, partner_id: p.sunil.user.id, vehicle_id: van, kind: 'TRANSPORT', status: 'ACCEPTED', amount: 40000, commission: 4000, commission_rate: 10, partner_net: 36000, price_breakdown_json: '{}', expires_at: new Date() })
  const day = async (q = '') => ok(await call('get', `/partner/day${q}`, p.sunil.token))
  let d = await day()
  const j = d.jobs[0]
  assert.equal(j.meet.place, 'Fort station')
  assert.deepEqual(j.pickups.map((x) => [x.name, x.at]), [['Kadawatha', '07:00']])
  assert.deepEqual(j.road.stops.map((s) => s.name), ['Colombo', 'Ella'])
  assert.deepEqual(j.people.map((x) => [x.name, x.atMeeting, x.phone]), [['Asha', true, null], ['Nimali', false, null], ['Ravi', true, null]])
  assert.equal(j.lead.phone, '+94717000500')
  assert.equal(d.money.month >= 0, true)
  // Ravi says yes
  let reach = ok(await call('get', `/trips/${code}/reach`, p.asha.token))
  assert.deepEqual(reach.people.map((x) => [x.name, x.phone, x.pickup?.name ?? null]), [['Nimali', null, 'Kadawatha'], ['Ravi', null, null]])
  assert.deepEqual(ok(await call('put', `/trips/${code}/reach`, p.ravi.token).send({ share: true })).people, [], 'others get no list')
  reach = ok(await call('get', `/trips/${code}/reach`, p.asha.token))
  assert.equal(reach.people[1].phone, '+94717000502')
  assert.equal((await call('get', `/trips/${code}/reach`, p.kavya.token)).status, 403)
  d = await day()
  assert.equal(d.jobs[0].people[2].phone, '+94717000502')
  // The driver ticks Nimali
  const tick = (who, m) => call('post', `/partner/day/${j.id}/in/${m}`, who.token)
  assert.equal(ok(await tick(p.sunil, j.people[1].id)).here, 1)
  assert.equal((await tick(p.asha, j.people[1].id)).status, 403)
  assert.equal((await day()).jobs[0].people[1].in, true)
  const second = (await day(`?date=${addDays(today, 1)}`)).jobs[0]
  assert.deepEqual([second.day, second.meet, second.road.stops.map((s) => s.name)], [2, null, ['Ella']])
  await db('trips').where({ id: trip.id }).update({ status: 'COMPLETED' })
  assert.equal((await day()).jobs[0].people[2].phone, null, 'over: the number is gone')
  assert.equal(ok(await call('get', `/trips/${code}/reach`, p.asha.token)).people[1].phone, null)
})

test('ready for real money: only the owner, and no secret in the answer', async () => {
  assert.equal((await call('get', '/admin/launch', p.asha.token)).status, 403)
  let l = ok(await call('get', '/admin/launch', admin.token))
  assert.equal(l.live, false)
  assert.equal(l.auto.find((a) => a.key === 'LEGAL').ok, false)
  assert.ok(!/SIM-|secret/i.test(JSON.stringify(l)))
  const was = l.ready
  l = ok(await call('put', '/admin/launch/LAWYER', admin.token).send({ done: true, note: 'Ms Fernando, 3 January' }))
  assert.equal(l.ready, was + 1)
  assert.equal(l.steps.find((s) => s.key === 'LAWYER').by, 'Owner')
  assert.equal(ok(await call('put', '/admin/launch/LAWYER', admin.token).send({ done: false })).ready, was)
  assert.equal((await call('put', '/admin/launch/NOPE', admin.token).send({ done: true })).status, 400)
})
test('my data and closing the account', async () => {
  const g = ok(await call('post', '/circles', p.kavya.token).send({ name: 'Family of Kavya', kind: 'FAMILY' }), 201)
  ok(await call('post', `/circles/join/${g.joinKey}`, p.nimali.token))
  const { closeAccount, exportFor } = await import('../src/services/privacy.js')
  assert.equal((await exportFor(p.kavya.user.id)).groups[0].name, 'Family of Kavya')
  await closeAccount(p.kavya.user.id)
  assert.deepEqual(ok(await call('get', `/circles/${g.code}`, p.nimali.token)).people.map((x) => [x.name, x.lead]), [['Nimali', true]])
})
