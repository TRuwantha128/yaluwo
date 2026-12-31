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
  const body = { name: 'Test Owner', phone: '0771234567', password: pass, confirm: pass, code: '000000' }
  assert.equal((await call('post', `/owner-setup/${token}`).send(body)).status, 400)
  const made = ok(await call('post', `/owner-setup/${token}`).send({ ...body, code: totpAt(secret) }), 201)
  assert.equal(made.backupCodes.length, 10)
  assert.equal((await db('admin_permissions').where({ permission: 'OWNER' })).length, 1)
  // From now on the page does not exist
  assert.equal((await call('post', '/owner-setup')).status, 404)
  assert.equal((await call('post', `/owner-setup/${token}`).send({ ...body, code: totpAt(secret) })).status, 404)
  env.ownerEmail = ''
})
