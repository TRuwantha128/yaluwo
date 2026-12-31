// Tour guides, shared expenses, who brings what, matching and the late "arrived safely" message
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { call, createOwner, db, ok, png, register, resetDb, verifyNic } from './helpers.js'
import { addDays, colomboDate, setClock } from '../src/lib/time.js'
import { safeArrivalCheck } from '../src/jobs/scheduler.js'
import { balances, settle, split } from '../src/services/expenses.js'
import { groupMatch, pairScore } from '../src/services/match.js'

const nic = (serial) => `1995569${String(serial).padStart(5, '0')}` // 10 March 1995, female
const quiz = { budget: 'MID', pace: 'BALANCED', food: 'ANYTHING', smoking: 'NO', drinking: 'NO', wake_time: 'EARLY' }
let admin, asha, nimali, outsider, guide, areaGuide, code
const start = addDays(colomboDate(), 20)

async function guideProfile(g, { type, place, lat, lng, price }) {
  const l = ok(await call('post', '/partner/listings', g.token).send({ kind: 'GUIDE', name: `${place} walks`, description: 'Licensed guide for small groups, history and tea.', placeName: place, lat, lng, details: { guideType: type, languages: ['English', 'Tamil'], years: 8, skills: ['History'], drives: false } }), 201).listing
  ok(await call('put', `/partner/listings/${l.id}/items`, g.token).send({ items: [{ name: 'Full day', unit: 'DAY', price, capacity: 8, quantity: 1 }] }))
  ok(await call('post', `/partner/listings/${l.id}/photos`, g.token).attach('photos', png(), 'a.png').attach('photos', png(), 'b.png').attach('photos', png(), 'c.png'))
  ok(await call('post', `/partner/listings/${l.id}/submit`, g.token).field('number', `SL-${l.id}-77`).field('expiresOn', addDays(colomboDate(), 400)).attach('document', png(), 'licence.png'))
  const check = ok(await call('get', '/admin/verifications', admin.token)).verifications.find((v) => v.type === 'SLTDA')
  ok(await call('post', `/admin/verifications/${check.id}/decide`, admin.token).send({ decision: 'APPROVE' }))
  return l.id
}

before(async () => {
  await resetDb()
  admin = await createOwner()
  let n = 0
  const person = async (name, partnerRole = null) => {
    n++
    const p = await register({ name, email: `${name.split(' ')[0].toLowerCase()}@example.lk`, phone: `07712000${String(n).padStart(2, '0')}`, partnerRole })
    await verifyNic(p, nic(n), admin)
    return p
  }
  asha = await person('Asha Perera')
  nimali = await person('Nimali Silva')
  outsider = await person('Kavya Raj')
  guide = await person('Ruwani Fernando', 'GUIDE')
  areaGuide = await person('Meena Kumar', 'GUIDE')
  await db('preferences').insert([asha, nimali].map((p) => ({ user_id: p.user.id, ...quiz })))
})
after(async () => {
  setClock(null)
  await db.destroy()
})

test('money is split in cents and nothing is lost', () => {
  assert.deepEqual(split(100, [1, 2, 3]).map(([, c]) => c), [3334, 3333, 3333])
  const b = balances([{ paidBy: 1, amount: 9000, sharedWith: [1, 2, 3] }, { paidBy: 2, amount: 3000, sharedWith: [2, 3] }])
  assert.equal(Object.values(b).reduce((s, x) => s + x, 0), 0)
  assert.deepEqual(settle(b), [{ from: '3', to: '1', amount: 4500 }, { from: '2', to: '1', amount: 1500 }])
  assert.deepEqual(settle(balances([{ paidBy: 1, amount: 100, sharedWith: [1, 2] }, { paidBy: 2, amount: 50, sharedWith: [1] }])), [])
})

test('matching: same answers 100, near answers count half, private topics are not named', () => {
  assert.equal(pairScore(quiz, quiz).score, 100)
  assert.equal(pairScore(quiz, { ...quiz, budget: 'COMFORT' }).score, 88)
  assert.equal(pairScore(quiz, {}), null)
  const m = groupMatch(quiz, { ...quiz, smoking: 'YES', drinking: 'YES', food: 'HALAL', wake_time: 'LATE' }, [quiz])
  assert.ok(m.score < 100 && m.score > 60)
  assert.ok(![...m.good, ...m.talk].some((t) => ['smoking', 'drinking', 'food'].includes(t)))
})

test('guides: profile, public list, calendar', async () => {
  const before = ok(await call('get', '/partner/dashboard', guide.token))
  assert.ok(before.steps.some((s) => s.text.includes('SLTDA')))
  assert.equal(ok(await call('get', '/partner/guide/trips', guide.token)).reason, 'NOT_READY')
  assert.equal((await call('get', '/partner/guide/trips', asha.token)).status, 403)
  const id = await guideProfile(guide, { type: 'NATIONAL', place: 'Kandy', lat: 7.2906, lng: 80.6337, price: 10000 })
  await guideProfile(areaGuide, { type: 'AREA', place: 'Jaffna', lat: 9.6615, lng: 80.0255, price: 8000 })
  const { guides } = ok(await call('get', '/guides'))
  assert.equal(guides.length, 2)
  const g = guides.find((x) => x.id === id)
  assert.deepEqual([g.details.years, g.details.skills, g.tripsLed], [8, ['History'], 0])
  assert.ok(!/SL-\d|\+94|@example/.test(JSON.stringify(guides)), 'no licence number, phone or email')
  // A closed day takes the guide off the list for those dates only
  ok(await call('put', `/partner/listings/${id}/closed`, guide.token).send({ date: start, closed: true }))
  assert.equal(ok(await call('get', `/guides?from=${start}&to=${addDays(start, 1)}`)).guides.length, 1)
  assert.equal(ok(await call('get', `/guides?from=${addDays(start, 3)}&to=${addDays(start, 4)}`)).guides.length, 2)
  ok(await call('put', `/partner/listings/${id}/closed`, guide.token).send({ date: start, closed: false }))
})

test('a guide offers, the organiser accepts, and the job is on the calendar', async () => {
  const stops = [{ name: 'Colombo', lat: 6.9271, lng: 79.8612, nights: 0, placeRef: 'colombo' }, { name: 'Kandy', lat: 7.2906, lng: 80.6337, nights: 1, placeRef: 'kandy' }, { name: 'Ella', lat: 6.8667, lng: 81.0466, nights: 1, placeRef: 'ella' }]
  code = ok(await call('post', '/trips', asha.token).send({ title: 'Hill country loop', startDate: start, seats: 4, stops }), 201).code
  ok(await call('post', `/trips/${code}/submit`, asha.token))
  const card = ok(await call('get', '/trips', nimali.token)).trips[0]
  assert.equal(card.match, 100)
  ok(await call('post', `/trips/${code}/join-requests`, nimali.token).send({ message: 'Hello, I love trains.' }), 201)
  const [ask] = ok(await call('get', `/trips/${code}`, asha.token)).trip.requests
  assert.equal(ask.match, 100)
  ok(await call('post', `/trips/${code}/members/${ask.memberId}/approve`, asha.token))

  // The area guide in Jaffna is not licensed for the hill country
  assert.equal(ok(await call('get', '/partner/guide/trips', areaGuide.token)).trips.length, 0)
  assert.equal((await call('post', '/partner/guide/offers', areaGuide.token).send({ tripCode: code, price: 8000 })).status, 409)
  const [job] = ok(await call('get', '/partner/guide/trips', guide.token)).trips
  assert.deepEqual([job.lead.days, job.price, job.lowest], [3, 30000, 15000])
  for (const price of [14000, 31000]) assert.equal((await call('post', '/partner/guide/offers', guide.token).send({ tripCode: code, price })).status, 400)
  assert.equal((await call('post', '/partner/guide/offers', guide.token).send({ tripCode: code, price: 27000, note: 'Call 0771234567' })).status, 400)
  ok(await call('post', '/partner/guide/offers', guide.token).send({ tripCode: code, price: 27000, note: 'I know the tea trails well.' }), 201)

  assert.equal((await call('get', `/trips/${code}/guide-offers`, outsider.token)).status, 403)
  const [offer] = ok(await call('get', `/trips/${code}/guide-offers`, nimali.token)).offers
  assert.equal((await call('post', `/guide-offers/${offer.id}/accept`, asha.token)).status, 409, 'the group must be locked first')
  ok(await call('post', `/trips/${code}/lock`, asha.token))
  assert.equal((await call('post', `/guide-offers/${offer.id}/accept`, nimali.token)).status, 403)
  ok(await call('post', `/guide-offers/${offer.id}/accept`, asha.token))
  assert.equal((await call('post', `/guide-offers/${offer.id}/accept`, asha.token)).status, 409, 'only once')
  const b = await db('bookings').first()
  assert.deepEqual([b.kind, b.status, Number(b.amount)], ['GUIDE', 'ACCEPTED', 27000])
  assert.equal(Number(b.commission) + Number(b.partner_net), 27000)
  assert.equal(ok(await call('get', '/partner/guide/calendar', guide.token)).booked.length, 1)
  assert.equal(ok(await call('get', `/guides?from=${start}&to=${addDays(start, 2)}`)).guides.length, 1, 'booked, so not free')
})

test('the guide sheet opens only when the trip is confirmed', async () => {
  const b = await db('bookings').first()
  assert.equal((await call('get', `/partner/guide/jobs/${b.id}/sheet`, guide.token)).status, 409)
  await db('trips').where({ code }).update({ status: 'CONFIRMED' })
  assert.equal((await call('get', `/partner/guide/jobs/${b.id}/sheet`, areaGuide.token)).status, 404)
  const sheet = ok(await call('get', `/partner/guide/jobs/${b.id}/sheet`, guide.token))
  assert.deepEqual(sheet.people.map((p) => p.name).sort(), ['Asha', 'Nimali'])
  const text = JSON.stringify(sheet)
  assert.ok(!text.includes('Perera') && !text.includes('@example') && !text.includes(nimali.phone))
  assert.equal((await call('put', `/partner/guide/jobs/${b.id}/note`, areaGuide.token).send({ note: 'Hi' })).status, 404)
  ok(await call('put', `/partner/guide/jobs/${b.id}/note`, guide.token).send({ note: 'Wear shoes you can take off.' }))
  assert.equal(ok(await call('get', `/trips/${code}`, nimali.token)).trip.bookings[0].partnerNote, 'Wear shoes you can take off.')
})

test('shared expenses: only the group, right sums, only the receiver confirms', async () => {
  const [a, n] = [String(asha.user.id), String(nimali.user.id)]
  assert.equal((await call('get', `/trips/${code}/expenses`, outsider.token)).status, 403)
  assert.equal((await call('get', `/trips/${code}/expenses`, guide.token)).status, 403)
  const lunch = { title: 'Lunch', amount: 5000, category: 'FOOD', paidBy: a, sharedWith: [a, n] }
  assert.equal((await call('post', `/trips/${code}/expenses`, asha.token).send({ ...lunch, sharedWith: [a, String(outsider.user.id)] })).status, 400)
  const book = ok(await call('post', `/trips/${code}/expenses`, asha.token).send(lunch), 201)
  assert.deepEqual(book.settle, [{ from: n, to: a, amount: 2500 }])
  assert.equal((await call('post', `/trips/${code}/paybacks`, nimali.token).send({ from: n, amount: 2500 })).status, 409, 'the one who owes cannot say it was paid')
  const after = ok(await call('post', `/trips/${code}/paybacks`, asha.token).send({ from: n, amount: 2500 }), 201)
  assert.deepEqual([after.settle, after.total], [[], 5000])
  assert.equal((await call('delete', `/expenses/${book.expenses[0].id}`, nimali.token)).status, 403)
})

test('who brings what: one person per thing', async () => {
  assert.equal((await call('get', `/trips/${code}/items`, outsider.token)).status, 403)
  const list = ok(await call('post', `/trips/${code}/items`, asha.token).send({ names: ['First aid kit', 'Speaker'] }), 201).items
  assert.equal(ok(await call('post', `/trips/${code}/items`, nimali.token).send({ names: ['speaker'] }), 201).items.length, 2, 'no doubles')
  ok(await call('post', `/items/${list[0].id}/bring`, nimali.token).send({ bring: true }))
  assert.equal((await call('post', `/items/${list[0].id}/bring`, asha.token).send({ bring: true })).status, 409)
  assert.equal((await call('delete', `/items/${list[0].id}`, nimali.token)).status, 403)
  ok(await call('delete', `/items/${list[0].id}`, asha.token))
})

test('a server that slept through 11 pm still sends the safety message, once', async () => {
  await db('trips').where({ code }).update({ status: 'ONGOING' })
  setClock(() => new Date(`${addDays(start, 1)}T06:30:00+05:30`))
  assert.equal(await safeArrivalCheck(), 0, 'too late in the morning')
  setClock(() => new Date(`${addDays(start, 1)}T02:10:00+05:30`))
  assert.equal(await safeArrivalCheck(), 2)
  assert.equal(await safeArrivalCheck(), 0)
  assert.equal((await db('notifications').where({ type: 'NOT_ARRIVED' })).length, 1)
})
