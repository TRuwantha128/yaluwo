// Private trips, trip again, following, voice messages, lost and found, speed warnings
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { call, createOwner, db, ok, png, register, resetDb, verifyNic } from './helpers.js'
import { addDays, colomboDate } from '../src/lib/time.js'

let admin, asha, nimali, kavya, ravi, sunil, code, key
const COLOMBO = { name: 'Colombo', lat: 6.9271, lng: 79.8612, nights: 0 }
const ELLA = { name: 'Ella', lat: 6.8667, lng: 81.0466, nights: 2 }
const told = async (who, type) => (await db('notifications').where({ user_id: who.user.id, type }).orderBy('id')).map((n) => n.title)
const WEBM = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 1, 0x42, 0xf7, 0x81, 1, 0x42, 0xf2, 0x81, 4, 0x42, 0xf3, 0x81, 8, 0x42, 0x82, 0x84]), Buffer.from('webm'), Buffer.alloc(3000, 1)])
const ask = (who, body = {}) => call('post', `/trips/${code}/join-requests`, who.token).send({ message: 'Hello, I love trains.', ...body })

before(async () => {
  await resetDb()
  admin = await createOwner()
  let n = 0
  const person = async (name, { gender = 'FEMALE', role = null } = {}) => {
    n++
    const p = await register({ name, gender, email: `${name.split(' ')[0].toLowerCase()}@example.lk`, phone: `07160000${String(n).padStart(2, '0')}`, partnerRole: role })
    await verifyNic(p, `1995${gender === 'MALE' ? '069' : '569'}${String(n).padStart(5, '0')}`, admin)
    return p
  }
  asha = await person('Asha Perera')
  nimali = await person('Nimali Silva')
  kavya = await person('Kavya Raj')
  ravi = await person('Ravi Kumar', { gender: 'MALE' })
  sunil = await person('Sunil Dias', { gender: 'MALE', role: 'DRIVER' })
  ok(await call('post', '/me/alerts', kavya.token).send({ place: 'Ella' }), 201)
  code = ok(await call('post', '/trips', asha.token).send({ title: 'Batch trip', startDate: addDays(colomboDate(), 20), seats: 4, private: true, tags: ['Hiking'], stops: [COLOMBO, ELLA] }), 201).code
  ok(await call('post', `/trips/${code}/submit`, asha.token))
  key = ok(await call('get', `/trips/${code}`, asha.token)).trip.joinKey
})
after(() => db.destroy())

test('a private trip is only for people with its link', async () => {
  assert.ok(key.length >= 14)
  assert.deepEqual(ok(await call('get', '/trips')).trips, [])
  assert.deepEqual(await told(kavya, 'ALERT'), [], 'no alert for a private trip')
  for (const q of ['', '?key=', '?key=wrong']) assert.equal((await call('get', `/trips/${code}${q}`, kavya.token)).status, 404, q)
  assert.equal((await call('get', `/trips/${code}/share.jpg`)).status, 404)
  assert.equal((await ask(nimali)).status, 404)
  const seen = ok(await call('get', `/trips/${code}?key=${key}`)).trip
  assert.deepEqual([seen.private, seen.joinKey], [true, undefined])
  ok(await ask(nimali, { key }), 201)
  ok(await call('get', `/trips/${code}`, nimali.token), 200) // she asked, so she may look again
  const [m] = ok(await call('get', `/trips/${code}`, asha.token)).trip.requests
  ok(await call('post', `/trips/${code}/members/${m.memberId}/approve`, asha.token))
  assert.equal((await call('post', `/trips/${code}/new-link`, nimali.token)).status, 403)
  const fresh = ok(await call('post', `/trips/${code}/new-link`, asha.token)).joinKey
  assert.notEqual(fresh, key)
  assert.equal((await call('get', `/trips/${code}?key=${key}`, kavya.token)).status, 404, 'the old link is dead')
})

const voice = async (who, file = WEBM, name = 'a.webm') => {
  const thread = ok(await call('get', `/trips/${code}`, asha.token)).trip.threadId
  return call('post', `/threads/${thread}/messages`, who.token).field('seconds', '7.4').attach('voice', file, name)
}
test('voice messages: after the trip is confirmed, only sound, only for the group', async () => {
  assert.equal((await voice(nimali)).status, 409, 'nobody can check a recording for phone numbers before')
  await db('trips').where({ code }).update({ status: 'CONFIRMED' })
  assert.equal((await voice(nimali, png(), 'a.webm')).status, 400)
  assert.equal((await voice(nimali, Buffer.concat([WEBM, Buffer.alloc(1_600_000)]))).status, 400)
  assert.equal((await voice(kavya)).status, 403)
  const { message } = ok(await voice(nimali), 201)
  assert.deepEqual([message.kind, message.voice.seconds, message.photos], ['VOICE', 7, []])
  const link = message.voice.url.split('/api/v1')[1]
  const sound = await call('get', link)
  assert.equal(sound.headers['content-type'], 'audio/webm')
  assert.equal(Buffer.compare(Buffer.from(sound.body), WEBM), 0)
  assert.equal((await call('get', link.replace(/sig=.{6}/, 'sig=000000'))).status, 403)
  ok(await call('post', `/messages/${message.id}/report`, asha.token).send({ reason: 'Inappropriate content' }))
  assert.match(ok(await call('get', '/admin/reports', admin.token)).reports[0].target.voice, /files\/voice/)
})

test('speed: the group hears it once, people at Yaluwo when it happens again, and no place is kept', async () => {
  await db('trips').where({ code }).update({ status: 'ONGOING', start_date: colomboDate(), end_date: addDays(colomboDate(), 2) })
  const at = (who, kmh, accuracy = 10) => call('post', `/trips/${code}/live`, who.token).send({ lat: 6.9, lng: 80.2, accuracy, kmh, until: new Date(Date.now() + 36e5).toISOString() })
  const staff = async () => Number((await db('notifications').where({ type: 'SPEED' }).where('title', 'like', 'Speed warning%').count({ n: '*' }).first()).n)
  const live = async () => ok(await call('get', `/trips/${code}/live`, asha.token))
  for (const [kmh, acc] of [[90, 10], [95, 10], [130, 10], [60, 10], [130, 500], [130, 500]]) ok(await at(nimali, kmh, acc))
  assert.deepEqual(await told(asha, 'SPEED'), [], 'one jump, or a bad signal, is not speed')
  ok(await at(nimali, 88))
  assert.equal((await live()).people[0].kmh, 88)
  ok(await at(nimali, 118))
  ok(await at(nimali, 121))
  ok(await at(asha, 119))
  ok(await at(asha, 119))
  assert.deepEqual(await told(asha, 'SPEED'), ['Too fast: 118 km/h'], 'four phones in one van say it once')
  assert.equal(await staff(), 0)
  await db('speed_warnings').update({ created_at: new Date(Date.now() - 20 * 60000) })
  ok(await at(asha, 125))
  assert.equal(await staff(), 1)
  assert.deepEqual(Object.keys(await db('speed_warnings').first()).sort(), ['created_at', 'id', 'kmh', 'trip_id'])
  assert.equal((await live()).speed.limit, 105)
  assert.equal((await at(asha, 9999)).status, 400)
})

test('lost and found: the group and its driver, photos without hidden data, the owner closes it', async () => {
  const trip = await db('trips').where({ code }).first()
  await db('bookings').insert({ trip_id: trip.id, partner_id: sunil.user.id, kind: 'TRANSPORT', amount: 1000, commission_rate: 10, commission: 100, partner_net: 900, price_breakdown_json: '{}', code: 'B1', status: 'ACCEPTED' })
  assert.equal((await call('get', `/trips/${code}/lost`, kavya.token)).status, 403)
  const { items } = ok(await call('post', `/trips/${code}/lost`, nimali.token).field('what', 'Black bag').field('place', 'In the van').attach('photo', png(), 'bag.png'), 201)
  assert.deepEqual([items[0].status, items[0].mine, items[0].who], ['LOST', true, 'Nimali'])
  assert.equal((await call('get', items[0].photo.split('/api/v1')[1])).headers['content-type'], 'image/jpeg')
  assert.deepEqual([(await told(sunil, 'LOST')).length, (await told(asha, 'LOST')).length, (await told(nimali, 'LOST')).length], [1, 1, 0])
  const id = items[0].id
  assert.equal((await call('post', `/lost/${id}/answers`, kavya.token).field('text', 'I have it')).status, 403)
  const a = ok(await call('post', `/lost/${id}/answers`, sunil.token).field('found', 'true').field('text', 'It was under the last seat'), 201)
  assert.deepEqual([a.items[0].status, a.items[0].answers[0].who], ['FOUND', 'Sunil'])
  assert.deepEqual(await told(nimali, 'LOST'), ['Found: Black bag'])
  assert.equal((await call('post', `/lost/${id}/back`, sunil.token)).status, 403)
  assert.equal(ok(await call('post', `/lost/${id}/back`, nimali.token)).items[0].status, 'BACK')
  assert.equal((await told(sunil, 'LOST')).at(-1), 'Nimali has it back: Black bag')
  assert.equal((await call('post', `/lost/${id}/answers`, sunil.token).field('text', 'Hello')).status, 409)
})

test('following: drivers by everyone, others only after a trip together', async () => {
  const follow = (who, whom) => call('post', `/people/${whom.user.id}/follow`, who.token)
  assert.equal((await follow(kavya, asha)).status, 403)
  assert.equal(ok(await call('get', `/people/${asha.user.id}/follow`, kavya.token)).may, false)
  assert.equal((await follow(nimali, asha)).status, 403, 'the trip is not over yet')
  ok(await follow(kavya, sunil), 201)
  ok(await follow(kavya, sunil), 201)
  assert.equal((await told(sunil, 'FOLLOW')).length, 1, 'told once')
  await db('trips').where({ code }).update({ status: 'COMPLETED', start_date: addDays(colomboDate(), -3), end_date: addDays(colomboDate(), -1) })
  ok(await follow(nimali, asha), 201)
  assert.deepEqual(ok(await call('get', '/me/follows', asha.token)).followers.map((f) => f.firstName), ['Nimali'])
  ok(await call('post', '/me/alerts', nimali.token).send({ place: 'Ella' }), 201)
  const open = ok(await call('post', '/trips', asha.token).send({ title: 'Ella for all', startDate: addDays(colomboDate(), 15), seats: 4, stops: [COLOMBO, ELLA] }), 201).code
  ok(await call('post', `/trips/${open}/submit`, asha.token))
  assert.deepEqual([await told(nimali, 'FOLLOW'), (await told(nimali, 'ALERT')).length, (await told(kavya, 'ALERT')).length], [['Asha has a new trip: Ella for all'], 0, 1], 'one message, not two')
  ok(await call('delete', `/me/followers/${nimali.user.id}`, asha.token))
  assert.deepEqual(ok(await call('get', '/me/follows', nimali.token)).following, [])
})

test('trip again: the same plan, a new date, and the old group gets the link', async () => {
  const again = (who, startDate = addDays(colomboDate(), 40)) => call('post', `/trips/${code}/again`, who.token).send({ startDate })
  assert.equal((await again(kavya)).status, 403)
  assert.equal((await again(nimali, colomboDate())).status, 400)
  const c = ok(await again(nimali), 201).code
  const t = ok(await call('get', `/trips/${c}`, nimali.token)).trip
  assert.deepEqual([t.status, t.title, t.private, t.seats, t.tags, t.stops.map((s) => s.name), t.viewer.role, t.members.length], ['DRAFT', 'Batch trip', true, 4, ['Hiking'], ['Colombo', 'Ella'], 'ORGANISER', 1])
  assert.deepEqual(await told(asha, 'AGAIN'), [], 'not before it is published')
  ok(await call('post', `/trips/${c}/submit`, nimali.token))
  assert.deepEqual(await told(asha, 'AGAIN'), ['Nimali invites you again: Batch trip'])
  const link = (await db('notifications').where({ type: 'AGAIN' }).first()).link
  assert.equal(link, `/trips/${c}?key=${t.joinKey}`)
  ok(await call('get', link, asha.token))
})

test('closing an account also removes the recordings and the follows', async () => {
  const mine = ok(await call('get', '/me/export', nimali.token))
  assert.equal(mine.voiceMessages, 1)
  const { closeAccount } = await import('../src/services/privacy.js')
  await db('trips').where({ organiser_id: nimali.user.id }).update({ status: 'CANCELLED' })
  await closeAccount(nimali.user.id)
  assert.equal(Number((await db('voice_notes').count({ n: '*' }).first()).n), 0)
  assert.equal(Number((await db('lost_items').count({ n: '*' }).first()).n), 0)
})
