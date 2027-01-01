// Empty van deals, trip alerts, meeting point and pickups, access needs: the whole way with real bookings and payments
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { call, createOwner, db, ok, png, register, resetDb, verifyNic } from './helpers.js'
import { addDays, colomboDate } from '../src/lib/time.js'
import { fits } from '../src/services/alerts.js'

let admin, asha, nimali, kavya, ravi, sunil, other, stranger, van, outbound, deal, home
const COLOMBO = { name: 'Colombo', lat: 6.9271, lng: 79.8612 }
const ELLA = { name: 'Ella', lat: 6.8667, lng: 81.0466 }
const start = addDays(colomboDate(), 20)
const back = addDays(start, 2)
const told = async (who, type) => (await db('notifications').where({ user_id: who.user.id, type }).orderBy('id')).map((n) => n.title)
const see = async (code, who) => ok(await call('get', `/trips/${code}`, who?.token)).trip
const post = (who, body = {}) => call('post', '/partner/empty', who.token).send({ vehicleId: van, from: ELLA, to: COLOMBO, date: back, time: '14:00', price: 15000, ...body })

async function joinIn(code, owner, who) {
  ok(await call('post', `/trips/${code}/join-requests`, who.token).send({ message: 'Hello, I love trains.' }), 201)
  const ask = (await see(code, owner)).requests.at(-1)
  ok(await call('post', `/trips/${code}/members/${ask.memberId}/approve`, owner.token))
}
async function payAll(code, people) {
  for (const p of people) {
    const o = ok(await call('post', `/trips/${code}/payments`, p.token).send({ channel: 'PAYHERE' }))
    ok(await call('post', `/payments/${o.payment.orderId}/simulate`, p.token).send({ outcome: 'SUCCESS' }))
  }
}
async function addVan(who, plate) {
  const lic = ok(await call('post', '/me/verifications', who.token).field('type', 'LICENCE').field('number', `B${plate}`).field('expiresOn', addDays(colomboDate(), 900)).attach('front', png(), 'f.png').attach('back', png(), 'b.png'), 201)
  ok(await call('post', `/admin/verifications/${lic.id}/decide`, admin.token).send({ decision: 'APPROVE' }))
  const type = ok(await call('get', '/partner/vehicles', who.token)).types.find((t) => t.code === 'VAN')
  const id = ok(await call('post', '/partner/vehicles', who.token).send({ typeId: type.id, make: 'Toyota', model: 'KDH', year: 2018, plate, seats: 9, baseName: 'Colombo', baseLat: COLOMBO.lat, baseLng: COLOMBO.lng }), 201).vehicle.id
  await db('vehicles').where({ id }).update({ status: 'APPROVED', insurance_expires: addDays(colomboDate(), 300), licence_expires: addDays(colomboDate(), 300) })
  return id
}

before(async () => {
  await resetDb()
  admin = await createOwner()
  let n = 0
  const person = async (name, { gender = 'FEMALE', role = null, check = true } = {}) => {
    n++
    const p = await register({ name, gender, email: `${name.split(' ')[0].toLowerCase()}@example.lk`, phone: `07150000${String(n).padStart(2, '0')}`, partnerRole: role })
    if (check) await verifyNic(p, `1995${gender === 'MALE' ? '069' : '569'}${String(n).padStart(5, '0')}`, admin)
    return p
  }
  asha = await person('Asha Perera')
  nimali = await person('Nimali Silva')
  kavya = await person('Kavya Raj')
  ravi = await person('Ravi Kumar', { gender: 'MALE' })
  sunil = await person('Sunil Dias', { gender: 'MALE', role: 'DRIVER' })
  other = await person('Kamal Fernando', { gender: 'MALE', role: 'DRIVER' })
  stranger = await person('Ruwan Dias', { gender: 'MALE', check: false })
  van = await addVan(sunil, 'PH-4521')
  outbound = ok(await call('post', '/trips', asha.token).send({ title: 'Ella weekend', startDate: start, seats: 2, stops: [{ ...COLOMBO, nights: 0 }, { ...ELLA, nights: 2 }] }), 201).code
  ok(await call('post', `/trips/${outbound}/submit`, asha.token))
  await joinIn(outbound, asha, nimali)
  ok(await call('post', `/trips/${outbound}/lock`, asha.token))
  ok(await call('post', `/trips/${outbound}/bookings`, asha.token).send({ vehicleId: van }), 201)
  const [b] = ok(await call('get', '/partner/requests', sunil.token)).bookings
  ok(await call('post', `/partner/bookings/${b.id}/accept`, sunil.token))
})
after(() => db.destroy())

test('the group hears what each one pays as people join', async () => {
  const thread = (await see(outbound, asha)).threadId
  const lines = ok(await call('get', `/threads/${thread}/messages`, asha.token)).messages.map((m) => m.content)
  const trip = await db('trips').where({ code: outbound }).first()
  assert.ok(lines.includes(`Nimali joined the trip. With 2 people each pays about Rs ${Math.round(trip.price_estimate).toLocaleString('en-LK')}.`), lines.join('|'))
})

test('the system sees the empty way home, and a deal must be real', async () => {
  const d = ok(await call('get', '/partner/empty', sunil.token))
  assert.deepEqual(d.ideas.map((i) => [i.from.name, i.to.name, i.date]), [['Ella', 'Colombo', back]])
  assert.equal((await call('get', '/partner/empty', asha.token)).status, 403)
  const price = ok(await call('post', '/partner/empty/price', sunil.token).send({ vehicleId: van, from: ELLA, to: COLOMBO }))
  assert.ok(price.max < price.normal && price.idea <= price.max)
  for (const [body, status] of [[{ price: price.normal }, 400], [{ price: 10 }, 400], [{ date: addDays(colomboDate(), 2) }, 400], [{ date: addDays(start, 1) }, 409], [{ note: 'Call 0771234567' }, 400], [{ time: '25:00' }, 400], [{ to: { name: 'Ella town', lat: 6.87, lng: 81.05 } }, 400]]) assert.equal((await post(sunil, body)).status, status, JSON.stringify(body))
  assert.equal((await post(other)).status, 404, 'not his van')
})

test('alerts: only what fits, once, never to the one who made it', async () => {
  const save = (who, body) => call('post', '/me/alerts', who.token).send(body)
  assert.equal((await save(kavya, {})).status, 400)
  ok(await save(kavya, { place: 'Ella', month: back.slice(0, 7) }), 201)
  assert.equal(ok(await save(kavya, { place: 'ella', month: back.slice(0, 7), email: true }), 201).alerts.length, 1, 'the same alert again only changes it')
  ok(await save(ravi, { place: 'Jaffna' }), 201)
  ok(await save(sunil, { place: 'Ella' }), 201)
  ok(await save(nimali, { place: 'Ella', maxPrice: 600 }), 201)
  for (let i = 0; i < 4; i++) ok(await save(kavya, { maxPrice: 600 + i }), 201)
  assert.equal((await save(kavya, { maxPrice: 900 })).status, 409)
  const id = ok(await call('get', '/me/alerts', ravi.token)).alerts[0].id
  assert.equal((await call('delete', `/me/alerts/${id}`, kavya.token)).status, 404, "somebody else's")
  deal = ok(await post(sunil), 201).id
  assert.deepEqual([(await told(kavya, 'ALERT')).length, (await told(ravi, 'ALERT')).length, (await told(sunil, 'ALERT')).length, (await told(nimali, 'ALERT')).length], [1, 0, 0, 0])
  const x = { stops: [ELLA], date: back, price: 5000, tags: ['Hiking'], access: ['SLOW'], women: false }
  assert.ok(fits({ tag: 'Hiking', access: 'SLOW', max_price: 5000 }, x))
  assert.ok(fits({ place: 'Little Adam', lat: 6.87, lng: 81.06 }, x), 'close to a stop')
  for (const a of [{ tag: 'Surf' }, { access: 'WHEELCHAIR' }, { women: true }, { max_price: 4999 }, { month: '2020-01' }, { place: 'Galle', lat: 6.03, lng: 80.21 }]) assert.ok(!fits(a, x), JSON.stringify(a))
})

test('everyone sees the deal, without the number plate; one group gets it', async () => {
  assert.equal((await post(sunil)).status, 409, 'one a day')
  const res = ok(await call('get', '/van-deals'))
  const d = res.deals[0]
  assert.equal(res.deals.length, 1)
  assert.ok(d.saves >= 15 && d.price === 15000)
  assert.equal(d.each, 1750) // 15,000 and 5% shared by 9
  assert.ok(!JSON.stringify(res).match(/PH-4521|Dias|example\.lk|\+94/))
  const take = (who, body = { seats: 4 }) => call('post', `/van-deals/${deal}/take`, who.token).send(body)
  assert.equal((await take(stranger)).status, 403)
  assert.equal((await take(sunil)).status, 409)
  assert.equal((await take(kavya, { seats: 12 })).status, 400)
  assert.equal((await take(ravi, { seats: 4, genderRule: 'WOMEN' })).status, 400)
  const both = await Promise.all([take(kavya), take(ravi)])
  assert.deepEqual(both.map((r) => r.status).sort(), [201, 409], 'two at the same moment')
  if (both[1].status === 201) [kavya, ravi] = [ravi, kavya]
  home = both.find((r) => r.status === 201).body.code
  const t = await see(home)
  assert.deepEqual([t.status, t.price, t.startTime, t.deal.price, t.startDate], ['OPEN', 3937.5, '14:00', 15000, back])
  assert.equal(t.meetPlace, undefined)
  assert.equal(ok(await call('get', '/van-deals')).deals.length, 0)
  assert.equal((await told(sunil, 'DEAL')).length, 1)
})

test('while the van is promised, no other group can book it on that day', async () => {
  const c = ok(await call('post', '/trips', nimali.token).send({ title: 'Galle day', startDate: back, seats: 2, stops: [{ ...COLOMBO, nights: 0 }, { name: 'Galle', lat: 6.03, lng: 80.21, nights: 1 }] }), 201).code
  ok(await call('post', `/trips/${c}/submit`, nimali.token))
  assert.deepEqual(ok(await call('get', `/trips/${c}/partners`, nimali.token)).vehicles, [])
  ok(await call('post', `/trips/${c}/cancel`, nimali.token).send({ reason: 'Only a test' }))
})

test('the trip fills, the driver is booked at the deal price, everyone pays, it is confirmed', async () => {
  await joinIn(home, kavya, ravi)
  ok(await call('post', `/trips/${home}/lock`, kavya.token))
  const { vehicles } = ok(await call('get', `/trips/${home}/partners`, kavya.token))
  assert.deepEqual(vehicles.map((v) => [v.vehicleId, v.price, v.deal]), [[van, 15000, true]])
  const [offer] = ok(await call('get', `/trips/${home}/offers`, kavya.token)).offers
  assert.equal(offer.price, 15000)
  ok(await call('post', `/offers/${offer.id}/accept`, kavya.token))
  assert.equal((await call('delete', `/partner/empty/${deal}`, sunil.token)).status, 409, 'booked now')
  ok(await call('post', `/trips/${home}/request-payment`, kavya.token))
  await payAll(home, [kavya, ravi])
  assert.equal((await see(home, kavya)).status, 'CONFIRMED')
  const payout = await db('payouts').where({ trip_id: (await db('trips').where({ code: home }).first()).id }).first()
  assert.deepEqual([payout.gross, payout.status], [15000, 'HELD'])
  // The first job is paid too and keeps its own day in the calendar
  ok(await call('post', `/trips/${outbound}/request-payment`, asha.token))
  await payAll(outbound, [asha, nimali])
  assert.equal((await see(outbound, asha)).status, 'CONFIRMED')
  const first = await db('bookings').where({ trip_id: (await db('trips').where({ code: outbound }).first()).id, status: 'ACCEPTED' }).first()
  assert.equal(Number((await db('availability').where({ booking_id: first.id }).count({ n: '*' }).first()).n), 3)
})

test('meeting point and pickup: for the group and its driver, and only on the road', async () => {
  const meet = (who, body) => call('put', `/trips/${outbound}/meeting`, who.token).send({ time: '06:30', place: 'Fort station, big clock', ...body })
  assert.equal((await meet(nimali)).status, 403)
  assert.equal((await meet(asha, { time: '6.30' })).status, 400)
  assert.equal((await meet(asha, { place: 'Call 0771234567' })).status, 400)
  ok(await meet(asha))
  assert.deepEqual(await told(sunil, 'MEETING'), ['Ella weekend: meet at 06:30'])
  const pick = (who, body = { name: 'Avissawella', lat: 6.9519, lng: 80.2105 }) => call('post', `/trips/${outbound}/pickup`, who.token).send(body)
  assert.equal((await pick(ravi)).status, 403)
  assert.equal((await pick(nimali, { name: 'Jaffna', lat: 9.66, lng: 80.02 })).status, 400)
  const p = ok(await pick(nimali), 201).pickups[0]
  assert.deepEqual([p.status, p.mine, p.extraKm <= 12, p.at > '06:30'], ['ASKED', true, true, true])
  assert.deepEqual((await see(outbound, sunil)).pickups, [], 'the driver sees only what the organiser said yes to')
  assert.equal((await call('post', `/trips/${outbound}/pickups/${p.id}`, nimali.token).send({ ok: true })).status, 403)
  ok(await call('post', `/trips/${outbound}/pickups/${p.id}`, asha.token).send({ ok: true }))
  const d = await see(outbound, sunil)
  assert.deepEqual([d.meetPlace, d.pickups.map((x) => [x.name, x.who])], ['Fort station, big clock', [['Avissawella', 'Nimali']]])
  const visitor = await see(outbound)
  assert.deepEqual([visitor.meetPlace, visitor.pickups, visitor.startTime], [undefined, undefined, '06:30'])
  assert.equal((await call('put', `/trips/${home}/meeting`, kavya.token).send({ time: '09:00', place: 'Ella station' })).status, 409, 'the van leaves at 14:00')
  ok(await call('put', `/trips/${home}/meeting`, kavya.token).send({ time: '14:00', place: 'Ella station' }))
  ok(await call('delete', `/trips/${outbound}/pickup`, nimali.token))
  assert.deepEqual((await see(outbound, sunil)).pickups, [])
})

test('the group gives up: the deal is for sale again; the driver gives up: the trip stays at the normal price', async () => {
  const day = addDays(start, 15)
  const id = ok(await post(sunil, { date: day }), 201).id
  const take = async () => ok(await call('post', `/van-deals/${id}/take`, nimali.token).send({ seats: 3 }), 201).code
  let c = await take()
  ok(await call('post', `/trips/${c}/cancel`, nimali.token).send({ reason: 'Plans changed' }))
  assert.equal((await db('van_deals').where({ id }).first()).status, 'OPEN')
  c = await take()
  const before = (await see(c)).price
  ok(await call('delete', `/partner/empty/${id}`, sunil.token))
  const t = await see(c, nimali)
  assert.deepEqual([t.status, t.deal, t.price > before], ['OPEN', null, true])
  assert.equal((await told(nimali, 'DEAL')).length, 1)
  assert.deepEqual(ok(await call('get', `/trips/${c}/offers`, nimali.token)).offers, [])
})

test('access: a trip says what it offers, a driver says what fits, and alerts find it', async () => {
  assert.equal((await call('put', `/partner/vehicles/${van}/access`, other.token).send({ access: ['WHEELCHAIR'] })).status, 404)
  assert.equal((await call('put', `/partner/vehicles/${van}/access`, sunil.token).send({ access: ['ROCKET'] })).status, 400)
  ok(await call('put', `/partner/vehicles/${van}/access`, sunil.token).send({ access: ['WHEELCHAIR', 'HELP'] }))
  const cheap = await addVan(other, 'PH-4522')
  await db('vehicles').where({ id: van }).update({ base_lat: 7.0, base_lng: 79.9 }) // costs a little more
  // The two who raced for the van may have changed places, and then this one already has five alerts
  await db('trip_alerts').where({ user_id: ravi.user.id }).del()
  ok(await call('post', '/me/alerts', ravi.token).send({ access: 'WHEELCHAIR' }), 201)
  const before = (await told(ravi, 'ALERT')).length
  const c = ok(await call('post', '/trips', asha.token).send({ title: 'Slow Kandy', startDate: addDays(start, 20), seats: 3, access: ['WHEELCHAIR', 'SLOW'], stops: [{ ...COLOMBO, nights: 0 }, { name: 'Kandy', lat: 7.29, lng: 80.63, nights: 1 }] }), 201).code
  ok(await call('post', `/trips/${c}/submit`, asha.token))
  assert.equal((await told(ravi, 'ALERT')).length, before + 1)
  assert.deepEqual((await see(c)).access, ['WHEELCHAIR', 'SLOW'])
  assert.deepEqual(ok(await call('get', `/trips/${c}/partners`, asha.token)).vehicles.map((v) => v.vehicleId), [van, cheap])
})

test('the job before is cancelled: an open deal ends, and a person can take everything with them', async () => {
  const mine = ok(await call('get', '/me/export', kavya.token))
  assert.ok((mine.tripAlerts ?? mine.data?.tripAlerts ?? []).length > 0)
  const c = ok(await call('post', '/trips', asha.token).send({ title: 'Second Ella', startDate: addDays(start, 30), seats: 2, stops: [{ ...COLOMBO, nights: 0 }, { ...ELLA, nights: 1 }] }), 201).code
  ok(await call('post', `/trips/${c}/submit`, asha.token))
  await joinIn(c, asha, nimali)
  ok(await call('post', `/trips/${c}/lock`, asha.token))
  const id = ok(await post(sunil, { date: addDays(start, 31) }), 201).id // posted before the job came
  ok(await call('post', `/trips/${c}/bookings`, asha.token).send({ vehicleId: van }), 201)
  const b = ok(await call('get', '/partner/requests', sunil.token)).bookings.find((x) => x.status === 'REQUESTED')
  ok(await call('post', `/partner/bookings/${b.id}/accept`, sunil.token))
  assert.deepEqual(await db('van_deals').where({ id }).first('status', 'source_booking_id'), { status: 'OPEN', source_booking_id: b.id })
  ok(await call('post', `/trips/${c}/cancel`, asha.token).send({ reason: 'Plans changed' }))
  assert.equal((await db('van_deals').where({ id }).first()).status, 'WITHDRAWN')
})
