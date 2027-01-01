// Yaluwo World: votes, people from other countries, and partners only in Sri Lanka
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { call, db, ok, register, resetDb } from './helpers.js'
import { COUNTRIES, PARTNER_ONLY_HERE } from '../src/lib/countries.js'

let anna, ravi
before(async () => { await resetDb() })
after(() => db.destroy())

test('the country list is the same on the server and the website, and never holds Sri Lanka', () => {
  const site = JSON.parse(fs.readFileSync(new URL('../../frontend/src/data/world.json', import.meta.url)))
  assert.deepEqual(site.map((c) => c.cc).sort(), [...COUNTRIES].sort())
  assert.equal(COUNTRIES.has('LK'), false)
})

test('people from other countries join as travellers; drivers, guides and hosts need a Sri Lankan number', async () => {
  anna = await register({ name: 'Anna Schmidt', email: 'anna@example.de', phone: '+4915112345678' })
  assert.equal((await db('users').where({ id: anna.user.id }).first()).phone, '+4915112345678')
  for (const partnerRole of ['DRIVER', 'FLEET', 'SUPPLIER', 'GUIDE', 'ACTIVITY']) {
    await assert.rejects(register({ name: 'Paul Weber', email: 'paul@example.de', phone: '+4915112345679', partnerRole }), (e) => e.message.includes(PARTNER_ONLY_HERE))
    await db('otp_codes').del().catch(() => null)
  }
  const guide = await call('post', '/me/guide', anna.token).send({})
  assert.deepEqual([guide.status, guide.body.error.message], [409, PARTNER_ONLY_HERE])
  ravi = await register({ name: 'Ravi Perera', email: 'ravi@example.lk', phone: '0771234567', partnerRole: 'DRIVER' })
  assert.ok(ravi.user.roles.includes('DRIVER'))
})

test('one vote for each person: it can move and it can go', async () => {
  const vote = (who, country, as) => call('put', '/world/vote', who?.token).send({ country, as })
  assert.deepEqual(ok(await call('get', '/world/votes')), { total: 0, countries: [], mine: null })
  assert.equal((await vote(null, 'DE')).status, 401)
  for (const bad of ['LK', 'ZZ', '']) assert.equal((await vote(anna, bad)).status, 400)
  assert.equal((await vote(anna, 'DE', 'ADMIN')).status, 400)
  assert.deepEqual(ok(await vote(anna, 'de', 'DRIVER')).mine, { country: 'DE', as: 'DRIVER' })
  ok(await vote(ravi, 'DE'))
  assert.deepEqual(ok(await call('get', '/world/votes')), { total: 2, countries: [{ country: 'DE', votes: 2, partners: 1 }], mine: null })
  const moved = ok(await vote(ravi, 'JP', 'GUIDE'))
  assert.deepEqual(moved.countries.map((c) => [c.country, c.votes]), [['DE', 1], ['JP', 1]])
  assert.equal(ok(await call('delete', '/world/vote', ravi.token)).mine, null)
  assert.equal((await db('country_votes')).length, 1)
})

test('the vote is in "Download my data" and goes with the account', async () => {
  const { exportFor, closeAccount } = await import('../src/services/privacy.js')
  assert.equal((await exportFor(anna.user.id)).countryVote.country, 'DE')
  await closeAccount(anna.user.id)
  assert.equal((await db('country_votes')).length, 0)
})
