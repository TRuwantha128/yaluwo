import { Router } from 'express'
import { z } from 'zod'
import QRCode from 'qrcode'
import { db } from '../../db/knex.js'
import { env } from '../../config/env.js'
import { parse } from '../../middleware/http.js'
import { bad, conflict, notFound } from '../../lib/errors.js'
import { decrypt, encrypt } from '../../lib/crypto.js'
import { generateSecret, otpauthUrl, verifyTotp } from '../../lib/totp.js'
import { hashPassword, validatePassword } from '../../lib/passwords.js'
import { now } from '../../lib/time.js'
import { setting } from '../../services/settings.js'
import { sendEmail } from '../../services/messages.js'
import { audit } from '../../services/audit.js'
import { createBackupCodes } from '../auth.js'

// First-time setup of the ONE owner, for hosts without a command line (workflow section 4).
// It works only while there is no owner, and only for the address in OWNER_EMAIL, which is
// set by whoever controls the server. The page never shows the address or the link: the link
// is emailed, so a stranger who finds this page can do nothing with it.
const r = Router()
const HOUR = 3600 * 1000
const ownerExists = (trx = db) => trx('admin_permissions').where({ permission: 'OWNER' }).first()

r.use(async (_req, _res, next) => {
  if (!env.ownerEmail || (await ownerExists())) throw notFound('This page')
  next()
})

r.get('/', (_req, res) => res.json({ open: true }))

r.post('/', async (_req, res) => {
  const token = Buffer.from(encrypt(JSON.stringify({ email: env.ownerEmail, secret: generateSecret(), until: now().getTime() + HOUR }))).toString('base64url')
  const sent = await sendEmail(env.ownerEmail, 'Create the Yaluwo owner account', `This link creates the owner admin of Yaluwo. It lasts one hour and works once.\n\n${env.appUrl}/admin/setup/${token}\n\nIf you did not ask for this, ignore this email. Nothing happens without the link.`)
  if (!sent && env.isProd) throw bad('The email could not be sent. Check the email settings on the server.')
  res.json({ sent: true })
})

function open(token) {
  try {
    const d = JSON.parse(decrypt(Buffer.from(String(token), 'base64url').toString()))
    if (d.email === env.ownerEmail && d.until > now().getTime()) return d
  } catch {
    /* not one of our links */
  }
  throw bad('This link has expired. Go to /admin/setup and ask for a new one.')
}

r.get('/:token', async (req, res) => {
  const { email, secret } = open(req.params.token)
  res.json({ name: '', email, owner: true, permissions: ['OWNER'], minPassword: await setting('accounts.admin_password_min'), secret, qr: await QRCode.toDataURL(otpauthUrl(secret, email), { margin: 1, width: 220 }) })
})

r.post('/:token', async (req, res) => {
  const { email, secret } = open(req.params.token)
  const body = parse(z.object({ name: z.string().trim().min(3, 'Enter your full name').max(120), phone: z.string().trim().transform((v) => v.replace(/[\s-]/g, '').replace(/^0(\d{9})$/, '+94$1')).refine((v) => /^\+\d{9,15}$/.test(v), 'Enter a mobile number like 077 123 4567'), password: z.string(), confirm: z.string(), code: z.string() }), req.body)
  if (body.password !== body.confirm) throw bad('The passwords do not match.', { fields: { confirm: 'Does not match' } })
  validatePassword(body.password, { min: await setting('accounts.admin_password_min'), email, name: body.name })
  if (!verifyTotp(secret, body.code)) throw bad('The code from the authenticator app is not right. Check the time on your phone.', { fields: { code: 'Not right' } })
  const hash = await hashPassword(body.password)
  const backupCodes = await db.transaction(async (trx) => {
    // Two people pressing the button at once still make one owner
    await trx.raw('select pg_advisory_xact_lock(708001)')
    if (await ownerExists(trx)) throw conflict('The owner account already exists.')
    if (await trx('users').where({ email }).orWhere({ phone: body.phone }).first()) throw conflict('This email or mobile number already has a Yaluwo account. The owner needs an email and number of their own.')
    const [id] = await trx('users').insert({ email, phone: body.phone, full_name: body.name, password_hash: hash, totp_secret_enc: encrypt(secret), totp_enabled: true, email_verified_at: now(), password_changed_at: now() })
    await trx('user_roles').insert({ user_id: id, role: 'ADMIN' })
    await trx('admin_permissions').insert({ user_id: id, permission: 'OWNER' })
    await trx('profiles').insert({ user_id: id })
    await trx('password_history').insert({ user_id: id, password_hash: hash })
    await audit({ actorId: id, action: 'OWNER_CREATED', ip: req.ip, details: { by: 'setup page' } }, trx)
    return createBackupCodes(id, trx)
  })
  res.status(201).json({ joined: true, backupCodes })
})

export default r
