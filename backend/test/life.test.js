// Back at the van, who eats what, rooms, the trip in one page, exchange rates
import { test, before, after } from 'node:test'
import http from 'node:http'
import assert from 'node:assert/strict'
import { call, createOwner, db, ok, register, resetDb, verifyNic } from './helpers.js'
import { addDays, colomboDate } from '../src/lib/time.js'
import { env } from '../src/config/env.js'
import { forgetMeals, gatherJob } from '../src/routes/grouplife.js'
import { loadRates } from '../src/services/fx.js'
import { runJobs } from '../src/jobs/scheduler.js'

let asha, nimali, kavya, ishan, outsider, code, trip
const COLOMBO = { name: 'Colombo', lat: 6.9271, lng: 79.8612, nights: 0 }
const ELLA = { name: 'Ella', lat: 6.8667, lng: 81.0466, nights: 2 }
const told = async (who, type) => (await db('notifications').where({ user_id: who.user.id, type }).orderBy('id')).map((n) => n.title)
const inMin = (n) => new Date(Date.now() + n * 60000)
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
  ishan = await person('Ishan Silva')
  outsider = await person('Dilan Jay')
  code = ok(await call('post', '/trips', asha.token).send({ title: 'Ella by train', startDate: addDays(colomboDate(), 20), seats: 5, stops: [COLOMBO, ELLA] }), 201).code
  ok(await call('post', `/trips/${code}/submit`, asha.token))
  trip = await db('trips').where({ code }).first()
  for (const p of [nimali, kavya, ishan]) await db('trip_members').insert({ trip_id: trip.id, user_id: p.user.id, role: 'MEMBER', status: 'APPROVED' })
})
after(() => db.destroy())

test('back at the van: set, reminded, here, late, everyone', async () => {
  assert.equal((await go('post', 'gather', asha, { place: 'The van', at: inMin(30) })).status, 409, 'not before the trip is confirmed')
  await db('trips').where({ id: trip.id }).update({ status: 'ONGOING' })
  assert.equal((await go('post', 'gather', nimali, { place: 'The van', at: inMin(30) })).status, 403)
  assert.equal((await go('get', 'gather', outsider)).status, 403)
  assert.equal((await go('post', 'gather', asha, { place: 'Call 0771234567', at: inMin(30) })).status, 400)
  assert.equal((await go('post', 'gather', asha, { place: 'The van', at: inMin(-5) })).status, 409)
  const g = ok(await go('post', 'gather', asha, { place: 'The van, car park', at: inMin(30) }), 201).gather
  assert.deepEqual(g.people.map((p) => p.here), [true, false, false, false])
  assert.match((await told(nimali, 'GATHER'))[0], /^Be back at \d\d:\d\d: The van, car park$/)
  await gatherJob()
  assert.equal((await told(nimali, 'GATHER')).length, 1, 'not yet')
  ok(await call('post', `/gathers/${g.id}/here`, kavya.token).send({}))
  await db('trip_gathers').where({ id: g.id }).update({ at: inMin(9) })
  await gatherJob()
  await gatherJob()
  assert.match((await told(nimali, 'GATHER')).at(-1), /^9 minutes left/)
  assert.equal((await told(nimali, 'GATHER')).length, 2, 'once')
  assert.equal((await told(kavya, 'GATHER')).length, 1, 'she is already there')
  await db('trip_gathers').where({ id: g.id }).update({ at: inMin(-3) })
  await gatherJob()
  assert.equal((await told(asha, 'GATHER')).at(-1), 'Not back yet: Nimali, Ishan')
  assert.equal((await call('post', `/gathers/${g.id}/later`, kavya.token)).status, 403)
  const later = ok(await call('post', `/gathers/${g.id}/later`, asha.token)).gather
  assert.ok(new Date(later.at) > inMin(9))
  for (const p of [nimali, ishan]) ok(await call('post', `/gathers/${g.id}/here`, p.token).send({}))
  assert.equal((await told(asha, 'GATHER')).at(-1), 'Everyone is back. You can go!')
  assert.equal(ok(await call('delete', `/gathers/${g.id}`, asha.token)).gather, null)
})

test('who eats what: numbers for the group, names and allergies for the organiser', async () => {
  const save = (who, body) => go('put', 'meals', who, body)
  ok(await save(nimali, { diets: ['VEGETARIAN', 'NOT_SPICY'], note: 'Allergic to nuts' }))
  ok(await save(kavya, { diets: ['ANYTHING', 'HALAL'] }))
  const group = ok(await go('get', 'meals', kavya))
  assert.deepEqual([group.answered, group.people, group.list, group.mine.diets], [2, 4, null, ['ANYTHING']])
  assert.ok(!JSON.stringify(group).includes('nuts'))
  const lead = ok(await go('get', 'meals', asha))
  assert.deepEqual(lead.list.find((x) => x.name === 'Nimali'), { name: 'Nimali', diets: ['VEGETARIAN', 'NOT_SPICY'], note: 'Allergic to nuts' })
  assert.equal(lead.list.find((x) => x.name === 'Ishan').diets, null)
  assert.equal((await save(nimali, { diets: [] })).status, 400)
  assert.equal((await save(outsider, { diets: ['HALAL'] })).status, 403)
  assert.equal(ok(await go('delete', 'meals', kavya)).answered, 1)
  await forgetMeals()
  assert.equal((await db('trip_meals')).length, 1)
})

test('rooms: nobody is placed without a yes from everyone inside', async () => {
  const one = ok(await go('post', 'rooms', nimali, { beds: 3 }))
  const id = one.rooms[0].id
  assert.deepEqual(one.rooms[0].people.map((p) => p.name), ['Nimali'])
  ok(await go('post', `rooms/${id}/ask`, kavya))
  assert.deepEqual(await told(nimali, 'ROOM'), ['Kavya would like to share your room'])
  assert.equal(ok(await go('get', 'rooms', kavya)).mine.inside, false)
  const answer = (who, person, yes) => go('post', `rooms/${id}/answer`, who, { person: String(person.user.id), yes })
  assert.equal((await answer(kavya, kavya, true)).status, 403, 'nobody says yes for themselves')
  ok(await answer(nimali, kavya, true))
  assert.deepEqual(await told(kavya, 'ROOM'), ['You have a room'])
  ok(await go('post', `rooms/${id}/ask`, ishan))
  ok(await answer(nimali, ishan, true))
  assert.equal(ok(await go('get', 'rooms', ishan)).mine.inside, false, 'Kavya has not answered')
  ok(await answer(kavya, ishan, false))
  assert.equal(ok(await go('get', 'rooms', ishan)).mine, null)
  assert.deepEqual(await told(ishan, 'ROOM'), [], 'a no is quiet')
  // Kavya goes: who waits only for her moves in
  ok(await go('post', `rooms/${id}/ask`, ishan))
  ok(await answer(nimali, ishan, true))
  ok(await go('post', 'rooms/leave', kavya))
  const now_ = ok(await go('get', 'rooms', asha))
  assert.deepEqual([now_.rooms[0].people.map((p) => p.name), now_.without], [['Nimali', 'Ishan'], ['Asha', 'Kavya']])
  ok(await go('post', 'rooms', ishan, { beds: 1 }))
  assert.equal((await go('post', `rooms/${ok(await go('get', 'rooms', asha)).rooms[1].id}/ask`, asha)).status, 409, 'full')
  ok(await go('post', 'rooms/leave', nimali))
  assert.equal(ok(await go('get', 'rooms', asha)).rooms.length, 1, 'an empty room goes away')
  assert.equal((await go('get', 'rooms', outsider)).status, 403)
})

test('the trip in one page: only afterwards, only for the group, with my own money', async () => {
  ok(await go('post', 'expenses', asha, { title: 'Dinner', amount: 4000, category: 'FOOD', paidBy: String(asha.user.id), sharedWith: [asha, nimali, kavya, ishan].map((p) => String(p.user.id)) }), 201)
  ok(await go('post', 'expenses', asha, { title: 'Tickets', amount: 900, category: 'TICKETS', paidBy: String(asha.user.id), sharedWith: [asha, kavya, ishan].map((p) => String(p.user.id)) }), 201)
  assert.equal((await go('get', 'summary', nimali)).status, 409)
  await db('trips').where({ id: trip.id }).update({ end_date: addDays(colomboDate(), -1), start_date: addDays(colomboDate(), -3) })
  const jobs = await runJobs()
  assert.deepEqual(Object.values(jobs).filter((x) => String(x).startsWith('error')), [])
  assert.deepEqual(await told(nimali, 'SUMMARY'), ['Your trip in one page: Ella by train'])
  const s = ok(await go('get', 'summary', nimali))
  assert.deepEqual([s.days, s.people.length, s.money], [3, 4, { yaluwo: 0, shared: { FOOD: 1000 }, groupShared: 4900 }])
  assert.deepEqual(ok(await go('get', 'summary', kavya)).money.shared, { FOOD: 1000, TICKETS: 300 })
  assert.equal((await go('get', 'summary', outsider)).status, 403)
  await db('trips').where({ id: trip.id }).update({ end_date: addDays(colomboDate(), -40) })
  await forgetMeals()
  assert.equal((await db('trip_meals')).length, 0, 'food answers go a month after the trip')
})

test('exchange rates: once a day, old ones stay a week, then go', async () => {
  const get = async () => ok(await call('get', '/rates'))
  let body = { base_code: 'LKR', time_last_update_unix: 1798761751, rates: { USD: 0.003, EUR: 0.0028, ISK: 0.4, bad: 5 } }
  let asked = 0
  const srv = http.createServer((_q, s) => { asked++; s.end(typeof body === 'string' ? body : JSON.stringify(body)) }).listen(0)
  env.fxUrl = `http://127.0.0.1:${srv.address().port}/`
  assert.equal((await get()).rates, null)
  await loadRates({ wait: true })
  assert.deepEqual((await get()).rates, { USD: 0.003, EUR: 0.0028, ISK: 0.4 })
  assert.equal(await loadRates({ wait: true }), 'fresh')
  assert.equal(asked, 1)
  body = 'busy'
  await db('fx_rates').update({ created_at: new Date(Date.now() - 2 * 864e5) })
  await loadRates({ wait: true })
  assert.equal((await get()).rates.USD, 0.003)
  await db('fx_rates').whereNotNull('rates').update({ created_at: new Date(Date.now() - 8 * 864e5) })
  assert.equal((await get()).rates, null)
  srv.close()
  env.fxUrl = ''
})
