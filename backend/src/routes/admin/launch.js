import { Router } from 'express'
import { z } from 'zod'
import { db } from '../../db/knex.js'
import { env } from '../../config/env.js'
import { parse } from '../../middleware/http.js'
import { requirePermission } from '../../middleware/auth.js'
import { colomboDate } from '../../lib/time.js'
import { setting } from '../../services/settings.js'
import { audit, auditFrom } from '../../services/audit.js'

// "Ready for real money": what the server can see by itself, and what only a person can know. It never shows a key
// and it switches nothing: real payments start only when the owner changes PAYHERE_MODE on the server.
const r = Router()
// [step, needed before real money?]
export const STEPS = [['PAYHERE', true], ['LAWYER', true], ['ACCOUNTANT', true], ['TOURISM', true], ['SECURITY', true], ['BACKUP', true], ['SUPPORT', true], ['TICKETS', false]]

async function look() {
  const pages = await db('content_pages').where({ language: 'en' }).whereNotNull('published_at').whereNot('slug', 'like', 'help-%').orderBy('version').select('slug', 'body')
  const latest = Object.fromEntries(pages.map((p) => [p.slug, p.body]))
  const drafts = Object.values(latest).filter((b) => /^#[^\n]*\n+Draft\./.test(b)).length
  const bank = await setting('bank.transfer_account')
  const cars = Number((await db('vehicles as v').join('users as u', 'u.id', 'v.owner_id').where({ 'v.status': 'APPROVED', 'u.status': 'ACTIVE' }).where((w) => w.whereNull('v.insurance_expires').orWhere('v.insurance_expires', '>', colomboDate())).count({ n: '*' }).first()).n)
  const live = env.payhere.mode === 'live'
  return [
    { key: 'EMAIL', ok: env.canEmail }, { key: 'SMS', ok: env.canSms, soft: true }, { key: 'DEMO_CODES', ok: !env.demoCodes }, { key: 'LEGAL', ok: drafts === 0, n: drafts },
    { key: 'BANK', ok: Boolean(bank?.accountNumber) && !/set in admin/i.test(`${bank.bank} ${bank.accountNumber}`) }, { key: 'DRIVERS', ok: cars > 0, n: cars },
    { key: 'KEYS', ok: live && Boolean(env.payhere.merchantId && env.payhere.secret) }, { key: 'MODE', ok: live, mode: env.payhere.mode },
  ]
}
async function view() {
  const rows = await db('launch_steps as l').leftJoin('users as u', 'u.id', 'l.done_by').select('l.*', 'u.full_name')
  const auto = await look()
  const steps = STEPS.map(([key, must]) => { const x = rows.find((l) => l.step === key); return { key, must, done: Boolean(x), note: x?.note ?? null, by: x?.full_name?.split(' ')[0] ?? null, at: x?.done_at ?? null } })
  const need = [...auto.filter((a) => !a.soft), ...steps.filter((s) => s.must)]
  return { auto, steps, ready: need.filter((x) => x.ok ?? x.done).length, of: need.length, live: env.payhere.mode === 'live' }
}
r.get('/launch', requirePermission('OWNER'), async (_req, res) => res.json(await view()))
r.put('/launch/:step', requirePermission('OWNER'), async (req, res) => {
  const { step } = parse(z.object({ step: z.enum(STEPS.map(([k]) => k)) }), req.params)
  const b = parse(z.object({ done: z.boolean(), note: z.string().trim().max(200).default('') }), req.body)
  if (b.done) await db('launch_steps').insert({ step, note: b.note || null, done_by: req.user.id, done_at: new Date() }).onConflict('step').merge()
  else await db('launch_steps').where({ step }).del()
  await audit({ ...auditFrom(req), action: b.done ? 'LAUNCH_STEP_DONE' : 'LAUNCH_STEP_OPEN', targetType: 'LAUNCH', targetId: step, details: { note: b.note } })
  res.json(await view())
})
export default r
