// QR check-in, the family safety check, and names in women-only trips
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { call, createOwner, db, ok, register, resetDb, verifyNic } from './helpers.js'
import { addDays, colomboDate } from '../src/lib/time.js'
import { env } from '../src/config/env.js'
import { safetyJob } from '../src/services/safety.js'

let admin, asha, nimali, ravi, kavya, code
const stops = [{ name: 'Colombo', lat: 6.9271, lng: 79.8612, nights: 0 }, { name: 'Ella', lat: 6.8667, lng: 81.0466, nights: 2 }]
const mails = (to) => db('dev_outbox').where({ to, channel: 'EMAIL' }).orderBy('id')
const start = (who, body = { minutes: 60, note: 'Walking to Ella Rock' }) => call('post', `/trips/${code}/safety`, who.token).send(body)
const see = async (who) => ok(await call('get', `/trips/${code}/safety`, who.token))
const contact = (who, email) => call('put', '/me/emergency-contact', who.token).send({ name: 'Malini', phone: '0771112223', email })
const shift = (min) => db('safety_checks').whereNull('ended_at').update({ due_at: new Date(Date.now() + min * 60000), alert_at: new Date(Date.now() + (min + 30) * 60000) })

before(async () => {
  await resetDb()
  admin = await createOwner()
  const person = async (name, n, gender = 'FEMALE', checked = true) => {
    const p = await register({ name, gender, email: `${name.split(' ')[0].toLowerCase()}@example.lk`, phone: `071300000${n}` })
    if (checked) await verifyNic(p, `1995${gender === 'FEMALE' ? 569 : '069'}${String(n).padStart(5, '0')}`, admin)
    return p
  }
  asha = await person('Asha Perera', 1)
  nimali = await person('Nimali Silva', 2)
  ravi = await person('Ravi Kumar', 3, 'MALE')
  kavya = await person('Kavya Raj', 4, 'FEMALE', false)
  code = ok(await call('post', '/trips', asha.token).send({ title: 'Ella weekend', startDate: addDays(colomboDate(), 20), seats: 4, genderRule: 'WOMEN', stops }), 201).code
  ok(await call('post', `/trips/${code}/submit`, asha.token))
  ok(await call('post', `/trips/${code}/join-requests`, nimali.token).send({ message: 'Hello, I love trains.' }), 201)
  const [ask] = ok(await call('get', `/trips/${code}`, asha.token)).trip.requests
  ok(await call('post', `/trips/${code}/members/${ask.memberId}/approve`, asha.token))
})
after(() => db.destroy())

test('women-only: names and photos only for the group and for women with a checked ID', async () => {
  for (const token of [undefined, ravi.token, kavya.token]) {
    const list = ok(await call('get', '/trips', token)).trips[0]
    const one = ok(await call('get', `/trips/${code}`, token)).trip
    for (const t of [list, one]) {
      assert.equal(t.namesHidden, true)
      assert.ok(!/Asha|Nimali/.test(JSON.stringify([t.organiser, t.members])), 'no name')
      assert.deepEqual([t.members.length, t.organiser.id, t.members[0].photo], [2, null, null])
    }
  }
  const sita = await register({ name: 'Sita Alwis', email: 'sita@example.lk', phone: '0713000005' })
  await verifyNic(sita, '199556900005', admin)
  assert.equal(ok(await call('get', `/trips/${code}`, sita.token)).trip.organiser.firstName, 'Asha')
  assert.equal(ok(await call('get', `/trips/${code}`, nimali.token)).trip.members[1].firstName, 'Nimali')
})

test('the organiser scans a pass; nobody else can, and a made-up code is refused', async () => {
  const scan = (who, c) => call('post', `/trips/${code}/checkin/scan`, who.token).send({ code: c })
  const mine = async (who) => ok(await call('get', `/trips/${code}`, who.token)).trip
  assert.equal((await mine(nimali)).passCode, undefined, 'no pass before the trip is confirmed')
  await db('trips').where({ code }).update({ status: 'CONFIRMED' })
  const pass = (await mine(nimali)).passCode
  assert.equal((await scan(asha, pass)).status, 409, 'not before the start day')
  await db('trips').where({ code }).update({ status: 'ONGOING', start_date: colomboDate() })
  const id = pass.split('.')[0]
  assert.equal((await scan(nimali, pass)).status, 403)
  for (const bad of ['', 'x', `${id}.0000`, `${Number(id) + 1}.${pass.split('.')[1]}`, `${id}.${'a'.repeat(20)}`]) assert.equal((await scan(asha, bad)).status, 400, bad)
  assert.deepEqual(ok(await scan(asha, pass)), { name: 'Nimali', already: false, here: 1, of: 2 })
  assert.equal(ok(await scan(asha, pass)).already, true)
  assert.deepEqual((await mine(asha)).members.map((m) => m.checkedIn), [false, true])
  const own = (await mine(asha)).members[0].memberId
  assert.equal((await call('post', `/trips/${code}/members/${own}/checkin`, nimali.token)).status, 403)
  assert.equal(ok(await call('post', `/trips/${code}/members/${own}/checkin`, asha.token)).here, 2)
  assert.ok(!JSON.stringify(ok(await call('get', `/trips/${code}`, asha.token)).trip.members).includes(pass), 'passes of others are not shown')
})

test('a missed check-in tells the contact once, and "I am safe" tells them again', async () => {
  assert.equal((await start(nimali)).status, 400, 'needs a contact')
  assert.equal((await contact(nimali, 'nimali@example.lk')).status, 400, 'not yourself')
  ok(await contact(nimali, 'Amma@Example.lk'))
  assert.equal((await start(ravi)).status, 403)
  assert.equal((await start(nimali, { minutes: 60, note: 'Call 0771234567' })).status, 400)
  const s = ok(await start(nimali), 201)
  assert.equal(s.contact.email, 'a•••@example.lk')
  assert.equal(s.check.alerted, false)
  assert.equal((await start(nimali)).status, 409)
  assert.equal((await mails('amma@example.lk')).length, 1, 'the contact is told first')
  await safetyJob()
  assert.equal((await mails('amma@example.lk')).length, 1, 'nothing before the time')
  await shift(-5)
  await safetyJob()
  assert.ok(await db('notifications').where({ user_id: nimali.user.id, type: 'SAFETY_DUE' }).first())
  await shift(-31)
  await safetyJob()
  await safetyJob()
  const all = await mails('amma@example.lk')
  assert.equal(all.length, 2)
  for (const word of ['Nimali Silva', '+94713000002', 'Ella Rock', '119']) assert.ok(all[1].body.includes(word), word)
  assert.ok(await db('notifications').where({ user_id: asha.user.id, type: 'SAFETY_ALERT' }).first(), 'the organiser knows too')
  ok(await call('post', `/trips/${code}/safety/safe`, nimali.token))
  assert.match((await mails('amma@example.lk'))[2].subject, /is safe/)
  assert.equal((await see(nimali)).check, null)
  assert.equal((await db('safety_checks').first()).contact_email, null, 'the address is not kept')
})

test('the contact can say no', async () => {
  const token = (await mails('amma@example.lk'))[0].body.match(/no-safety-emails\/([\w-]+)/)[1]
  assert.equal((await call('post', '/safety/stop').send({ token: 'abc' })).status, 400)
  ok(await call('post', '/safety/stop').send({ token }))
  assert.equal((await start(nimali)).status, 409)
  assert.equal((await see(nimali)).contact.stopped, true)
})

test('with Resend the email waits there; without the right key nothing pretends to work', async () => {
  const real = globalThis.fetch
  const asked = []
  let full = true
  let canStop = true
  globalThis.fetch = async (url, init) => {
    asked.push([init.method, String(url).replace('https://api.resend.com', ''), init.body && JSON.parse(init.body)])
    const reply = (status, body) => new Response(JSON.stringify(body), { status })
    if (!full && !(init.method === 'POST' && url.endsWith('/emails'))) return reply(401, { name: 'restricted_api_key' })
    if (url.endsWith('/cancel')) return reply(canStop ? 200 : 500, {})
    return reply(200, { id: `mail-${asked.length}` })
  }
  env.resendKey = 'test'
  try {
    ok(await contact(asha, 'thaththa@example.lk'))
    ok(await start(asha), 201)
    const held = asked.filter(([, , b]) => b?.scheduled_at)
    assert.equal(held.length, 1)
    assert.ok(Math.abs(new Date(held[0][2].scheduled_at) - (Date.now() + 90 * 60000)) < 60000, 'one hour and the half hour of grace')
    const first = (await db('safety_checks').where({ status: 'ACTIVE' }).first()).provider_id
    ok(await call('post', `/trips/${code}/safety/extend`, asha.token))
    const second = (await db('safety_checks').where({ status: 'ACTIVE' }).first()).provider_id
    assert.notEqual(first, second)
    assert.ok(asked.findIndex(([, u]) => u === `/emails/${first}/cancel`) > asked.findIndex(([, , b]) => b?.scheduled_at && b !== held[0][2]), 'new one first, then the old one is stopped')
    canStop = false
    assert.equal((await call('post', `/trips/${code}/safety/safe`, asha.token)).status, 503, 'says so when the email could not be stopped')
    assert.ok((await see(asha)).check)
    canStop = true
    ok(await call('post', `/trips/${code}/safety/safe`, asha.token))
    assert.ok(asked.some(([, u]) => u === `/emails/${second}/cancel`))

    // A "Sending access" key on the live site: switched off, never half working
    full = false
    const fresh = await import('../src/services/later.js?limited')
    assert.equal(await fresh.canHoldEmails(), false)
  } finally {
    globalThis.fetch = real
    env.resendKey = ''
  }
})
