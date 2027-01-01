// Trips in other countries, flights and times, vans from the airport, languages, and the lists of places
import { test, before, after } from 'node:test'
import http from 'node:http'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { call, createOwner, db, ok as okHelper, register, resetDb, verifyNic } from './helpers.js'
import { addDays, colomboDate, setClock } from '../src/lib/time.js'
import { airport, clockAt, findAirports, momentAt } from '../src/services/airports.js'
import { wayMatches } from '../src/services/arrivals.js'
import { isHere } from '../src/services/worldplaces.js'
import { countryZone } from '../src/lib/countries.js'
import { env } from '../src/config/env.js'
import { runJobs } from '../src/jobs/scheduler.js'

const ok = (res) => okHelper(res, res.status === 201 ? 201 : 200)
let asha, nimali, ravi, kavya, code
const START = addDays(colomboDate(), 40)
const KYOTO = { name: 'Kyoto', lat: 35.0116, lng: 135.7681, nights: 2 }
const TOKYO = { name: 'Tokyo', lat: 35.6762, lng: 139.6503, nights: 0 }
const body = (x = {}) => ({ title: 'Temples of Japan', country: 'JP', startDate: START, seats: 4, stops: [TOKYO, KYOTO], ...x })
const told = async (who, type) => (await db('notifications').where({ user_id: who.user.id, type }).orderBy('id')).map((n) => n.title)
const go = (method, path, who, b = {}) => call(method, `/trips/${code}/${path}`, who.token).send(b)
const trip = () => db('trips').where({ code }).first()

before(async () => {
  await resetDb()
  const admin = await createOwner()
  let n = 0
  const person = async (name, verified = true) => {
    n++
    const p = await register({ name, email: `${name.split(' ')[0].toLowerCase()}@example.lk`, phone: `07170000${String(n).padStart(2, '0')}` })
    if (verified) await verifyNic(p, `1995569${String(n).padStart(5, '0')}`, admin)
    return p
  }
  asha = await person('Asha Perera')
  nimali = await person('Nimali Silva')
  kavya = await person('Kavya Dias')
  ravi = await person('Ravi Kumar', false)
})
after(() => { setClock(null); return db.destroy() })

test('the country lists agree, and every country has a time zone that works', () => {
  const site = JSON.parse(fs.readFileSync(new URL('../../frontend/src/data/world.json', import.meta.url)))
  for (const c of site) { assert.equal(countryZone(c.cc), c.tz); assert.doesNotThrow(() => clockAt(new Date(), c.tz)) }
})

test('airports: the big one first, the code always; clocks that change twice a year', () => {
  assert.equal(findAirports('london')[0].code, 'LHR')
  assert.equal(findAirports('colombo')[0].code, 'CMB')
  assert.equal(findAirports('nrt')[0].code, 'NRT')
  assert.equal(findAirports('Negombo')[0].code, 'CMB')
  assert.ok(findAirports('', { country: 'JP' }).every((a) => a.country === 'JP'))
  assert.equal(momentAt('2027-05-03T22:10', 'Asia/Colombo').toISOString(), '2027-05-03T16:40:00.000Z')
  assert.equal(momentAt('2027-01-15T12:00', 'Europe/London').toISOString(), '2027-01-15T12:00:00.000Z')
  assert.equal(momentAt('2027-07-15T12:00', 'Europe/London').toISOString(), '2027-07-15T11:00:00.000Z')
  assert.equal(clockAt('2027-07-15T11:00:00Z', 'Europe/London'), '2027-07-15T12:00')
  assert.ok(airport('SIN').tz)
})

test('a trip is in one country, and in another country there is no van, no price and no payment', async () => {
  assert.equal((await call('post', '/trips', asha.token).send(body({ country: 'ZZ' }))).status, 400)
  assert.equal((await call('post', '/trips', asha.token).send(body({ country: 'LK' }))).status, 400, 'Kyoto is not in Sri Lanka')
  assert.equal((await call('post', '/trips', asha.token).send(body({ stops: [{ name: 'Ella', lat: 6.87, lng: 81.05 }] }))).status, 400, 'Ella is not in Japan')
  const preview = ok(await call('post', '/routes/compute').send({ country: 'JP', stops: [TOKYO, KYOTO] }))
  assert.deepEqual([preview.prices, preview.warnings], [[], []])
  // Without a checked ID, or too soon, nobody takes strangers to another country
  const draft = ok(await call('post', '/trips', ravi.token).send(body())).code
  const no = await call('post', `/trips/${draft}/submit`, ravi.token).send({})
  assert.match(no.body.error.message, /checked ID/)
  const soon = ok(await call('post', '/trips', asha.token).send(body({ startDate: addDays(colomboDate(), 8) }))).code
  assert.match((await call('post', `/trips/${soon}/submit`, asha.token).send({})).body.error.message, /14 days/)
  code = ok(await call('post', '/trips', asha.token).send(body())).code
  assert.deepEqual(ok(await go('post', 'submit', asha)), { status: 'OPEN' })
  const t = await trip()
  assert.deepEqual([t.country, t.price_estimate], ['JP', null])
  assert.equal(ok(await call('get', '/trips?country=JP')).trips.length, 1)
  assert.equal(ok(await call('get', '/trips?country=LK')).trips.length, 0)
})

test('the group chooses a flight; the page knows who is missing and who lands too late', async () => {
  for (const p of [nimali, kavya]) {
    ok(await go('post', 'join-requests', p, { message: 'Hello, I would love to come' }))
    const m = await db('trip_members').where({ trip_id: (await trip()).id, user_id: p.user.id }).first()
    ok(await go('post', `members/${m.id}/approve`, asha))
  }
  assert.equal((await go('get', 'flights', ravi)).status, 403)
  const eve = addDays(START, -1)
  const fly = (x) => ({ way: 'OUT', numbers: 'UL 454', from: 'CMB', to: 'NRT', leaves: `${eve}T20:15`, lands: `${START}T08:00`, ...x })
  assert.equal((await go('post', 'flights', asha, fly({ numbers: 'call me 0771234567' }))).status, 400)
  assert.match((await go('post', 'flights', asha, fly({ lands: `${eve}T20:00` }))).body.error.message, /lands before/)
  assert.match((await go('post', 'flights', asha, fly({ leaves: `${addDays(START, 90)}T20:15`, lands: `${addDays(START, 91)}T08:00` }))).body.error.message, /month away/)
  let v = ok(await go('post', 'flights', asha, fly({ price: 145000 })))
  const f = v.flights[0]
  // 20:15 in Colombo is 23:45 in Tokyo: eight and a quarter hours in the air
  assert.deepEqual([f.minutes, f.from.code, f.to.code, v.mine.OUT.state], [495, 'CMB', 'NRT', 'WANT'])
  assert.deepEqual(v.missing.OUT.sort(), ['Asha', 'Kavya', 'Nimali'], 'wanting is not buying')
  assert.deepEqual(await told(nimali, 'FLIGHT'), ['Asha added a flight: Colombo to Tokyo'])
  // Landing at 8:00, out of the airport at 9:30, the trip starts at 9:00
  assert.deepEqual([v.times.notes.map((n) => n.kind), v.times.suggest], [['LATE'], `${START}T09:30`])
  assert.equal((await go('post', 'flights/start', nimali)).status, 403)
  v = ok(await go('post', 'flights/start', asha))
  assert.deepEqual([v.times.suggest, v.times.notes], [null, []])
  assert.deepEqual([(await trip()).start_time, (await trip()).meet_place], ['09:30', 'Airport, arrivals hall'])
  ok(await go('put', 'flights/mine', nimali, { way: 'OUT', state: 'BOOKED', flightId: f.id }))
  assert.equal((await go('delete', `flights/${f.id}`, asha)).status, 409, 'somebody bought it')
  // The way home: on the last day, and one too early
  const end = (await trip()).end_date
  v = ok(await go('post', 'flights', asha, { way: 'HOME', numbers: 'UL455', from: 'NRT', to: 'CMB', leaves: `${end}T11:00`, lands: `${end}T17:30` }))
  assert.deepEqual(v.times.notes, [{ kind: 'LAST_DAY', name: 'Asha', by: '08:00' }])
  v = ok(await go('post', 'flights', nimali, { way: 'HOME', numbers: 'SQ 637, SQ 468', from: 'NRT', to: 'CMB', leaves: `${addDays(end, -1)}T11:00`, lands: `${addDays(end, -1)}T23:30` }))
  assert.equal(v.times.notes.find((n) => n.name === 'Nimali').kind, 'MISSES_END')
})

test('locked, everyone buys, confirmed: without a booking and without money', async () => {
  ok(await go('post', 'lock', asha))
  assert.equal((await trip()).status, 'BOOKING')
  assert.deepEqual(ok(await go('get', 'partners', asha)).vehicles, [])
  assert.equal((await go('post', 'request-payment', asha)).status, 409)
  const { flights } = ok(await go('get', 'flights', asha))
  const out = flights.find((x) => x.way === 'OUT').id
  ok(await go('put', 'flights/mine', asha, { way: 'OUT', state: 'BOOKED', flightId: out }))
  assert.equal((await trip()).status, 'BOOKING')
  const v = ok(await go('put', 'flights/mine', kavya, { way: 'OUT', state: 'NONE' })) // she lives in Tokyo
  assert.equal(v.status, 'CONFIRMED')
  assert.equal((await told(nimali, 'CONFIRMED')).length, 1)
  assert.equal((await db('payments').where({ trip_id: (await trip()).id })).length, 0)
  const sos = ok(await go('post', 'sos', nimali, { lat: 35, lng: 139 }))
  assert.deepEqual(sos.numbers, [{ label: 'Police', number: '110' }, { label: 'Ambulance', number: '119' }])
})

test('the trip starts when it is morning in Japan, and ends on the Japanese calendar', async () => {
  // 21:00 in Colombo the evening before is half past midnight in Tokyo
  setClock(() => new Date(momentAt(`${addDays(START, -1)}T20:00`, 'Asia/Colombo')))
  await runJobs()
  assert.equal((await trip()).status, 'CONFIRMED')
  setClock(() => new Date(momentAt(`${addDays(START, -1)}T21:00`, 'Asia/Colombo')))
  await runJobs()
  assert.equal((await trip()).status, 'ONGOING')
  setClock(() => new Date(momentAt(`${addDays(START, 3)}T01:00`, 'Asia/Tokyo')))
  await runJobs()
  assert.equal((await trip()).status, 'COMPLETED')
  setClock(null)
})

test('a locked trip to another country is not cancelled by the clock: tickets are bought', async () => {
  const c = ok(await call('post', '/trips', asha.token).send(body({ title: 'Japan again', startDate: addDays(START, 20) }))).code
  ok(await call('post', `/trips/${c}/submit`, asha.token).send({}))
  await db('trips').where({ code: c }).update({ status: 'BOOKING', start_date: addDays(colomboDate(), 2), end_date: addDays(colomboDate(), 4) })
  await runJobs()
  assert.equal((await db('trips').where({ code: c }).first()).status, 'CONFIRMED')
  assert.equal((await call('post', `/trips/${c}/repeat`, asha.token).send({ every: 'WEEK', times: 2 })).status, 409)
})

test('a van from the airport: others who land near that time and go the same way', async () => {
  const day = addDays(colomboDate(), 12)
  const ELLA = { name: 'Ella', lat: 6.8667, lng: 81.0466, ref: 'ella' }
  const GALLE = { name: 'Galle', lat: 6.0329, lng: 80.2168, ref: 'galle' }
  const MIRISSA = { name: 'Mirissa', lat: 5.9483, lng: 80.4716, ref: 'mirissa' }
  const land = (who, time, place, x = {}) => call('post', '/airport-van', who.token).send({ airport: 'CMB', lands: `${day}T${time}`, place, ...x })
  assert.equal((await land(nimali, '06:40', GALLE, { airport: 'LHR' })).status, 400)
  assert.equal((await call('get', '/airport-van')).body.arrivals.length, 0)
  ok(await land(kavya, '08:00', ELLA))
  ok(await land(nimali, '07:30', GALLE, { people: 2 }))
  let a = ok(await land(asha, '06:40', MIRISSA, { flightNo: 'UL 504' })).arrivals[0]
  assert.deepEqual(a.others, [{ lands: '07:30', people: 2, to: 'Galle' }], 'Galle is on the way to Mirissa, Ella is not; no names')
  const c = ok(await call('post', `/airport-van/${a.id}/van`, asha.token).send({ seats: 6 })).code
  const t = await db('trips').where({ code: c }).first()
  assert.deepEqual([t.title, t.start_time, t.start_date, t.country], ['Colombo airport to Mirissa', '08:15', day, 'LK'])
  ok(await call('post', `/trips/${c}/submit`, asha.token).send({}))
  assert.deepEqual(await told(nimali, 'AIRPORT_VAN'), ['A shared van: Colombo airport to Mirissa'])
  assert.deepEqual(await told(kavya, 'AIRPORT_VAN'), [])
  a = ok(await call('get', '/airport-van', nimali.token)).arrivals[0]
  assert.deepEqual([a.rides[0].code, a.rides[0].waitMinutes], [c, 45])
  assert.ok(wayMatches(airport('CMB'), GALLE, MIRISSA))
  assert.equal(wayMatches(airport('CMB'), GALLE, ELLA), false)
})

test('languages of a group: shown and searchable', async () => {
  await db('profiles').where({ user_id: asha.user.id }).update({ languages: JSON.stringify(['English', 'German']) })
  const c = ok(await call('post', '/trips', asha.token).send({ title: 'Hills of Ella', startDate: START, seats: 4, stops: [{ name: 'Colombo', lat: 6.9271, lng: 79.8612 }, { name: 'Ella', lat: 6.8667, lng: 81.0466, nights: 1 }] })).code
  ok(await call('post', `/trips/${c}/submit`, asha.token).send({}))
  const list = ok(await call('get', '/trips?language=German')).trips
  assert.ok(list.some((x) => x.code === c) && list.every((x) => x.languages.includes('German')))
  assert.equal(ok(await call('get', '/trips?language=Korean')).trips.length, 0)
})

test('more places of a country: asked once, kept, and a mistake does not break the page', async () => {
  let asked = 0
  let broken = true
  const srv = http.createServer((q, s) => {
    asked++
    const u = new URL(q.url, 'http://x')
    if (broken) { s.statusCode = 503; return s.end('busy') }
    const page = (id, label, n, lat) => ({ title: id, entityterms: { label: [label], description: ['a place'] }, pageprops: { 'wb-sitelinks': String(n) }, coordinates: lat ? [{ lat, lon: 7.5 }] : undefined })
    if (u.searchParams.get('action') === 'wbgetentities') return s.end(JSON.stringify({ entities: Object.fromEntries(u.searchParams.get('ids').split('|').map((id) => [id, { sitelinks: id === 'Q3' ? {} : { enwiki: { title: id === 'Q1' ? 'Zytglogge' : 'Great Falls' } } }])) }))
    if (u.searchParams.get('list') === 'search') return s.end(JSON.stringify({ query: { search: [{ title: 'Q39' }] } }))
    s.end(JSON.stringify({ query: { pages: u.searchParams.get('gsrsearch').includes('Q34038') ? [page('Q1', 'Zytglogge', 9, 46.9), page('Q2', 'Great Falls', 40, 46.5), page('Q3', 'No article', 5, 46), page('Q4', 'No place', 50, null)] : [] } }))
  }).listen(0)
  env.wikidataUrl = `http://127.0.0.1:${srv.address().port}/`
  assert.equal(ok(await call('get', '/world/places/CH')).places, null)
  const before = asked
  assert.equal(ok(await call('get', '/world/places/CH')).places, null)
  assert.equal(asked, before, 'it waits before it asks again')
  broken = false
  const { places } = ok(await call('get', '/world/places/IT'))
  assert.deepEqual(places, [['Q2', 'Great Falls', 'falls', 46.5, 7.5, 0, 'a place'], ['Q1', 'Zytglogge', 'falls', 46.9, 7.5, 0, 'a place']])
  const n = asked
  const c = (id, rank = 'normal', end) => ({ rank, mainsnak: { datavalue: { value: { id } } }, qualifiers: end ? { P582: [{}] } : undefined })
  assert.equal(isHere([c('Q843', 'preferred'), c('Q668')], 'Q668'), false, 'Lahore is not in India')
  assert.equal(isHere([c('Q129286', 'normal', true), c('Q668')], 'Q668'), true)
  assert.equal(isHere(['Q668', 'Q854', 'Q902', 'Q836'].map((x) => c(x)), 'Q854'), false, 'a sea of many countries')
  ok(await call('get', '/world/places/it'))
  assert.equal(asked, n)
  assert.equal((await call('get', '/world/places/ZZ')).status, 404)
  env.wikidataUrl = ''
  srv.close()
})

test('a closed account takes its flights and landings with it', async () => {
  const { exportFor } = await import('../src/services/privacy.js')
  const mine = await exportFor(nimali.user.id)
  assert.equal(mine.flights.length, 2)
  assert.equal(mine.airportArrivals.length, 1)
})
