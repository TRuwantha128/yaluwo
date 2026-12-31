// Codes, new devices, the automatic ID check, staff, support, privacy and partner services.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { call, createOwner, db, lastCode, login, ok, png, register, resetDb, stepUp } from './helpers.js'
import { judge, matchPercent, nameOnCard, numberOnCard, resumeChecks, setIdentityRunner } from '../src/services/identity.js'
import { totpAt } from '../src/lib/totp.js'
import { addDays, colomboDate } from '../src/lib/time.js'
import { clearSettingsCache } from '../src/services/settings.js'

let admin
before(async () => {
  await resetDb()
  admin = await createOwner()
})
after(async () => {
  setIdentityRunner(null)
  await db.destroy()
})

// Fake results from the face process, so these tests do not need photos of real people
const seen = (turn = 0.5) => ({ found: true, turn, pixels: 200, others: 0 })
const result = ({ card = 0.4, live = true, text = '' } = {}) => ({
  faces: { selfie: seen(), card: seen(), left: seen(live ? 0.3 : 0.5), right: seen(live ? 0.7 : 0.5), cardDistance: card, leftDistance: 0.3, rightDistance: 0.32 }, text, errors: [],
})
const sendNic = (who, nic, { source = 'camera', consent = 'true' } = {}) => {
  const r = call('post', '/me/verifications', who.token).field('type', 'NIC').field('number', nic).field('source', source).field('faceConsent', consent)
  for (const f of ['front', 'back', 'selfie', 'left', 'right']) r.attach(f, png(), `${f}.png`)
  return r
}
const latest = (id) => db('verifications').where({ id }).first()

test('codes: never shown in the reply, one use, wrong tries limited', async () => {
  const s = ok(await call('post', '/auth/otp/send').send({ channel: 'EMAIL', target: 'codes@test.lk', purpose: 'REGISTER' }))
  assert.equal(s.demoCode, undefined)
  const code = await lastCode('codes@test.lk')
  const wrong = code === '000000' ? '111111' : '000000'
  for (let i = 0; i < 5; i++) assert.equal((await call('post', '/auth/otp/verify').send({ channel: 'EMAIL', target: 'codes@test.lk', purpose: 'REGISTER', code: wrong })).status, 400)
  assert.equal((await call('post', '/auth/otp/verify').send({ channel: 'EMAIL', target: 'codes@test.lk', purpose: 'REGISTER', code })).status, 429)
})

let nimal
test('login: password then a code on a new device; a trusted device skips the code', async () => {
  nimal = await register({ name: 'Nimal Perera', email: 'nimal@test.lk', phone: '0771112223', gender: 'MALE', dob: '1990-08-21' })
  const first = ok(await call('post', '/auth/login').send({ identifier: 'nimal@test.lk', password: nimal.password }))
  assert.equal(first.codeRequired, true)
  assert.equal(first.channel, 'SMS')
  assert.equal(first.accessToken, undefined)
  assert.ok(!JSON.stringify(first).includes('0771112223') && !JSON.stringify(first).includes(nimal.phone))
  assert.equal((await call('post', '/auth/login/code').send({ loginToken: first.loginToken, code: '123' })).status, 400)
  const mail = ok(await call('post', '/auth/login/code/resend').send({ loginToken: first.loginToken, channel: 'EMAIL' }))
  assert.equal(mail.target.startsWith('n'), true)
  const done = await call('post', '/auth/login/code').send({ loginToken: mail.loginToken, code: await lastCode('nimal@test.lk') })
  ok(done)
  const device = done.headers['set-cookie'].find((c) => c.startsWith('ylw_td='))
  assert.match(device, /HttpOnly/)
  const again = ok(await call('post', '/auth/login').set('Cookie', device.split(';')[0]).send({ identifier: 'nimal@test.lk', password: nimal.password }))
  assert.ok(again.accessToken)
  // The cookie is for this person only
  const other = await register({ name: 'Other Person', email: 'other@test.lk', phone: '0771112224' })
  assert.equal(ok(await call('post', '/auth/login').set('Cookie', device.split(';')[0]).send({ identifier: 'other@test.lk', password: other.password })).codeRequired, true)
})

test('reading the card and judging: unsure never becomes a match', () => {
  assert.equal(matchPercent(0.6), 50)
  assert.ok(matchPercent(0.45) >= 80 && matchPercent(0.7) < 30)
  assert.equal(numberOnCard('NIC\n199023401234\n', '199023401234').ok, true)
  assert.equal(numberOnCard('nothing here', '199023401234').ok, null)
  assert.equal(numberOnCard('902341234V\n902341234V', '199023401234').ok, false)
  assert.equal(nameOnCard('PERERA NIMAL KUMARA', 'Nimal Perera').ok, true)
  assert.equal(nameOnCard('SILVA KAMAL', 'Nimal Perera').ok, null)
  const limits = { pass: 80, fail: 50 }
  const base = { typed: '199023401234', name: 'Nimal Perera', type: 'NIC', fromCamera: true, limits, earlier: [{ name: 'x', ok: true }] }
  const text = '199023401234 \n NIMAL PERERA'
  assert.equal(judge({ ...base, out: result({ text }) }).result, 'MATCH')
  assert.equal(judge({ ...base, out: result({ text, card: 0.55 }) }).result, 'REVIEW')
  assert.equal(judge({ ...base, out: result({ text, card: 0.75 }) }).result, 'MISMATCH')
  assert.equal(judge({ ...base, out: result({ text, live: false }) }).result, 'REVIEW')
  assert.equal(judge({ ...base, fromCamera: false, out: result({ text }) }).result, 'REVIEW')
  assert.equal(judge({ ...base, out: { faces: null, text: null } }).result, 'REVIEW')
  assert.equal(judge({ ...base, earlier: [{ name: 'Birth date matches', ok: false }], out: result({ text }) }).result, 'MISMATCH')
})

test('a clear match is approved at once; an old photo waits for staff, never rejected by the machine', async () => {
  setIdentityRunner(async () => result({ text: '199023401234\nNIMAL PERERA' }))
  const a = ok(await sendNic(nimal, '199023401234'), 201)
  assert.equal(a.checking, true)
  assert.equal(ok(await call('get', '/me', nimal.token)).verifications[0].checking, true)
  assert.equal((await call('post', `/admin/verifications/${a.id}/decide`, admin.token).send({ decision: 'APPROVE' })).status, 409)
  await resumeChecks()
  assert.equal((await latest(a.id)).status, 'APPROVED')
  assert.equal(ok(await call('get', '/auth/me', nimal.token)).user.verified, true)
  assert.ok(await db('audit_log').where({ action: 'VERIFICATION_AUTO_APPROVED', target_id: String(a.id) }).first())

  const old = await register({ name: 'Sunil Silva', email: 'sunil@test.lk', phone: '0771112225', gender: 'MALE', dob: '1970-08-21' })
  setIdentityRunner(async () => result({ card: 0.72, text: '702341234V' }))
  const b = ok(await sendNic(old, '702341234V'), 201)
  await resumeChecks()
  const row = await latest(b.id)
  assert.equal(row.status, 'PENDING')
  assert.equal(row.auto_result, 'MISMATCH')
  assert.equal(ok(await call('get', '/auth/me', old.token)).user.verified, false)
  ok(await call('post', `/admin/verifications/${b.id}/decide`, admin.token).send({ decision: 'APPROVE' }))
  assert.equal(ok(await call('get', '/auth/me', old.token)).user.verified, true)
})

test('no consent, uploads, a crash, or the switch off: always a person', async () => {
  const p = await register({ name: 'Kamal Fernando', email: 'kamal@test.lk', phone: '0771112226', gender: 'MALE', dob: '1990-08-21' })
  let ran = 0
  setIdentityRunner(async () => { ran++; return result({ text: '199023401235\nKAMAL FERNANDO' }) })
  const none = ok(await sendNic(p, '199023401235', { consent: 'false' }), 201)
  await resumeChecks()
  assert.equal(ran, 0)
  assert.equal((await latest(none.id)).status, 'PENDING')
  const up = ok(await sendNic(p, '199023401235', { source: 'upload' }), 201)
  await resumeChecks()
  assert.equal((await latest(up.id)).status, 'PENDING')
  setIdentityRunner(async () => { throw new Error('out of memory') })
  const crash = ok(await sendNic(p, '199023401235'), 201)
  await resumeChecks()
  assert.deepEqual([(await latest(crash.id)).status, (await latest(crash.id)).auto_status], ['PENDING', 'FAILED'])
  await db('settings').where({ key: 'accounts.auto_approve_match' }).update({ value: '0' })
  clearSettingsCache()
  setIdentityRunner(async () => result({ text: '199023401235\nKAMAL FERNANDO' }))
  const off = ok(await sendNic(p, '199023401235'), 201)
  await resumeChecks()
  assert.deepEqual([(await latest(off.id)).status, (await latest(off.id)).auto_result], ['PENDING', 'MATCH'])
  await db('settings').where({ key: 'accounts.auto_approve_match' }).update({ value: '1' })
  clearSettingsCache()
})

test('the real face process starts, reads pictures and answers (no face: a person decides)', async () => {
  setIdentityRunner(null)
  const p = await register({ name: 'Real Process', email: 'real@test.lk', phone: '0771112227', gender: 'MALE', dob: '1990-08-21' })
  const blank = await sharp({ create: { width: 900, height: 600, channels: 3, background: '#9ab' } }).jpeg().toBuffer()
  const send = call('post', '/me/verifications', p.token).field('type', 'NIC').field('number', '199023401236').field('source', 'camera').field('faceConsent', 'true')
  for (const f of ['front', 'back', 'selfie', 'left', 'right']) send.attach(f, blank, `${f}.jpg`)
  const v = ok(await send, 201)
  await resumeChecks()
  const row = await latest(v.id)
  assert.deepEqual([row.status, row.auto_status, row.auto_result], ['PENDING', 'DONE', 'REVIEW'])
})

let helper
test('staff: invited by the owner, two-step login, only their own screens, suspended at once', async () => {
  const step = await stepUp(admin.token, admin.password, admin.secret)
  assert.equal((await call('post', '/admin/staff/invites', admin.token).send({ name: 'Ruwan Staff', email: 'ruwan@team.lk', permissions: ['VERIFICATION'] })).body.error.code, 'STEP_UP_REQUIRED')
  assert.equal((await call('post', '/admin/staff/invites', nimal.token).set('X-Step-Up', step).send({ name: 'Bad Actor', email: 'bad@team.lk', permissions: ['FINANCE'] })).status, 403)
  const inv = ok(await call('post', '/admin/staff/invites', admin.token).set('X-Step-Up', step).send({ name: 'Ruwan Staff', email: 'ruwan@team.lk', permissions: ['VERIFICATION'] }), 201)
  const token = inv.link.split('/').at(-1)
  const page = ok(await call('get', `/staff-join/${token}`))
  const body = { phone: '0779998887', password: 'Staff-Pass-Long-2026', confirm: 'Staff-Pass-Long-2026' }
  assert.equal((await call('post', `/staff-join/${token}`).send({ ...body, code: '000000' })).status, 400)
  const joined = ok(await call('post', `/staff-join/${token}`).send({ ...body, code: totpAt(page.secret) }), 201)
  assert.equal(joined.backupCodes.length, 10)
  assert.equal((await call('get', `/staff-join/${token}`)).status, 400)
  const l = ok(await call('post', '/auth/login').send({ identifier: 'ruwan@team.lk', password: body.password, admin: true }))
  helper = { token: ok(await call('post', '/auth/2fa/login').send({ mfaToken: l.mfaToken, code: totpAt(page.secret) })).accessToken }
  ok(await call('get', '/admin/verifications', helper.token))
  for (const path of ['/admin/payments', '/admin/settings', '/admin/staff', '/admin/support', '/admin/exports/users.csv', '/admin/audit-log']) assert.equal((await call('get', path, helper.token)).status, 403, path)
  const { staff } = ok(await call('get', '/admin/staff', admin.token))
  ok(await call('put', `/admin/staff/${staff[0].id}`, admin.token).set('X-Step-Up', step).send({ active: false }))
  assert.equal((await call('get', '/admin/verifications', helper.token)).status, 401)
})

test('support: a ticket is a chat; staff reply, resolve, and the person rates it', async () => {
  const t = ok(await call('post', '/support/tickets', nimal.token).send({ category: 'PAYMENT', subject: 'Paid but not shown', message: 'I paid this morning, please check. My number is 0771112223' }), 201)
  assert.equal(t.priority, 'HIGH')
  assert.ok(ok(await call('get', '/admin/today', admin.token)).items.some((i) => i.kind === 'TICKET'))
  assert.equal((await call('get', `/threads/${t.threadId}/messages`, (await login('sunil@test.lk', nimal.password)).accessToken)).status, 403)
  const open = ok(await call('get', `/admin/support/${t.id}`, admin.token)).ticket
  assert.match(ok(await call('get', `/threads/${open.threadId}/messages`, admin.token)).messages[0].content, /0771112223/)
  ok(await call('post', `/threads/${open.threadId}/messages`, admin.token).send({ content: 'Found it, thank you.' }), 201)
  assert.equal(ok(await call('get', '/support/tickets', nimal.token)).tickets[0].status, 'WAITING')
  ok(await call('post', `/admin/support/${t.id}/status`, admin.token).send({ status: 'RESOLVED' }))
  ok(await call('post', `/support/tickets/${t.id}/rate`, nimal.token).send({ rating: 5 }))
  assert.ok(ok(await call('get', '/help')).articles.length >= 5)
})

let hotel
test('partner services: a hotel is checked, booked into a trip, and never over-booked', async () => {
  const host = await register({ name: 'Hotel Owner', email: 'hotel@test.lk', phone: '0772223334', partnerRole: 'SUPPLIER' })
  await db('users').where({ id: host.user.id }).update({ id_verified_at: new Date() })
  const base = { kind: 'STAY', name: 'Kandy Lake Rooms', description: 'Quiet rooms beside the lake in Kandy.', placeName: 'Kandy', lat: 7.2906, lng: 80.6337, details: {} }
  assert.equal((await call('post', '/partner/listings', host.token).send({ ...base, kind: 'GUIDE' })).status, 403)
  assert.equal((await call('get', '/partner/vehicles', host.token)).status, 403)
  hotel = ok(await call('post', '/partner/listings', host.token).send(base), 201).listing
  hotel = ok(await call('put', `/partner/listings/${hotel.id}/items`, host.token).send({ items: [{ name: 'Double room', unit: 'NIGHT', price: 8000, capacity: 2, quantity: 3 }] })).listing
  const photos = call('post', `/partner/listings/${hotel.id}/photos`, host.token)
  for (let i = 0; i < 3; i++) photos.attach('photos', png(), `${i}.png`)
  ok(await photos)
  ok(await call('post', `/partner/listings/${hotel.id}/submit`, host.token).field('number', 'PV-12345').attach('document', png(), 'br.png'))
  assert.equal((await call('get', `/listings/${hotel.id}`)).status, 404)
  const v = await db('verifications').where({ listing_id: hotel.id, status: 'PENDING' }).first()
  ok(await call('post', `/admin/verifications/${v.id}/decide`, admin.token).send({ decision: 'APPROVE' }))
  assert.equal(ok(await call('get', '/listings?kinds=STAY')).listings.length, 1)

  // A trip of 4 through Kandy
  const start = addDays(colomboDate(), 20)
  const { code } = ok(await call('post', '/trips', nimal.token).send({ title: 'Kandy weekend', startDate: start, seats: 5, stops: [{ name: 'Colombo', lat: 6.9271, lng: 79.8612, nights: 0 }, { name: 'Kandy', lat: 7.2906, lng: 80.6337, nights: 2 }] }), 201)
  const trip = await db('trips').where({ code }).first()
  await db('trips').where({ code }).update({ status: 'BOOKING' })
  for (const e of ['other@test.lk', 'sunil@test.lk', 'kamal@test.lk']) await db('trip_members').insert({ trip_id: trip.id, user_id: (await db('users').where({ email: e }).first()).id, status: 'APPROVED' })
  const near = ok(await call('get', `/trips/${code}/services`, nimal.token))
  assert.equal(near.people, 4)
  assert.equal(near.stops[0].listings.length, 0)
  assert.equal(near.stops[1].listings[0].name, 'Kandy Lake Rooms')
  const to = addDays(start, 2)
  const book = (quantity, price) => call('post', `/trips/${code}/services`, nimal.token).send({ listingId: hotel.id, from: start, to, items: [{ itemId: hotel.items[0].id, quantity, price }] })
  assert.equal((await book(1)).status, 409) // 2 beds for 4 people
  assert.equal((await book(4)).status, 409) // only 3 rooms
  const b = ok(await book(2, 1), 201)
  assert.equal(b.amount, 32000) // 2 rooms x 2 nights x 8000, whatever the browser says
  assert.equal((await book(2)).status, 409) // one room left
  ok(await call('post', `/partner/bookings/${b.id}/accept`, host.token))
  const seenBy = ok(await call('get', `/trips/${code}`, nimal.token)).trip.bookings[0]
  assert.equal(seenBy.listing.name, 'Kandy Lake Rooms')
  assert.equal(seenBy.partner.phone, null)
})

test('reports: numbers and CSV for the owner, formulas made safe', async () => {
  await db('trips').update({ title: '=HYPERLINK("http://x")' })
  const r = ok(await call('get', '/admin/analytics?days=30', admin.token))
  assert.ok(r.growth.signups >= 5 && r.idChecks.byResult.MATCH >= 1)
  const csv = await call('get', '/admin/exports/trips.csv', admin.token)
  assert.match(csv.text, /'=HYPERLINK/)
  assert.equal((await call('get', '/admin/exports/constructor.csv', admin.token)).status, 404)
  assert.equal((await call('get', '/admin/exports/users.csv', nimal.token)).status, 403)
})

test('privacy: download my data, close the account', async () => {
  const p = await register({ name: 'Leaving Soon', email: 'leaving@test.lk', phone: '0775556667' })
  const data = ok(await call('get', '/me/export', p.token))
  assert.equal(data.account.email, 'leaving@test.lk')
  assert.ok(!JSON.stringify(data).match(/password|totp|number_enc/))
  assert.equal((await call('post', '/me/close-account', p.token)).body.error.code, 'STEP_UP_REQUIRED')
  const busy = await stepUp(nimal.token, nimal.password)
  assert.equal((await call('post', '/me/close-account', nimal.token).set('X-Step-Up', busy)).status, 409) // still in a trip
  ok(await call('post', '/me/close-account', p.token).set('X-Step-Up', await stepUp(p.token, p.password)))
  assert.equal((await call('get', '/auth/me', p.token)).status, 401)
  assert.equal(await db('users').where({ email: 'leaving@test.lk' }).first(), undefined)
  await register({ name: 'Leaving Soon', email: 'leaving@test.lk', phone: '0775556667' }).catch((e) => assert.match(e.message, /429/)) // free to use again (or the hourly code limit)
})
