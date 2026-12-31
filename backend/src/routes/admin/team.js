import { Router } from 'express'
import { z } from 'zod'
import QRCode from 'qrcode'
import { stringify } from 'csv-stringify/sync'
import { db } from '../../db/knex.js'
import { env } from '../../config/env.js'
import { parse } from '../../middleware/http.js'
import { requirePermission, requireStepUp } from '../../middleware/auth.js'
import { bad, conflict, notFound } from '../../lib/errors.js'
import { decrypt, encrypt, randomToken, sha256 } from '../../lib/crypto.js'
import { generateSecret, otpauthUrl, verifyTotp } from '../../lib/totp.js'
import { hashPassword, validatePassword } from '../../lib/passwords.js'
import { addDays, addHours, colomboDate, now } from '../../lib/time.js'
import { setting } from '../../services/settings.js'
import { sendEmail } from '../../services/messages.js'
import { audit, auditFrom } from '../../services/audit.js'
import { revokeAll } from '../../services/sessions.js'
import { createBackupCodes } from '../auth.js'

const r = Router()

// ---------- Staff (workflow section 4): invited by the owner, limited to their roles ----------
const PERMISSIONS = ['VERIFICATION', 'FINANCE', 'SUPPORT', 'MARKETING']
const json = (v, d) => (v == null ? d : typeof v === 'string' ? JSON.parse(v) : v)

r.get('/staff', requirePermission('OWNER'), async (_req, res) => {
  const people = await db('user_roles as r').join('users as u', 'u.id', 'r.user_id').where('r.role', 'STAFF').select('u.id', 'u.full_name', 'u.email', 'u.status', 'u.last_login_at', 'u.created_at').orderBy('u.id')
  const perms = await db('admin_permissions')
  const invites = await db('staff_invites').whereNull('accepted_at').whereNull('cancelled_at').orderBy('id', 'desc')
  res.json({
    permissions: PERMISSIONS,
    staff: people.map((p) => ({ id: p.id, name: p.full_name, email: p.email, status: p.status, lastLoginAt: p.last_login_at, permissions: perms.filter((x) => x.user_id === p.id).map((x) => x.permission) })),
    invites: invites.map((i) => ({ id: i.id, name: i.full_name, email: i.email, permissions: json(i.permissions, []), expiresAt: i.expires_at, expired: new Date(i.expires_at) < now() })),
  })
})

const permissionList = z.array(z.enum(PERMISSIONS)).min(1, 'Choose at least one role').max(4)

r.post('/staff/invites', requirePermission('OWNER'), requireStepUp, async (req, res) => {
  const body = parse(z.object({ name: z.string().trim().min(3).max(120), email: z.string().trim().toLowerCase().email('Enter a valid email address').max(190), permissions: permissionList }), req.body)
  if (await db('users').where({ email: body.email }).first()) throw conflict('This email already has a Yaluwo account. Staff need their own work email.', { fields: { email: 'Already used' } })
  await db('staff_invites').where({ email: body.email }).whereNull('accepted_at').update({ cancelled_at: now() })
  const token = randomToken(32)
  const hours = await setting('staff.invite_hours')
  const [id] = await db('staff_invites').insert({ email: body.email, full_name: body.name, permissions: JSON.stringify([...new Set(body.permissions)]), token_hash: sha256(token), totp_secret_enc: encrypt(generateSecret()), invited_by: req.user.id, expires_at: addHours(now(), hours) })
  const link = `${env.appUrl}/admin/join/${token}`
  const sent = await sendEmail(body.email, 'You are invited to the Yaluwo team', `Hello ${body.name.split(' ')[0]},\n\n${req.user.full_name} invited you to help run Yaluwo (${body.permissions.map((p) => p.toLowerCase()).join(', ')}).\n\nOpen this link to choose a password and set up two-step login. It works once and lasts ${hours} hours:\n${link}`)
  await audit({ ...auditFrom(req), action: 'STAFF_INVITED', targetType: 'STAFF_INVITE', targetId: id, details: { email: body.email, permissions: body.permissions } })
  // If email is not set up, the owner can pass the link on
  res.status(201).json({ id, sent, link: sent ? undefined : link })
})

r.delete('/staff/invites/:id', requirePermission('OWNER'), async (req, res) => {
  await db('staff_invites').where({ id: req.params.id }).whereNull('accepted_at').update({ cancelled_at: now() })
  await audit({ ...auditFrom(req), action: 'STAFF_INVITE_CANCELLED', targetType: 'STAFF_INVITE', targetId: req.params.id })
  res.json({ ok: true })
})

r.put('/staff/:id', requirePermission('OWNER'), requireStepUp, async (req, res) => {
  const body = parse(z.object({ permissions: permissionList.optional(), active: z.boolean().optional() }), req.body)
  const isStaff = await db('user_roles').where({ user_id: req.params.id, role: 'STAFF' }).first()
  if (!isStaff) throw notFound('This staff member')
  const id = isStaff.user_id
  await db.transaction(async (trx) => {
    if (body.permissions) {
      await trx('admin_permissions').where({ user_id: id }).del()
      await trx('admin_permissions').insert([...new Set(body.permissions)].map((permission) => ({ user_id: id, permission })))
    }
    if (body.active === false) {
      await trx('users').where({ id }).update({ status: 'LOCKED', status_reason: 'Suspended by the owner' })
      await revokeAll(id, null, trx)
    }
    if (body.active === true) await trx('users').where({ id }).update({ status: 'ACTIVE', status_reason: null, failed_logins: 0, locked_until: null })
    await audit({ ...auditFrom(req), action: 'STAFF_CHANGED', targetType: 'USER', targetId: id, details: body }, trx)
  })
  res.json({ ok: true })
})

// ---------- Reports and exports (section 19) ----------
r.get('/analytics', requirePermission('OWNER', 'FINANCE', 'MARKETING'), async (req, res) => {
  const { days } = parse(z.object({ days: z.coerce.number().int().min(7).max(365).default(30) }), req.query)
  const from = addDays(colomboDate(), -days)
  const count = async (q) => Number((await q.count({ n: '*' }).first()).n)
  const sum = async (q, col) => Number((await q.sum({ s: col }).first()).s ?? 0)
  const since = (table, col = 'created_at') => db(table).where(col, '>=', from)
  const daily = await db('users').where('created_at', '>=', from).select(db.raw("to_char(created_at at time zone 'Asia/Colombo', 'YYYY-MM-DD') as day")).count({ n: '*' }).groupBy('day').orderBy('day')
  const statuses = await since('trips').groupBy('status').select('status').count({ n: '*' })
  const roles = await db('user_roles as r').join('users as u', 'u.id', 'r.user_id').where('u.created_at', '>=', from).groupBy('r.role').select('r.role').count({ n: '*' })
  const places = await db('trip_stops as s').join('trips as t', 't.id', 's.trip_id').where('t.created_at', '>=', from).where('s.position', '>', 0).groupBy('s.name').select('s.name').count({ n: '*' }).orderBy('n', 'desc').limit(8)
  const checks = await since('verifications').whereNotNull('auto_result').groupBy('auto_result').select('auto_result').count({ n: '*' })
  const decided = await since('verifications').whereNotNull('reviewed_at').whereNotNull('reviewed_by').select(db.raw('avg(extract(epoch from (reviewed_at - created_at)) / 3600) as hours')).first()
  const cancelled = await since('trips', 'cancelled_at').where({ status: 'CANCELLED' }).groupBy('cancelled_by').select('cancelled_by').count({ n: '*' })
  res.json({
    from, days,
    growth: { signups: await count(since('users')), verified: await count(since('users', 'id_verified_at')), daily: daily.map((d) => ({ day: d.day, n: Number(d.n) })), roles: Object.fromEntries(roles.map((x) => [x.role, Number(x.n)])) },
    trips: { created: await count(since('trips')), confirmed: await count(since('trips', 'confirmed_at')), byStatus: Object.fromEntries(statuses.map((x) => [x.status, Number(x.n)])), cancelledBy: Object.fromEntries(cancelled.map((x) => [x.cancelled_by, Number(x.n)])) },
    funnel: {
      signups: await count(since('users')), verified: await count(since('users').whereNotNull('id_verified_at')),
      asked: Number((await since('trip_members').where({ role: 'MEMBER' }).countDistinct({ n: 'user_id' }).first()).n),
      paid: Number((await since('payments', 'paid_at').where({ purpose: 'SHARE' }).countDistinct({ n: 'user_id' }).first()).n),
    },
    money: {
      paid: await sum(since('payments', 'paid_at').where({ purpose: 'SHARE' }), 'amount'), refunds: await sum(since('refunds'), 'amount'),
      bookingFees: await sum(since('ledger_entries').where({ type: 'BOOKING_FEE' }), 'amount'), commission: await sum(since('ledger_entries').where({ type: 'COMMISSION' }), 'amount'),
      payouts: await sum(since('payouts', 'paid_at').where({ status: 'PAID' }), 'amount'),
    },
    idChecks: { byResult: Object.fromEntries(checks.map((x) => [x.auto_result, Number(x.n)])), staffHours: decided?.hours == null ? null : Math.round(Number(decided.hours) * 10) / 10 },
    quality: { disputes: await count(since('disputes')), reports: await count(since('reports')), tickets: await count(since('support_tickets')) },
    places: places.map((p) => ({ name: p.name, n: Number(p.n) })),
  })
})

// A cell that starts like a formula could run in Excel: keep it as text
const safeCell = (v) => (typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : v instanceof Date ? v.toISOString() : v)
const EXPORTS = {
  users: () => db('users').select('id', 'full_name', 'email', 'phone', 'status', 'nationality', 'id_verified_at', 'created_at').orderBy('id'),
  trips: () => db('trips').select('code', 'title', 'status', 'start_date', 'end_date', 'seats', 'total_km', 'price_estimate', 'confirmed_at', 'cancelled_by', 'cancel_reason').orderBy('id'),
  payments: () => db('payments as p').leftJoin('trips as t', 't.id', 'p.trip_id').select('p.order_id', 't.code as trip', 'p.purpose', 'p.channel', 'p.amount', 'p.share_part', 'p.fee_part', 'p.status', 'p.paid_at', 'p.settled_on', 'p.refunded_amount').orderBy('p.id'),
  refunds: () => db('refunds as r').leftJoin('payments as p', 'p.id', 'r.payment_id').select('r.id', 'p.order_id', 'r.amount', 'r.method', 'r.reason', 'r.status', 'r.created_at', 'r.processed_at').orderBy('r.id'),
  payouts: () => db('payouts as p').join('users as u', 'u.id', 'p.partner_id').leftJoin('bookings as b', 'b.id', 'p.booking_id').select('p.id', 'u.full_name as partner', 'b.code as booking', 'p.kind', 'p.gross', 'p.commission', 'p.amount', 'p.status', 'p.bank_ref', 'p.paid_at').orderBy('p.id'),
  invoices: () => db('invoices as i').join('users as u', 'u.id', 'i.party_id').select('i.number', 'i.type', 'u.full_name as party', 'i.amount', 'i.created_at').orderBy('i.id'),
}
r.get('/exports/:name.csv', requirePermission('OWNER', 'FINANCE'), async (req, res) => {
  const make = Object.hasOwn(EXPORTS, req.params.name) ? EXPORTS[req.params.name] : null
  if (!make) throw notFound('This report')
  const rows = (await make()).map((row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, safeCell(v)])))
  await audit({ ...auditFrom(req), action: 'EXPORT_DOWNLOADED', targetType: 'EXPORT', targetId: req.params.name, details: { rows: rows.length } })
  res.type('text/csv').set('Content-Disposition', `attachment; filename="yaluwo-${req.params.name}-${colomboDate()}.csv"`)
  res.send(`\uFEFF${stringify(rows, { header: true })}`)
})

export default r

// ---------- Accepting an invitation (no login yet) ----------
export const staffJoin = Router()

async function openInvite(token) {
  const i = await db('staff_invites').where({ token_hash: sha256(String(token)) }).first()
  if (!i || i.accepted_at || i.cancelled_at || new Date(i.expires_at) < now()) throw bad('This invitation has expired or was already used. Ask the owner for a new one.')
  return i
}

staffJoin.get('/:token', async (req, res) => {
  const i = await openInvite(req.params.token)
  const secret = decrypt(i.totp_secret_enc)
  res.json({ name: i.full_name, email: i.email, permissions: json(i.permissions, []), minPassword: await setting('accounts.admin_password_min'), secret, qr: await QRCode.toDataURL(otpauthUrl(secret, i.email), { margin: 1, width: 220 }) })
})

staffJoin.post('/:token', async (req, res) => {
  const body = parse(z.object({ phone: z.string().trim().transform((v) => v.replace(/[\s-]/g, '').replace(/^0(\d{9})$/, '+94$1')).refine((v) => /^\+\d{9,15}$/.test(v), 'Enter a mobile number like 077 123 4567'), password: z.string(), confirm: z.string(), code: z.string() }), req.body)
  const i = await openInvite(req.params.token)
  if (body.password !== body.confirm) throw bad('The passwords do not match.', { fields: { confirm: 'Does not match' } })
  validatePassword(body.password, { min: await setting('accounts.admin_password_min'), email: i.email, name: i.full_name })
  if (!verifyTotp(decrypt(i.totp_secret_enc), body.code)) throw bad('The code from the authenticator app is not right. Check the time on your phone.', { fields: { code: 'Not right' } })
  const hash = await hashPassword(body.password)
  const backupCodes = await db.transaction(async (trx) => {
    const used = await trx('staff_invites').where({ id: i.id }).whereNull('accepted_at').update({ accepted_at: now() })
    if (!used) throw conflict('This invitation was already used.')
    if (await trx('users').where({ email: i.email }).orWhere({ phone: body.phone }).first()) throw conflict('This email or mobile number already has an account.')
    const [id] = await trx('users').insert({ email: i.email, phone: body.phone, full_name: i.full_name, password_hash: hash, totp_secret_enc: i.totp_secret_enc, totp_enabled: true, email_verified_at: now(), password_changed_at: now() })
    await trx('user_roles').insert({ user_id: id, role: 'STAFF' })
    await trx('admin_permissions').insert(json(i.permissions, []).map((permission) => ({ user_id: id, permission })))
    await trx('profiles').insert({ user_id: id })
    await trx('password_history').insert({ user_id: id, password_hash: hash })
    await audit({ actorId: id, action: 'STAFF_JOINED', targetType: 'USER', targetId: id, ip: req.ip }, trx)
    return createBackupCodes(id, trx)
  })
  const owner = await db('users').where({ id: i.invited_by }).first()
  await sendEmail(owner.email, 'A staff member joined Yaluwo', `${i.full_name} (${i.email}) accepted your invitation.\n\nIf you did not expect this, suspend the account in Admin, Staff.`)
  res.status(201).json({ joined: true, backupCodes })
})
