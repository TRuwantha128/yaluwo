// The trip story: who can add photos, what strangers see, and that hidden data in a photo is gone
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { call, createOwner, db, ok, register, resetDb, verifyNic } from './helpers.js'
import { addDays, colomboDate } from '../src/lib/time.js'

let admin, asha, nimali, outsider, code, link, tripId
const photo = (colour = '#2277aa') => sharp({ create: { width: 2400, height: 1600, channels: 3, background: colour } }).withExif({ IFD0: { Model: 'SecretPhone' }, IFD3: { GPSLatitude: '6/1 52/1 0/1', GPSLatitudeRef: 'N' } }).jpeg().toBuffer()
const add = (who, fields = {}, files = 1) => {
  const req = call('post', `/trips/${code}/photos`, who.token)
  for (const [k, v] of Object.entries(fields)) req.field(k, v)
  return Promise.all(Array.from({ length: files }, () => photo())).then((all) => { all.forEach((b, i) => req.attach('photos', b, `${i}.jpg`)); return req })
}
const path = (url) => url.split('/api/v1')[1]

before(async () => {
  await resetDb()
  admin = await createOwner()
  const person = async (name, n) => {
    const p = await register({ name, email: `${name.split(' ')[0].toLowerCase()}@example.lk`, phone: `071300000${n}` })
    await verifyNic(p, `1995569${String(n).padStart(5, '0')}`, admin)
    return p
  }
  asha = await person('Asha Perera', 1)
  nimali = await person('Nimali Silva', 2)
  outsider = await person('Kavya Raj', 3)
  const stops = [{ name: 'Colombo', lat: 6.9271, lng: 79.8612, nights: 0, placeRef: 'colombo' }, { name: 'Ella', lat: 6.8667, lng: 81.0466, nights: 2, placeRef: 'ella' }]
  code = ok(await call('post', '/trips', asha.token).send({ title: 'Ella weekend', startDate: addDays(colomboDate(), 20), seats: 4, stops }), 201).code
  ok(await call('post', `/trips/${code}/submit`, asha.token))
  ok(await call('post', `/trips/${code}/join-requests`, nimali.token).send({ message: 'Hello, I love trains.' }), 201)
  const [ask] = ok(await call('get', `/trips/${code}`, asha.token)).trip.requests
  ok(await call('post', `/trips/${code}/members/${ask.memberId}/approve`, asha.token))
  tripId = (await db('trips').where({ code }).first()).id
})
after(() => db.destroy())

test('photos open when the trip starts, for the group only', async () => {
  assert.equal((await add(asha)).status, 409)
  await db('trips').where({ id: tripId }).update({ status: 'ONGOING' })
  assert.equal((await add(outsider)).status, 403)
  assert.equal((await call('get', `/trips/${code}/photos`, outsider.token)).status, 403)
  assert.equal((await call('post', `/trips/${code}/photos`, asha.token).attach('photos', Buffer.from('not a photo'), 'x.jpg')).status, 400)
  assert.equal((await add(asha, { caption: 'Call 0771234567' })).status, 400)
  assert.equal((await add(asha, { day: '9' })).status, 400)
  ok(await add(asha, { day: '2', caption: 'Nine Arch Bridge', inStory: 'true' }), 201)
  const a = ok(await add(nimali, { inStory: 'false' }), 201)
  assert.deepEqual(a.photos.map((p) => [p.by, p.day, p.inStory, p.canRemove]), [['Nimali', 1, false, true], ['Asha', 2, true, false]])
})

test('the place and phone model hidden in a photo are removed, and it is made smaller', async () => {
  const before = await sharp(await photo()).metadata()
  assert.ok(before.exif)
  const [p] = ok(await call('get', `/trips/${code}/photos`, asha.token)).photos
  const img = await call('get', path(p.url))
  assert.equal(img.status, 200)
  const meta = await sharp(img.body).metadata()
  assert.deepEqual([meta.format, meta.width, meta.exif], ['jpeg', 1400, undefined])
  assert.ok(!img.body.includes('SecretPhone'))
  assert.equal((await call('get', path(p.url).replace(/sig=./, 'sig=z'))).status, 403)
})

test('the organiser shares the story only after the trip, without names', async () => {
  assert.equal((await call('put', `/trips/${code}/story`, asha.token).send({ open: true })).status, 409)
  await db('trips').where({ id: tripId }).update({ status: 'COMPLETED' })
  assert.equal((await call('put', `/trips/${code}/story`, nimali.token).send({ open: true })).status, 403)
  const a = ok(await call('put', `/trips/${code}/story`, asha.token).send({ open: true, intro: 'Two days of tea and trains.' }))
  link = a.story.link.split('/').pop()
  const s = ok(await call('get', `/story/${link}`))
  assert.equal(s.country, 'LK')
  assert.ok(!JSON.stringify(s.plan ?? {}).includes('notes'), 'notes of the group stay private')
  assert.deepEqual([s.title, s.people, s.photos.length, s.photos[0].caption], ['Ella weekend', 2, 1, 'Nine Arch Bridge'])
  const text = JSON.stringify(s)
  for (const secret of ['Asha', 'Nimali', 'Perera', code, 'amount', 'price']) assert.ok(!text.includes(secret), secret)
  assert.equal((await call('get', path(s.photos[0].url))).headers['content-type'], 'image/jpeg')
  // Nimali's photo was for the group only
  const own = await db('trip_photos').where({ in_story: false }).first('id')
  assert.equal((await call('get', `/story/${link}/photos/${own.id}.jpg`)).status, 404)
})

test('anyone in a photo can keep it out, and a closed link stays closed', async () => {
  const shown = ok(await call('get', `/trips/${code}/photos`, nimali.token)).photos.find((p) => p.inStory)
  assert.equal((await call('post', `/trip-photos/${shown.id}/keep-out`, outsider.token).send({ out: true })).status, 403)
  ok(await call('post', `/trip-photos/${shown.id}/keep-out`, nimali.token).send({ out: true }))
  assert.equal(ok(await call('get', `/story/${link}`)).photos.length, 0)
  assert.equal((await call('get', `/story/${link}/photos/${shown.id}.jpg`)).status, 404)
  assert.equal((await call('post', `/trip-photos/${shown.id}/keep-out`, asha.token).send({ out: false })).status, 403)
  ok(await call('post', `/trip-photos/${shown.id}/keep-out`, nimali.token).send({ out: false }))
  assert.equal(ok(await call('get', `/story/${link}`)).photos.length, 1)
  ok(await call('put', `/trips/${code}/story`, asha.token).send({ open: false }))
  assert.equal((await call('get', `/story/${link}`)).status, 404)
  const again = ok(await call('put', `/trips/${code}/story`, asha.token).send({ open: true }))
  assert.ok(!again.story.link.endsWith(link))
  assert.equal((await call('get', `/story/${link}`)).status, 404)
  await db('trips').where({ id: tripId }).update({ hidden: true })
  assert.equal((await call('get', `/story/${again.story.link.split('/').pop()}`)).status, 404, 'hidden by staff')
  await db('trips').where({ id: tripId }).update({ hidden: false })
})

test('limits, and removing', async () => {
  assert.equal((await add(nimali, {}, 8)).status, 409)
  const a = ok(await add(nimali, {}, 7), 201)
  assert.equal(a.left, 0)
  const his = a.photos.find((p) => p.by === 'Asha')
  assert.equal((await call('delete', `/trip-photos/${his.id}`, nimali.token)).status, 403)
  assert.equal(ok(await call('delete', `/trip-photos/${his.id}`, asha.token)).photos.length, 8)
})
