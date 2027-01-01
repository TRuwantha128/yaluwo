import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { call, db, ok, resetDb } from './helpers.js'
import { env } from '../src/config/env.js'
import { totpAt } from '../src/lib/totp.js'

before(resetDb)
after(() => db.destroy())
const pass = 'Quiet-Lagoon-River-88'

test('the owner is created once, only from the emailed link', async () => {
  assert.equal((await call('get', '/owner-setup')).status, 404, 'closed without OWNER_EMAIL')
  env.ownerEmail = 'boss@yaluwo.test'
  const asked = ok(await call('post', '/owner-setup'))
  assert.deepEqual(asked, { sent: true }, 'the page is told nothing about the address or the link')
  const mail = await db('dev_outbox').where({ to: env.ownerEmail }).orderBy('id', 'desc').first()
  const token = mail.body.match(/admin\/setup\/([\w-]+)/)[1]
  assert.equal((await call('get', `/owner-setup/${token.slice(0, -4)}AAAA`)).status, 400)
  const { secret } = ok(await call('get', `/owner-setup/${token}`))
  // The same person already has an ordinary account with this email and number
  const person = { password_hash: 'x', full_name: 'Test Person' }
  const [old] = await db('users').insert({ ...person, email: env.ownerEmail, phone: '+94771234567' }).returning('id')
  await db('users').insert({ ...person, email: 'other@yaluwo.test', phone: '+94770000009' })
  assert.equal(ok(await call('get', `/owner-setup/${token}`)).hasAccount, true)
  const body = { name: 'Test Owner', phone: '0771234567', password: pass, confirm: pass, code: '000000' }
  assert.equal((await call('post', `/owner-setup/${token}`).send(body)).status, 400)
  assert.equal((await call('post', `/owner-setup/${token}`).send({ ...body, code: totpAt(secret) })).status, 409, 'not without the tick')
  assert.equal((await call('post', `/owner-setup/${token}`).send({ ...body, phone: '0770000009', moveEmail: true, code: totpAt(secret) })).status, 409, "another person's number")
  assert.equal((await db('users').where({ id: old }).first()).email, env.ownerEmail, 'a refused try changes nothing')
  const made = ok(await call('post', `/owner-setup/${token}`).send({ ...body, moveEmail: true, code: totpAt(secret) }), 201)
  const before = await db('users').where({ id: old }).first()
  assert.deepEqual([before.status, before.full_name, before.phone], ['LOCKED', 'Test Person', `moved-${old}`])
  assert.equal(made.backupCodes.length, 10)
  assert.equal((await db('admin_permissions').where({ permission: 'OWNER' })).length, 1)
  // From now on the page does not exist
  assert.equal((await call('post', '/owner-setup')).status, 404)
  assert.equal((await call('post', `/owner-setup/${token}`).send({ ...body, code: totpAt(secret) })).status, 404)
  env.ownerEmail = ''
})
