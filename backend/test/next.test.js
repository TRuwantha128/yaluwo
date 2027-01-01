// First steps, help near me, student groups and trips that repeat
import { test, before, after } from 'node:test'
import http from 'node:http'
import assert from 'node:assert/strict'
import { call, createOwner, db, lastCode, ok, register, resetDb, verifyNic } from './helpers.js'
import { addDays, colomboDate } from '../src/lib/time.js'
import { env } from '../src/config/env.js'
import { loadHelp, phoneOf } from '../src/services/help.js'
import { repeatDate, repeatJob } from '../src/services/repeats.js'
import { campusOfEmail } from '../src/services/campus.js'
import { runJobs } from '../src/jobs/scheduler.js'

let admin, asha, nimali, kavya, newbie, campusTrip
const COLOMBO = { name: 'Colombo', lat: 6.9271, lng: 79.8612, nights: 0 }
const ELLA = { name: 'Ella', lat: 6.8667, lng: 81.0466, nights: 2 }
const told = async (who, type) => (await db('notifications').where({ user_id: who.user.id, type }).orderBy('id')).map((n) => n.title)
const make = async (who, body = {}) => {
  const { code } = ok(await call('post', '/trips', who.token).send({ title: 'Ella weekend', startDate: addDays(colomboDate(), 20), seats: 4, stops: [COLOMBO, ELLA], ...body }), 201)
  ok(await call('post', `/trips/${code}/submit`, who.token))
  return code
}
async function join(who, email) {
  ok(await call('post', '/me/campus/send', who.token).send({ email }))
  return call('post', '/me/campus/verify', who.token).send({ email, code: await lastCode(email) })
}

before(async () => {
  await resetDb()
  admin = await createOwner()
  let n = 0
  const person = async (name, verified = true) => {
    n++
    const p = await register({ name, email: `${name.split(' ')[0].toLowerCase()}@example.lk`, phone: `07170000${String(n).padStart(2, '0')}` })
    if (verified) await verifyNic(p, `1995569${String(n).padStart(5, '0')}`, admin)
    return p
  }
  asha = await person('Asha Perera')
  nimali = await person('Nimali Silva')
  kavya = await person('Kavya Raj')
  newbie = await person('Sanduni Fernando', false)
})
after(() => db.destroy())

test('first steps show what is done and what is next', async () => {
  const steps = async (who) => ok(await call('get', '/me/first-steps', who.token))
  assert.deepEqual(await steps(newbie), { email: true, id: 'TODO', trip: false, friend: false })
  await db('verifications').insert({ user_id: newbie.user.id, type: 'NIC', status: 'PENDING', number_hash: 'x', number_enc: 'x' })
  assert.equal((await steps(newbie)).id, 'WAITING')
  await make(nimali)
  const s = await steps(nimali)
  assert.deepEqual([s.id, s.trip], ['DONE', true])
  assert.equal((await call('get', '/me/first-steps')).status, 401)
})

test('a university email opens the group of that university, once', async () => {
  assert.deepEqual(['a@cmb.ac.lk', 'a@stu.cmb.ac.lk', 'a@fakecmb.ac.lk', 'a@cmb.ac.lk.evil.com', 'a@gmail.com', 'A@My.SLIIT.lk'].map(campusOfEmail), ['colombo', 'colombo', null, null, null, 'sliit'])
  assert.equal((await call('post', '/me/campus/send', asha.token).send({ email: 'asha@gmail.com' })).status, 400)
  assert.equal((await call('post', '/trips', asha.token).send({ title: 'Campus trip', startDate: addDays(colomboDate(), 20), seats: 4, campusOnly: true, stops: [COLOMBO, ELLA] })).status, 400)
  const mine = ok(await join(asha, 'asha@stu.cmb.ac.lk')).mine
  assert.deepEqual([mine.name, mine.expired], ['University of Colombo', false])
  assert.equal((await call('post', '/me/campus/verify', nimali.token).send({ email: 'nimali@stu.cmb.ac.lk', code: '000000' })).status, 400)
  assert.equal((await call('post', '/me/campus/send', nimali.token).send({ email: 'asha@stu.cmb.ac.lk' })).status, 409)
  ok(await join(nimali, 'nimali@cmb.ac.lk'))
  ok(await join(kavya, 'kavya@eng.pdn.ac.lk'))
  const row = await db('campus_members').where({ user_id: asha.user.id }).first()
  assert.ok(!JSON.stringify(row).includes('cmb.ac.lk'), 'the address is not kept')
})

test('a campus trip is for that university: on the board, by link, and to join', async () => {
  for (const p of [nimali, kavya]) ok(await call('post', '/me/alerts', p.token).send({ place: 'Ella' }), 201)
  campusTrip = await make(asha, { title: 'Batch trip', campusOnly: true })
  const sees = async (who) => ok(await call('get', '/trips', who?.token)).trips.some((t) => t.code === campusTrip)
  assert.deepEqual([await sees(nimali), await sees(kavya), await sees(null), await sees(asha)], [true, false, false, true])
  assert.equal((await told(nimali, 'ALERT')).length, 1)
  assert.deepEqual(await told(kavya, 'ALERT'), [], 'others do not hear about it')
  const other = ok(await call('get', `/trips/${campusTrip}`, kavya.token))
  assert.deepEqual(other, { trip: null, campus: { id: 'colombo', name: 'University of Colombo' } })
  assert.equal(ok(await call('get', `/trips/${campusTrip}`)).trip, null)
  assert.equal((await call('get', `/trips/${campusTrip}/share.jpg`)).status, 404)
  const ask = (who) => call('post', `/trips/${campusTrip}/join-requests`, who.token).send({ message: 'Hello, I love trains.' })
  assert.equal((await ask(kavya)).status, 403)
  ok(await ask(nimali), 201)
  assert.equal(ok(await call('get', `/trips/${campusTrip}`, nimali.token)).trip.campus.name, 'University of Colombo')
  // After a year the address must be confirmed again
  await db('campus_members').where({ user_id: nimali.user.id }).update({ until: new Date(Date.now() - 1000) })
  assert.equal(await sees(nimali), false)
  assert.equal(ok(await call('get', '/me/campus', nimali.token)).mine.expired, true)
  ok(await call('delete', '/me/campus', kavya.token))
  assert.equal(ok(await call('get', '/me/campus', kavya.token)).mine, null)
})

test('dates: weeks, and months that end early', () => {
  assert.equal(repeatDate('2027-01-08', 'WEEK', 2), '2027-01-22')
  assert.deepEqual([0, 1, 2, 12].map((n) => repeatDate('2027-01-31', 'MONTH', n)), ['2027-01-31', '2027-02-28', '2027-03-31', '2028-01-31'])
})

test('a trip that repeats opens the next ones by itself, and stops', async () => {
  const code = await make(nimali, { title: 'Every week to Ella', startDate: addDays(colomboDate(), 6) })
  const repeat = (who, body) => call('post', `/trips/${code}/repeat`, who.token).send(body)
  assert.equal((await repeat(asha, { every: 'WEEK', times: 4 })).status, 403)
  const { repeat: r } = ok(await repeat(nimali, { every: 'WEEK', times: 6 }), 201)
  assert.equal(r.dates.length, 6)
  assert.deepEqual(r.dates.map((d) => Boolean(d.code)), [true, true, true, false, false, false], 'only the next four weeks are open')
  assert.equal((await repeat(nimali, { every: 'WEEK', times: 4 })).status, 409)
  const next = ok(await call('get', `/trips/${r.dates[0].code}`, nimali.token)).trip
  assert.deepEqual([next.status, next.startDate, next.stops.length, next.members.length], ['OPEN', addDays(colomboDate(), 13), 2, 1])
  await repeatJob()
  assert.equal((await db('trips').where({ repeat_id: r.id })).length, 3, 'running again makes nothing twice')
  // A week passes
  await db('trip_repeats').where({ id: r.id }).update({ first_date: addDays(colomboDate(), 6) })
  await repeatJob()
  assert.equal((await db('trips').where({ repeat_id: r.id })).length, 4)
  const left = ok(await call('delete', `/repeats/${r.id}`, nimali.token)).repeat
  assert.equal(left.active, false)
  await repeatJob()
  assert.equal((await db('trips').where({ repeat_id: r.id })).length, 4)
})

test('a repeat stops when the organiser may not publish any more', async () => {
  const code = await make(asha, { title: 'Campus every month', startDate: addDays(colomboDate(), 10), campusOnly: true })
  const long = await call('post', `/trips/${await make(asha, { startDate: addDays(colomboDate(), 40), stops: [COLOMBO, { ...ELLA, nights: 9 }] })}/repeat`, asha.token).send({ every: 'WEEK', times: 3 })
  assert.equal(long.status, 409)
  const { repeat: r } = ok(await call('post', `/trips/${code}/repeat`, asha.token).send({ every: 'TWO_WEEKS', times: 5 }), 201)
  assert.equal(ok(await call('get', `/trips/${r.dates[0].code}`, asha.token)).trip.campus.id, 'colombo')
  await db('campus_members').where({ user_id: asha.user.id }).update({ until: new Date(Date.now() - 1000) })
  await db('trip_repeats').where({ id: r.id }).update({ first_date: addDays(colomboDate(), 7) })
  await repeatJob()
  assert.match(ok(await call('get', `/trips/${code}/repeat`, asha.token)).repeat.stopped, /university email/)
  assert.ok((await told(asha, 'REPEAT')).includes('Campus every month does not repeat any more'))
})

test('help near me: the island list is loaded, kept, and survives a broken map service', async () => {
  assert.equal(phoneOf({ phone: '055 222 2261; 0711234567' }), '+94552222261')
  assert.equal(phoneOf({ 'contact:phone': '+94 (0)81 2222261' }), '+94812222261')
  assert.equal(phoneOf({ phone: 'ask at the door' }), null)
  let reply = { status: 504, body: 'busy' }
  let asked = 0
  const srv = http.createServer((_q, s) => { asked++; s.writeHead(reply.status); s.end(reply.body) }).listen(0)
  env.overpassUrls = [`http://127.0.0.1:${srv.address().port}/`]
  env.helpEnough = 4
  const near = async (at) => ok(await call('post', '/help-near').send(at))
  const ella = { lat: 6.8667, lng: 81.0466 }
  await loadHelp({ wait: true })
  assert.equal((await near(ella)).ready, false)
  assert.equal(await loadHelp({ wait: true }), 'later', 'a busy service is not asked every minute')
  await db('help_loads').del()
  const el = (id, amenity, lat, lon, tags = {}, type = 'node') => ({ type, id, tags: { amenity, ...tags }, ...(type === 'node' ? { lat, lon } : { center: { lat, lon } }) })
  reply = { status: 200, body: JSON.stringify({ elements: [
    el(1, 'hospital', 6.834, 80.985, { name: 'Bandarawela Hospital', 'name:si': 'බණ්ඩාරවෙල', phone: '057 222 2261', emergency: 'yes' }, 'way'), el(2, 'hospital', 6.99, 81.06, { name: 'Badulla Hospital' }), el(3, 'hospital', 6.87, 81.05),
    el(4, 'police', 6.873, 81.049, { name: 'Ella Police' }), el(5, 'pharmacy', 6.872, 81.046), el(6, 'pharmacy', 9.66, 80.02, { name: 'Jaffna Pharmacy' }),
  ] }) }
  await loadHelp({ wait: true })
  const h = await near(ella)
  assert.equal(h.ready, true)
  assert.deepEqual(h.HOSPITAL.map((x) => x.name), ['Bandarawela Hospital', 'Badulla Hospital'], 'nearest first; one without a name is left out')
  assert.deepEqual([h.HOSPITAL[0].phone, h.HOSPITAL[0].always, h.HOSPITAL[0].nameSi], ['+94572222261', true, 'බණ්ඩාරවෙල'])
  assert.ok(h.HOSPITAL[0].km > 5 && h.HOSPITAL[0].km < 10)
  assert.deepEqual([h.POLICE.length, h.PHARMACY.length], [1, 1], 'a pharmacy at the other end of the island is no help')
  const before = asked
  assert.equal(await loadHelp({ wait: true }), 'fresh')
  assert.equal(asked, before)
  // A month later the service gives half an answer: the old list stays
  await db('help_loads').update({ created_at: new Date(Date.now() - 40 * 864e5) })
  reply = { status: 200, body: JSON.stringify({ elements: [el(9, 'police', 7, 80)] }) }
  await loadHelp({ wait: true })
  assert.equal((await near(ella)).HOSPITAL.length, 2)
  assert.equal((await call('post', '/help-near').send({ lat: 51.5, lng: 0 })).status, 400)
  srv.close()
  env.overpassUrls = []
  const jobs = await runJobs()
  assert.deepEqual(Object.values(jobs).filter((x) => String(x).startsWith('error')), [])
})
