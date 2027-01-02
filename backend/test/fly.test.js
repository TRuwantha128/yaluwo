// Test tickets, late flights, ready to fly, hotels and costs of a trip to another country
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { call, createOwner, db, ok as okHelper, register, resetDb, verifyNic } from './helpers.js'
import { addDays, colomboDate, setClock } from '../src/lib/time.js'
import { search } from '../src/services/testair.js'
import { flyReadyJob } from '../src/routes/away.js'

const ok = (res) => okHelper(res, res.status === 201 ? 201 : 200)
const START = addDays(colomboDate(), 40)
let asha, nimali, ravi, code, home
const go = (method, path, who, b = {}, c = code) => call(method, `/trips/${c}/${path}`, who.token).send(b)
const told = async (who, type) => (await db('notifications').where({ user_id: who.user.id, type }).orderBy('id')).map((n) => n.title)
const offers = async (from, to, date) => ok(await call('get', `/tickets/offers?from=${from}&to=${to}&date=${date}`)).offers
const JOIN = async (c, p) => db('trip_members').insert({ trip_id: (await db('trips').where({ code: c }).first()).id, user_id: p.user.id, role: 'MEMBER', status: 'APPROVED', decided_at: new Date() })

before(async () => {
  await resetDb()
  const admin = await createOwner()
  const person = async (name, n) => { const p = await register({ name, email: `${name.split(' ')[0].toLowerCase()}@example.lk`, phone: `071700010${n}` }); await verifyNic(p, `19955690001${n}`, admin); return p }
  asha = await person('Asha Perera', 1)
  nimali = await person('Nimali Silva', 2)
  ravi = await person('Ravi Kumar', 3)
  const make = async (b) => { const c = ok(await call('post', '/trips', asha.token).send({ startDate: START, seats: 4, ...b })).code; ok(await call('post', `/trips/${c}/submit`, asha.token).send({})); await JOIN(c, nimali); return c }
  code = await make({ title: 'Temples of Japan', country: 'JP', startTime: '09:00', stops: [{ name: 'Tokyo', lat: 35.6762, lng: 139.6503, nights: 1 }, { name: 'Kyoto', lat: 35.0116, lng: 135.7681, nights: 2 }] })
  home = await make({ title: 'Hills of Ella', stops: [{ name: 'Colombo', lat: 6.9271, lng: 79.8612 }, { name: 'Ella', lat: 6.8667, lng: 81.0466, nights: 1 }] })
})
after(() => { setClock(null); return db.destroy() })

test('Test Air answers the same each time, lands after it leaves, and always says it is a test', async () => {
  assert.deepEqual(search({ from: 'CMB', to: 'NRT', date: '2027-02-09' }), search({ from: 'CMB', to: 'NRT', date: '2027-02-09' }))
  for (const [a, b] of [['CMB', 'NRT'], ['CMB', 'MLE'], ['LHR', 'SYD'], ['LAX', 'CMB'], ['AKL', 'MAD'], ['DXB', 'SIN']]) for (const f of search({ from: a, to: b, date: '2027-03-28' })) {
    assert.ok(f.minutes > 40 && f.minutes < 45 * 60 && f.price > 5000, `${a} ${b} ${JSON.stringify(f)}`)
    assert.match(f.numbers, /^XX \d+/)
    assert.match(f.lands, /^2027-\d\d-\d\dT\d\d:\d\d$/)
  }
  const r = ok(await call('get', `/tickets/offers?from=CMB&to=NRT&date=${START}`))
  assert.equal(r.test, true)
  assert.equal(r.offers.length, 4)
  assert.equal((await call('get', `/tickets/offers?from=CMB&to=CMB&date=${START}`)).status, 400)
  assert.equal((await call('get', '/tickets/offers?from=CMB&to=NRT&date=2020-01-01')).status, 400)
})

test('a test ticket: signed price, names, in the trip, and never a real ticket', async () => {
  const [out] = await offers('CMB', 'NRT', addDays(START, -1))
  const [back] = await offers('NRT', 'CMB', addDays(START, 3))
  const people = [{ first: 'Asha', last: 'Perera' }, { first: 'Anne-Marie', last: "O'Neil" }]
  const buy = (b, who = asha) => call('post', '/tickets', who.token).send({ out: out.token, home: back.token, passengers: people, bags: 1, trip: code, ...b })
  const [text] = out.token.split('.')
  const cheap = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(text, 'base64url')), price: 1 })).toString('base64url')
  assert.equal((await buy({ out: `${cheap}.${out.token.split('.')[1]}` })).status, 400, 'a changed price is refused')
  assert.equal((await buy({ out: 'rubbish' })).status, 400)
  assert.equal((await buy({ out: back.token, home: out.token })).status, 400, 'home before you land')
  assert.equal((await buy({ passengers: [{ first: 'ආශා', last: 'Perera' }] })).status, 400)
  assert.equal((await buy({}, ravi)).status, 403, 'not on this trip')
  assert.equal((await call('post', '/tickets').send({})).status, 401)
  const t = ok(await buy({}))
  assert.deepEqual([t.test, t.airline, t.status, t.trip, t.flights.length, t.total], [true, 'Test Air', 'BOOKED', code, 2, (out.price + back.price) * 2 + 9500 * 2])
  assert.match(t.ref, /^T[A-Z2-9]{5}$/)
  assert.equal((await call('get', `/tickets/${t.ref}`, nimali.token)).status, 404, 'only the buyer sees it')
  const f = ok(await go('get', 'flights', nimali))
  assert.deepEqual(f.flights.map((x) => [x.test, x.people[0].test, x.people[0].booked]), [[true, true, false], [true, true, false]])
  assert.deepEqual(f.missing.OUT, ['Asha', 'Nimali'], 'a test ticket is not a ticket')
  assert.equal((await go('put', 'flights/mine', nimali, { way: 'OUT', state: 'BOOKED', flightId: f.flights[0].id })).status, 404)
  assert.equal(ok(await call('get', '/tickets', asha.token)).tickets.length, 1)
  assert.equal(ok(await call('delete', `/tickets/${t.ref}`, asha.token)).status, 'CANCELLED')
  assert.equal((await call('delete', `/tickets/${t.ref}`, asha.token)).status, 409)
  assert.equal(ok(await go('get', 'flights', asha)).flights.length, 0)
})

test('a real ticket in the trip stays when somebody tries a test ticket', async () => {
  const b = { way: 'OUT', numbers: 'UL 454', from: 'CMB', to: 'NRT', leaves: `${addDays(START, -1)}T20:15`, lands: `${START}T07:00`, price: 145000, booked: true }
  ok(await go('post', 'flights', asha, b))
  const [out] = await offers('CMB', 'NRT', addDays(START, -1))
  ok(await call('post', '/tickets', asha.token).send({ out: out.token, passengers: [{ first: 'Asha', last: 'Perera' }], trip: code }))
  assert.equal(ok(await go('get', 'flights', asha)).mine.OUT.state, 'BOOKED')
})

test('the plane is late: everyone hears it, the times change, and the organiser moves the start', async () => {
  const real = async () => ok(await go('get', 'flights', asha)).flights.find((x) => x.numbers === 'UL 454')
  const f = await real()
  assert.equal(ok(await go('get', 'flights', asha)).times.suggest, null)
  assert.equal((await go('put', `flights/${f.id}/late`, nimali, { lands: `${START}T11:00` })).status, 403)
  assert.equal((await go('put', `flights/${f.id}/late`, asha, { lands: `${addDays(START, -1)}T20:00` })).status, 400)
  const d = ok(await go('put', `flights/${f.id}/late`, asha, { lands: `${START}T11:00` }))
  assert.equal(d.times.suggest, `${START}T12:30`)
  assert.equal(d.flights.find((x) => x.id === f.id).newLands, `${START}T11:00`)
  assert.deepEqual((await told(nimali, 'FLIGHT')).slice(-1), ['UL 454 is late: it lands at 11:00'])
  ok(await go('put', `flights/${f.id}/late`, asha, { lands: `${START}T11:00` }))
  assert.equal((await told(nimali, 'FLIGHT')).filter((x) => x.includes('late')).length, 1, 'the same time is told once')
  ok(await go('post', 'flights/start', asha))
  assert.equal((await db('trips').where({ code }).first()).start_time, '12:30')
  // On the first day the trip is running already, and the start can still move
  await db('trips').where({ code }).update({ status: 'ONGOING' })
  setClock(() => new Date(`${START}T00:30:00Z`))
  ok(await go('put', `flights/${f.id}/late`, asha, { lands: `${START}T13:10` }))
  ok(await go('post', 'flights/start', asha))
  setClock(() => new Date(`${addDays(START, 1)}T03:00:00Z`))
  ok(await go('put', `flights/${f.id}/late`, asha, { lands: `${START}T15:00` }))
  assert.equal((await go('post', 'flights/start', asha)).status, 409)
  setClock(null)
  await db('trips').where({ code }).update({ status: 'BOOKING', start_time: '09:00' })
  ok(await go('put', `flights/${f.id}/late`, asha, { lands: null }))
  assert.equal((await real()).newLands, null)
  assert.match((await told(nimali, 'FLIGHT')).at(-1), /on time again/)
})

test('ready to fly: ticks, only the organiser sees names, and reminders go once to those who miss something', async () => {
  assert.equal((await go('get', 'fly-ready', ravi)).status, 403)
  assert.equal((await go('get', 'fly-ready', asha, {}, home)).status, 409)
  ok(await go('put', 'fly-ready', asha, { passport: true }))
  const a = ok(await go('put', 'fly-ready', asha, { visa: true, insurance: true }))
  assert.deepEqual([a.mine, a.ready, a.people], [{ passport: true, visa: true, insurance: true, ticket: true }, 1, 2])
  assert.deepEqual(a.list.map((x) => [x.name, x.left.length]), [['Asha', 0], ['Nimali', 4]])
  assert.equal(ok(await go('get', 'fly-ready', nimali)).list, undefined)
  assert.equal(await flyReadyJob(), 0)
  setClock(() => new Date(`${addDays(START, -13)}T06:00:00Z`))
  assert.equal(await flyReadyJob(), 1)
  assert.equal(await flyReadyJob(), 0)
  assert.deepEqual(await told(nimali, 'FLY_READY'), ['Temples of Japan starts in 13 days. Are you ready to fly?'])
  assert.deepEqual(await told(asha, 'FLY_READY'), [])
  setClock(() => new Date(`${addDays(START, -3)}T06:00:00Z`))
  assert.equal(await flyReadyJob(), 1)
  setClock(null)
})

test('hotels: links, likes, one booking for one stop', async () => {
  const add = (b) => go('post', 'hotels', asha, { stop: 'Kyoto', name: 'River Inn', url: 'https://www.booking.com/hotel/jp/river.html', price: 42000, ...b })
  for (const bad of [{ url: 'javascript:alert(1)' }, { url: 'http://x.com' }, { url: 'https://user@evil.com/' }, { stop: 'Osaka' }, { name: 'Call 0771234567' }]) assert.equal((await add(bad)).status, 400, JSON.stringify(bad))
  ok(await add())
  let d = ok(await add({ name: 'Garden House', url: '', price: 30000 }))
  assert.deepEqual(d.stops.map((s) => [s.name, s.nights]), [['Tokyo', 1], ['Kyoto', 2]])
  assert.equal(d.hotels[1].url, null)
  const [river, garden] = d.hotels
  assert.equal((await told(nimali, 'HOTEL')).length, 2)
  ok(await go('put', `hotels/${river.id}`, nimali, { state: 'BOOKED' }))
  d = ok(await go('put', `hotels/${garden.id}`, nimali, { state: 'BOOKED' }))
  assert.deepEqual(d.hotels.map((h) => h.mine), ['LIKE', 'BOOKED'])
  assert.deepEqual(d.stops[1].without, ['Asha'])
  assert.equal((await go('delete', `hotels/${garden.id}`, asha)).status, 409)
  assert.equal((await go('delete', `hotels/${river.id}`, nimali)).status, 403)
  assert.equal((await go('get', 'hotels', asha, {}, home)).status, 409)
})

test('costs: my flight, the best liked hotel, and what the group thinks', async () => {
  const c = ok(await go('put', 'costs', asha, { food: 9000, transport: 4000, other: null }))
  assert.deepEqual([c.days, c.out, c.home, c.food, c.other], [4, { price: 145000, how: 'MINE' }, { price: null, how: null }, 9000, null])
  assert.deepEqual(c.stays.map((s) => s.price), [null, 30000], "equal likes: the cheaper one")
  const n = ok(await go('get', 'costs', nimali))
  assert.deepEqual([n.out.how, n.stays[1].hotel, n.food], ['LOWEST', 'Garden House', 9000])
  assert.equal((await go('put', 'costs', asha, { food: -5, transport: 0, other: 0 })).status, 400)
})

test('my data holds the tickets, the ticks and the hotels', async () => {
  const { exportFor } = await import('../src/services/privacy.js')
  const x = await exportFor(asha.user.id)
  assert.deepEqual([x.tickets.length, x.readyToFly.length, x.hotelsAdded.length], [2, 1, 2])
})
