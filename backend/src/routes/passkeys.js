import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { env } from '../config/env.js'
import { limiter, parse } from '../middleware/http.js'
import { loadUser, requireAuth, requireStepUp } from '../middleware/auth.js'
import { bad, conflict, forbidden, notFound, unauthorized } from '../lib/errors.js'
import { sha256 } from '../lib/crypto.js'
import { addMinutes, now } from '../lib/time.js'
import { issueSession } from '../services/sessions.js'
import { publicSelf, sendNotMeLink } from './auth.js'

// Login with the lock of the phone. It is one more way in: the password login stays as it is.
// Admin and staff accounts always use their password and their authenticator app.
const r = Router()
const lib = () => import('@simplewebauthn/server')
const SITE = new URL(env.appUrl)
const rpID = SITE.hostname
const origins = env.corsOrigins.filter((o) => { try { return new URL(o).hostname === rpID } catch { return false } })
const json = (v) => (typeof v === 'string' ? JSON.parse(v) : v)
const MOST = 8

async function newChallenge(challenge, userId = null) {
  await db('passkey_challenges').where('expires_at', '<', now()).del()
  await db('passkey_challenges').insert({ challenge_hash: sha256(challenge), user_id: userId, expires_at: addMinutes(now(), 5) })
}
// Each challenge works once and only for what it was made for
const useChallenge = (userId = null) => async (challenge) => {
  const q = db('passkey_challenges').where({ challenge_hash: sha256(challenge) }).where('expires_at', '>', now())
  return Boolean(await (userId === null ? q.whereNull('user_id') : q.where({ user_id: userId })).del())
}
const noAdmin = (req, _res, next) => {
  if (req.user.isAdmin) throw forbidden('Admin accounts log in with the password and the authenticator app.')
  next()
}
// "Chrome on Android": enough to know which one it is
export function deviceName(agent = '') {
  const on = [[/iPhone/, 'iPhone'], [/iPad/, 'iPad'], [/Android/, 'Android'], [/Windows/, 'Windows'], [/Macintosh|Mac OS/, 'Mac'], [/Linux/, 'Linux']].find(([re]) => re.test(agent))?.[1]
  const app = [[/Edg/, 'Edge'], [/SamsungBrowser/, 'Samsung Internet'], [/OPR/, 'Opera'], [/Firefox|FxiOS/, 'Firefox'], [/Chrome|CriOS/, 'Chrome'], [/Safari/, 'Safari']].find(([re]) => re.test(agent))?.[1]
  return [app, on].filter(Boolean).join(', ') || 'Device'
}
const mine = async (userId) => (await db('passkeys').where({ user_id: userId }).orderBy('id')).map((k) => ({ id: k.id, device: k.device, at: k.created_at, used: k.last_used_at }))

r.get('/passkeys', requireAuth, async (req, res) => res.json({ passkeys: await mine(req.user.id) }))

r.post('/passkeys/start', requireAuth, noAdmin, requireStepUp, limiter(20), async (req, res) => {
  const have = await db('passkeys').where({ user_id: req.user.id })
  if (have.length >= MOST) throw conflict('You have enough devices here. Take away an old one first.')
  const { generateRegistrationOptions } = await lib()
  const options = await generateRegistrationOptions({
    rpName: 'Yaluwo', rpID, userID: new TextEncoder().encode(`yaluwo-${req.user.id}`), userName: req.user.email, userDisplayName: req.user.full_name, attestationType: 'none',
    excludeCredentials: have.map((k) => ({ id: k.credential_id, transports: json(k.transports) ?? undefined })),
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
  })
  await newChallenge(options.challenge, req.user.id)
  res.json(options)
})

const answer = z.looseObject({ id: z.string().min(1).max(700), rawId: z.string().max(700), type: z.literal('public-key'), response: z.looseObject({ clientDataJSON: z.string().max(5000) }) })

r.post('/passkeys/finish', requireAuth, noAdmin, requireStepUp, limiter(20), async (req, res) => {
  const response = parse(answer, req.body)
  const { verifyRegistrationResponse } = await lib()
  const out = await verifyRegistrationResponse({ response, expectedChallenge: useChallenge(req.user.id), expectedOrigin: origins, expectedRPID: rpID, requireUserVerification: true }).catch((e) => { console.warn('Passkey not added:', e.message); return null })
  if (!out?.verified) throw bad('This did not work. Start again.')
  const { credential } = out.registrationInfo
  if (await db('passkeys').where({ credential_id: credential.id }).first()) throw conflict('This device is in the list already.')
  await db('passkeys').insert({ user_id: req.user.id, credential_id: credential.id, public_key: Buffer.from(credential.publicKey).toString('base64url'), counter: credential.counter, transports: JSON.stringify(credential.transports ?? []), device: deviceName(req.headers['user-agent']) })
  await sendNotMeLink(req.user, 'Fingerprint or face login was added')
  res.status(201).json({ passkeys: await mine(req.user.id) })
})

r.delete('/passkeys/:id', requireAuth, async (req, res) => {
  const { id } = parse(z.object({ id: z.coerce.number().int().positive() }), req.params)
  if (!(await db('passkeys').where({ id, user_id: req.user.id }).del())) throw notFound('This device')
  res.json({ passkeys: await mine(req.user.id) })
})

// The phone offers the accounts it knows, so nobody types an email and nobody can test which emails exist
r.post('/passkey-login/start', limiter(40), async (_req, res) => {
  const { generateAuthenticationOptions } = await lib()
  const options = await generateAuthenticationOptions({ rpID, userVerification: 'required' })
  await newChallenge(options.challenge)
  res.json(options)
})

r.post('/passkey-login/finish', limiter(20), async (req, res) => {
  const response = parse(answer, req.body)
  const fail = () => unauthorized('This login did not work. Use your email and password.')
  const key = await db('passkeys').where({ credential_id: response.id }).first()
  if (!key) throw fail()
  const { verifyAuthenticationResponse } = await lib()
  const out = await verifyAuthenticationResponse({
    response, expectedChallenge: useChallenge(), expectedOrigin: origins, expectedRPID: rpID, requireUserVerification: true,
    credential: { id: key.credential_id, publicKey: new Uint8Array(Buffer.from(key.public_key, 'base64url')), counter: Number(key.counter), transports: json(key.transports) ?? undefined },
  }).catch((e) => { console.warn('Passkey login refused:', e.message); return null })
  if (!out?.verified) throw fail()
  const user = await loadUser(key.user_id)
  if (!user || user.isAdmin) throw fail()
  if (user.status === 'LOCKED') throw unauthorized('This account is locked for safety. Reset your password to unlock it, or contact support.')
  if (user.status === 'BANNED') throw unauthorized('This account has been closed.')
  await db('passkeys').where({ id: key.id }).update({ counter: out.authenticationInfo.newCounter, last_used_at: now() })
  res.json({ ...(await issueSession(req, res, user)), user: publicSelf(user) })
})
export default r
