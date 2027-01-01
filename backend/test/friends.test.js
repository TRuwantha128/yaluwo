// Waiting list, invites, notifications on the phone, and the partner's numbers
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { call, createOwner, db, ok, register, resetDb, verifyNic } from './helpers.js'
import { addDays, colomboDate } from '../src/lib/time.js'
import { forgetPushKeys, pushServiceOk, setPushSender } from '../src/services/push.js'

let admin, asha, nimali, kavya, ravi, driver, code
const device = (n, host = 'fcm.googleapis.com') => ({ endpoint: `https://${host}/fcm/send/phone-${n}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const pushes = []

before(async () => {
  await resetDb()
  forgetPushKeys()
  setPushSender(async (d, payload) => {
    if (d.endpoint.endsWith('gone')) throw Object.assign(new Error('gone'), { statusCode: 410 })
    pushes.push({ to: d.endpoint, ...JSON.parse(payload) })
  })
  admin = await createOwner()
  let n = 0
  const person = async (name, gender = 'FEMALE') => {
    n++
    const p = await register({ name, gender, email: `${name.split(' ')[0].toLowerCase()}@example.lk`, phone: `07140000${String(n).padStart(2, '0')}`, partnerRole: name === 'Sunil Dias' ? 'DRIVER' : null })
    await verifyNic(p, `1995${gender === 'MALE' ? '069' : '569'}${String(n).padStart(5, '0')}`, admin)
    return p
  }
  asha = await person('Asha Perera')
  nimali = await person('Nimali Silva')
  kavya = await person('Kavya Raj')
  ravi = await person('Ravi Kumar', 'MALE')
  driver = await person('Sunil Dias', 'MALE')
  const stops = [{ name: 'Colombo', lat: 6.9271, lng: 79.8612, nights: 0 }, { name: 'Ella', lat: 6.8667, lng: 81.0466, nights: 2 }]
  code = ok(await call('post', '/trips', asha.token).send({ title: 'Ella weekend', startDate: addDays(colomboDate(), 20), seats: 2, genderRule: 'WOMEN', stops }), 201).code
  ok(await call('post', `/trips/${code}/submit`, asha.token))
})
after(() => db.destroy())

const join = async (who) => {
  ok(await call('post', `/trips/${code}/join-requests`, who.token).send({ message: 'Hello, I love trains.' }), 201)
  return ok(await call('get', `/trips/${code}`, asha.token)).trip.requests.at(-1)
}

test('only the browser makers can be called', () => {
  for (const good of ['https://fcm.googleapis.com/fcm/send/x', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://web.push.apple.com/x', 'https://db5p.notify.windows.com/w/?token=x']) assert.ok(pushServiceOk(good), good)
  for (const evil of ['http://fcm.googleapis.com/x', 'https://127.0.0.1/x', 'https://fcm.googleapis.com.evil.lk/x', 'https://evil.lk/fcm.googleapis.com', 'https://fcm.googleapis.com@evil.lk/x', 'https://fcm.googleapis.com:8443/x', 'file:///etc/passwd', 'x']) assert.ok(!pushServiceOk(evil), evil)
})

test('a full trip has a waiting list, and a free seat reaches everyone on it, also on the phone', async () => {
  assert.equal((await call('post', `/trips/${code}/waitlist`, kavya.token)).status, 409, 'there is still a seat')
  const ask = await join(nimali)
  ok(await call('post', `/trips/${code}/members/${ask.memberId}/approve`, asha.token))
  assert.equal(ok(await call('get', `/trips/${code}`)).trip.status, 'FULL')
  assert.equal((await call('post', `/trips/${code}/waitlist`)).status, 401)
  assert.equal((await call('post', `/trips/${code}/waitlist`, ravi.token)).status, 403, 'women only')
  assert.equal((await call('post', `/trips/${code}/waitlist`, nimali.token)).status, 409, 'already in')
  assert.equal(ok(await call('post', `/trips/${code}/waitlist`, kavya.token), 201).place, 1)
  assert.equal(ok(await call('post', `/trips/${code}/waitlist`, kavya.token), 201).place, 1, 'twice is fine')
  assert.equal(ok(await call('get', `/trips/${code}`, kavya.token)).trip.viewer.waitPlace, 1)
  assert.equal(ok(await call('get', `/trips/${code}`, asha.token)).trip.waiting, 1)
  assert.equal(ok(await call('get', `/trips/${code}`, nimali.token)).trip.waiting, undefined)

  assert.ok(ok(await call('get', '/push/key', kavya.token)).key.length > 80)
  assert.ok(!(await db('push_keys').first()).private_key_enc.match(/^[\w-]{43}$/), 'the private half is encrypted')
  assert.equal((await call('post', '/me/push', kavya.token).send(device(1, 'evil.lk'))).status, 400)
  ok(await call('post', '/me/push', kavya.token).send(device(1)), 201)
  ok(await call('post', '/me/push', kavya.token).send({ ...device(1), endpoint: 'https://fcm.googleapis.com/gone' }), 201)
  ok(await call('post', `/trips/${code}/leave`, nimali.token))
  await wait(300)
  assert.deepEqual(pushes.map((p) => [p.title, p.link]), [['A seat is free: Ella weekend', `/trips/${code}`]])
  assert.equal((await db('push_devices')).length, 1, 'a phone that switched it off is forgotten')
  const again = await join(kavya)
  assert.equal(again.waitPlace, 1)
  ok(await call('post', `/trips/${code}/members/${again.memberId}/approve`, asha.token))
  assert.equal((await db('trip_waitlist')).length, 0)
})

test('the phone follows the person who logs in, and logging out stops it', async () => {
  ok(await call('post', '/me/push', ravi.token).send(device(1)), 201)
  assert.deepEqual((await db('push_devices')).map((d) => String(d.user_id)), [String(ravi.user.id)])
  ok(await call('post', '/me/push/off', kavya.token).send({ endpoint: device(1).endpoint }))
  assert.equal((await db('push_devices')).length, 1, 'not yours to switch off')
  ok(await call('post', '/me/push/off', ravi.token).send({ endpoint: device(1).endpoint }))
  assert.equal((await db('push_devices')).length, 0)
})

test('an invite is counted once, and the organiser sees whose friend it is', async () => {
  const mine = ok(await call('get', '/me/invite', asha.token))
  assert.equal(mine.code, ok(await call('get', '/me/invite', asha.token)).code)
  assert.deepEqual(ok(await call('get', `/invites/${mine.code}`)), { name: 'Asha' })
  assert.equal((await call('get', '/invites/nothing')).status, 404)
  const friend = await register({ name: 'Tharushi Alwis', email: 'tharushi@example.lk', phone: '0714000050', invite: mine.code })
  assert.equal(ok(await call('get', '/me/invite', asha.token)).joined, 1)
  ok(await call('post', `/trips/${code}/leave`, kavya.token))
  assert.equal((await join(friend)).friendOf, 'Asha')
})

test('the partner sees their own numbers only', async () => {
  const empty = ok(await call('get', '/partner/stats', driver.token))
  assert.deepEqual([empty.months.length, empty.months.at(-1).month, empty.accepted, empty.rating], [6, colomboDate().slice(0, 7), null, null])
  assert.equal((await call('get', '/partner/stats', asha.token)).status, 403)
  const trip = await db('trips').where({ code }).first()
  await db('trips').where({ id: trip.id }).update({ start_date: `${colomboDate().slice(0, 7)}-01` })
  const row = { trip_id: trip.id, kind: 'TRANSPORT', amount: 20000, commission_rate: 10, commission: 2000, partner_net: 18000, price_breakdown_json: '{}' }
  await db('bookings').insert([{ ...row, code: 'B1', partner_id: driver.user.id, status: 'COMPLETED' }, { ...row, code: 'B2', partner_id: driver.user.id, status: 'DECLINED' }, { ...row, code: 'B3', partner_id: admin.id, status: 'COMPLETED' }])
  const s = ok(await call('get', '/partner/stats', driver.token))
  assert.deepEqual([s.months.at(-1), s.accepted, s.answered], [{ month: colomboDate().slice(0, 7), trips: 1, net: 18000 }, 50, 2])
})
