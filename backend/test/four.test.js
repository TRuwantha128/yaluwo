// What people like, photos of bills, and travel stamps
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { call, createOwner, db, ok, register, resetDb, verifyNic } from './helpers.js'
import { addDays, colomboDate } from '../src/lib/time.js'
import { withLikes } from '../src/services/match.js'
import { forgetOldFiles } from '../src/routes/afterwards.js'

let admin, asha, nimali, kavya, code, trip, photo
const COLOMBO = { name: 'Colombo', lat: 6.9271, lng: 79.8612, nights: 0 }
const ELLA = { name: 'Ella', lat: 6.8667, lng: 81.0466, nights: 2 }
const QUIZ = { budget: 'MID', pace: 'BALANCED', food: 'ANYTHING', smoking: 'NO', drinking: 'NO', wake_time: 'EARLY' }

before(async () => {
  await resetDb()
  admin = await createOwner()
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
  photo = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: '#ddd' } }).jpeg().withMetadata({ exif: { IFD0: { Model: 'SECRETPHONE' } } }).toBuffer()
  code = ok(await call('post', '/trips', asha.token).send({ title: 'Ella by train', startDate: addDays(colomboDate(), 20), seats: 4, tags: ['Hiking', 'Train ride'], stops: [COLOMBO, ELLA] }), 201).code
  ok(await call('post', `/trips/${code}/submit`, asha.token))
  trip = await db('trips').where({ code }).first()
})
after(() => db.destroy())
const card = async (who) => ok(await call('get', '/trips', who.token)).trips.find((t) => t.code === code)

test('likes change the score a little and give a reason', async () => {
  assert.deepEqual(withLikes(null, ['Hiking'], ['Hiking']), { match: null, likes: ['Hiking'] })
  assert.equal(withLikes({ score: 80 }, [], ['Hiking']).match.score, 80)
  assert.equal(withLikes({ score: 80 }, ['Beach'], ['Hiking']).match.score, 60)
  assert.equal(withLikes({ score: 80 }, ['Hiking', 'Surf', 'Food'], ['Hiking', 'Train ride']).match.score, 73)
  assert.equal(ok(await call('get', '/me', nimali.token)).preferences, null)
  ok(await call('put', '/me/interests', nimali.token).send({ interests: ['Hiking', 'Train ride', 'Hiking', 'Made up'] }))
  const me = ok(await call('get', '/me', nimali.token))
  assert.deepEqual(me.interests, ['Hiking', 'Train ride'])
  assert.equal(me.preferences, null, 'the six questions are still open')
  const before_ = await card(nimali)
  assert.deepEqual([before_.match, before_.likes], [null, ['Hiking', 'Train ride']])
  for (const p of [asha, nimali]) ok(await call('put', '/me/preferences', p.token).send(QUIZ))
  assert.deepEqual(ok(await call('get', '/me', nimali.token)).interests, ['Hiking', 'Train ride'], 'the questions keep the likes')
  assert.equal((await card(nimali)).match, 100)
  assert.deepEqual((await card(kavya)).likes, [])
  assert.equal((await call('put', '/me/interests', nimali.token).send({ interests: Array(7).fill('Hiking') })).status, 400)
})

test('a photo of the bill: for the group only, small, and without hidden data', async () => {
  await db('trip_members').insert({ trip_id: trip.id, user_id: nimali.user.id, role: 'MEMBER', status: 'APPROVED' })
  await db('trips').where({ id: trip.id }).update({ status: 'ONGOING' })
  const added = ok(await call('post', `/trips/${code}/expenses`, nimali.token).send({ title: 'Lunch in Kandy', amount: 4200, category: 'FOOD', paidBy: String(nimali.user.id), sharedWith: [String(nimali.user.id), String(asha.user.id)] }), 201)
  const id = added.expenses[0].id
  assert.equal(added.expenses[0].bill, null)
  const send = (who, file = photo) => call('post', `/expenses/${id}/bill`, who.token).attach('photo', file, 'bill.jpg')
  assert.equal((await send(kavya)).status, 403)
  assert.equal((await send(asha)).status, 403, 'not hers')
  assert.equal((await send(nimali, Buffer.from('not a photo'))).status, 400)
  const url = ok(await send(nimali), 201).expenses[0].bill
  const path = url.replace(/^https?:\/\/[^/]+/, '')
  assert.ok(path.includes('sig='))
  const file = await call('get', path.replace('/api/v1', '')).buffer(true).parse((r, cb) => { const b = []; r.on('data', (x) => b.push(x)); r.on('end', () => cb(null, Buffer.concat(b))) })
  assert.equal(file.status, 200)
  const meta = await sharp(file.body).metadata()
  assert.deepEqual([meta.format, meta.width, Boolean(meta.exif)], ['jpeg', 1400, false])
  assert.equal((await call('get', path.replace('/api/v1', '').replace(/sig=\w/, 'sig=0x'))).status, 403)
  assert.ok(ok(await call('get', `/trips/${code}/expenses`, asha.token)).expenses[0].bill, 'the whole group sees it')
  await db('trip_expenses').where({ id }).update({ created_at: new Date(Date.now() - 200 * 864e5) })
  await forgetOldFiles()
  assert.equal(ok(await call('get', `/trips/${code}/expenses`, asha.token)).expenses[0].bill, null)
  ok(await send(nimali), 201)
  ok(await call('delete', `/expenses/${id}`, nimali.token))
  assert.equal((await db('trip_expenses').where({ id }).first()).bill, null)
})

test('stamps come only from finished trips with a check-in', async () => {
  const stamps = async (who) => ok(await call('get', '/me/stamps', who.token)).trips
  await db('trip_members').where({ trip_id: trip.id, user_id: nimali.user.id }).update({ checked_in_at: new Date() })
  assert.deepEqual(await stamps(nimali), [], 'the trip is not over')
  await db('trips').where({ id: trip.id }).update({ status: 'COMPLETED' })
  const [t] = await stamps(nimali)
  assert.deepEqual([t.code, t.stops.map((s) => s.name)], [code, ['Colombo', 'Ella']])
  assert.deepEqual(await stamps(asha), [], 'she did not check in')
})
