// Login with the lock of the phone, with a small make-believe phone that signs like a real one
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { call, db, ok as okHelper, register, resetDb } from './helpers.js'
import { env } from '../src/config/env.js'

const ok = (res) => okHelper(res, res.status === 201 ? 201 : 200)
const b64 = (b) => Buffer.from(b).toString('base64url')
const sha = (b) => crypto.createHash('sha256').update(b).digest()
const head = (type, n) => (n < 24 ? Buffer.from([(type << 5) | n]) : n < 256 ? Buffer.from([(type << 5) | 24, n]) : Buffer.from([(type << 5) | 25, n >> 8, n & 255]))
const cbor = (v) => {
  if (typeof v === 'number') return v >= 0 ? head(0, v) : head(1, -1 - v)
  if (typeof v === 'string') return Buffer.concat([head(3, Buffer.byteLength(v)), Buffer.from(v)])
  if (Buffer.isBuffer(v)) return Buffer.concat([head(2, v.length), v])
  return Buffer.concat([head(5, v.size), ...[...v].flatMap(([k, x]) => [cbor(k), cbor(x)])])
}
class Phone {
  constructor({ origin = env.appUrl, verified = true } = {}) {
    Object.assign(this, { origin, verified, id: crypto.randomBytes(16), count: 0, ...crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }) })
  }
  data(more = Buffer.alloc(0)) {
    const n = Buffer.alloc(4)
    n.writeUInt32BE(++this.count)
    return Buffer.concat([sha(new URL(env.appUrl).hostname), Buffer.from([1 | (this.verified ? 4 : 0) | (more.length ? 64 : 0)]), n, more])
  }
  client(type, challenge) { return Buffer.from(JSON.stringify({ type, challenge, origin: this.origin, crossOrigin: false })) }
  create(o) {
    const { x, y } = this.publicKey.export({ format: 'jwk' })
    const key = cbor(new Map([[1, 2], [3, -7], [-1, 1], [-2, Buffer.from(x, 'base64url')], [-3, Buffer.from(y, 'base64url')]]))
    const authData = this.data(Buffer.concat([Buffer.alloc(16), Buffer.from([0, this.id.length]), this.id, key]))
    return { id: b64(this.id), rawId: b64(this.id), type: 'public-key', clientExtensionResults: {}, response: { clientDataJSON: b64(this.client('webauthn.create', o.challenge)), attestationObject: b64(cbor(new Map([['fmt', 'none'], ['attStmt', new Map()], ['authData', authData]]))), transports: ['internal'] } }
  }
  get(o) {
    const client = this.client('webauthn.get', o.challenge)
    const data = this.data()
    return { id: b64(this.id), rawId: b64(this.id), type: 'public-key', clientExtensionResults: {}, response: { clientDataJSON: b64(client), authenticatorData: b64(data), signature: b64(crypto.sign('sha256', Buffer.concat([data, sha(client)]), this.privateKey)) } }
  }
}
let asha
let step
const phone = new Phone()
const start = () => call('post', '/auth/passkey-login/start').send({}).then(ok)
const finish = (b) => call('post', '/auth/passkey-login/finish').send(b)
const add = async (p) => call('post', '/auth/passkeys/finish', asha.token).set('x-step-up', step).send(p.create(ok(await call('post', '/auth/passkeys/start', asha.token).set('x-step-up', step))))
before(async () => {
  await resetDb()
  asha = await register({ name: 'Asha Perera', email: 'asha@example.lk', phone: '0717000301' })
  step = ok(await call('post', '/auth/step-up', asha.token).send({ password: asha.password })).stepUpToken
})
after(() => db.destroy())

test('a device is added only after the password', async () => {
  assert.equal((await call('post', '/auth/passkeys/start', asha.token)).status, 403)
  assert.equal((await call('post', '/auth/passkeys/start')).status, 401)
  const r = ok(await add(phone))
  assert.equal(r.passkeys.length, 1)
  assert.equal((await add(phone)).status, 409, 'the same phone twice')
  assert.ok(await db('dev_outbox').where({ to: 'asha@example.lk' }).where('body', 'like', '%not-me%').first(), 'an email says so')
})
test('the phone logs in, and the same answer does not work twice', async () => {
  const a = phone.get(await start())
  const s = ok(await finish(a))
  assert.equal(s.user.email, 'asha@example.lk')
  assert.equal(ok(await call('get', '/auth/me', s.accessToken)).user.firstName, 'Asha')
  assert.equal((await finish(a)).status, 401)
})
test('wrong phones, websites and challenges are refused', async () => {
  const other = new Phone()
  other.id = phone.id
  other.count = 50
  assert.equal((await finish(other.get(await start()))).status, 401, 'another key with the same name')
  const fake = Object.assign(new Phone({ origin: 'https://yaluwo.example.com' }), { id: phone.id, privateKey: phone.privateKey, count: 50 })
  assert.equal((await finish(fake.get(await start()))).status, 401, 'another website')
  const open = Object.assign(new Phone({ verified: false }), { id: phone.id, privateKey: phone.privateKey, count: 50 })
  assert.equal((await finish(open.get(await start()))).status, 401, 'no fingerprint, face or code')
  assert.equal((await finish(phone.get({ challenge: b64(crypto.randomBytes(32)) }))).status, 401, 'a challenge that we did not make')
  const reg = ok(await call('post', '/auth/passkeys/start', asha.token).set('x-step-up', step))
  assert.equal((await finish(phone.get(reg))).status, 401, 'a challenge for something else')
  await db('passkey_challenges').update({ expires_at: new Date(Date.now() - 1000) })
})
test('locked accounts, and "This was not me" takes the devices away', async () => {
  await db('users').where({ id: asha.user.id }).update({ status: 'LOCKED' })
  assert.equal((await finish(phone.get(await start()))).status, 401)
  await db('users').where({ id: asha.user.id }).update({ status: 'ACTIVE' })
  ok(await finish(phone.get(await start())))
  const mail = await db('dev_outbox').where({ to: 'asha@example.lk' }).where('body', 'like', '%not-me%').orderBy('id', 'desc').first()
  ok(await call('post', `/auth/not-me/${mail.body.match(/not-me\/([\w-]+)/)[1]}`).send({}))
  await db('users').where({ id: asha.user.id }).update({ status: 'ACTIVE' })
  assert.equal((await finish(phone.get(await start()))).status, 401)
})
test('a device can be taken away, and admin accounts cannot use this', async () => {
  const two = new Phone()
  const { passkeys } = ok(await add(two))
  const nimali = await register({ name: 'Nimali Silva', email: 'nimali@example.lk', phone: '0717000302' })
  assert.equal((await call('delete', `/auth/passkeys/${passkeys[0].id}`, nimali.token)).status, 404)
  await db('user_roles').insert({ user_id: asha.user.id, role: 'STAFF' })
  assert.equal((await finish(two.get(await start()))).status, 401)
  assert.equal((await call('post', '/auth/passkeys/start', asha.token).set('x-step-up', step)).status, 403)
  await db('user_roles').where({ user_id: asha.user.id, role: 'STAFF' }).del()
  ok(await finish(two.get(await start())))
  assert.equal(ok(await call('delete', `/auth/passkeys/${passkeys[0].id}`, asha.token)).passkeys.length, 0)
  assert.equal((await finish(two.get(await start()))).status, 401)
})
