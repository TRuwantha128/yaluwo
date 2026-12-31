import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { limiter, parse } from '../middleware/http.js'
import { requireAuth, requirePermission } from '../middleware/auth.js'
import { conflict, notFound } from '../lib/errors.js'
import { addHours, addMinutes, now } from '../lib/time.js'
import { setting } from '../services/settings.js'
import { addParticipant, createThread, postMessage, systemMessage } from '../services/chat.js'
import { adminIds, notify, pingAdmins } from '../services/notify.js'
import { audit, auditFrom } from '../services/audit.js'
import { newCode } from '../services/trips.js'

const r = Router()

// ---------- Help centre (section 22) ----------
r.get('/help', async (req, res) => {
  const rows = await db('content_pages').where('slug', 'like', 'help-%').where({ language: 'en' }).whereNotNull('published_at').orderBy('version', 'desc')
  const latest = {}
  for (const p of rows) latest[p.slug] ??= { slug: p.slug.slice(5), title: p.title, body: p.body }
  res.json({ articles: Object.values(latest).sort((a, b) => a.title.localeCompare(b.title)) })
})

// ---------- Tickets: each one is a chat with the support team ----------
const CATEGORIES = ['PAYMENT', 'BOOKING', 'ACCOUNT', 'SAFETY', 'PARTNER', 'OTHER']
const shape = (t) => ({ id: t.id, code: t.code, subject: t.subject, category: t.category, priority: t.priority, status: t.status, threadId: t.thread_id, dueAt: t.first_reply_at ? null : t.due_at, createdAt: t.created_at, rating: t.rating, tripCode: t.trip_code ?? null })

r.get('/support/tickets', requireAuth, async (req, res) => {
  const rows = await db('support_tickets as s').leftJoin('trips as t', 't.id', 's.trip_id').where('s.user_id', req.user.id).select('s.*', 't.code as trip_code').orderBy('s.id', 'desc')
  res.json({ categories: CATEGORIES, tickets: rows.map(shape) })
})

r.post('/support/tickets', requireAuth, limiter(10, 60), async (req, res) => {
  const body = parse(z.object({ category: z.enum(CATEGORIES), subject: z.string().trim().min(5, 'Give it a short title').max(160), message: z.string().trim().min(10, 'Tell us a little more').max(2000), tripCode: z.string().max(20).nullable().optional() }), req.body)
  // A trip is attached only if the person is in it
  const trip = body.tripCode ? await db('trips as t').leftJoin('trip_members as m', (j) => j.on('m.trip_id', 't.id').andOn('m.user_id', db.raw('?', [req.user.id]))).leftJoin('bookings as b', (j) => j.on('b.trip_id', 't.id').andOn('b.partner_id', db.raw('?', [req.user.id]))).where('t.code', body.tripCode.toUpperCase()).where((w) => w.whereNotNull('m.id').orWhereNotNull('b.id')).first('t.id', 't.status') : null
  const priority = body.category === 'SAFETY' || trip?.status === 'ONGOING' ? 'URGENT' : body.category === 'PAYMENT' ? 'HIGH' : 'NORMAL'
  const due = priority === 'URGENT' ? addMinutes(now(), await setting('support.urgent_minutes')) : addHours(now(), await setting(priority === 'HIGH' ? 'support.high_hours' : 'support.normal_hours'))
  const out = await db.transaction(async (trx) => {
    const threadId = await createThread({ type: 'SUPPORT', userIds: [req.user.id] }, trx)
    const code = await newCode('support_tickets', 'SP', trx)
    const [id] = await trx('support_tickets').insert({ code, user_id: req.user.id, thread_id: threadId, trip_id: trip?.id ?? null, category: body.category, subject: body.subject, priority, due_at: due })
    await trx('chat_threads').where({ id: threadId }).update({ ref_id: id })
    await postMessage({ threadId, senderId: req.user.id, content: body.message }, trx)
    return { id, code, threadId, priority, dueAt: due }
  })
  await notify(await adminIds(db, 'SUPPORT'), { type: 'TICKET', title: `${priority === 'URGENT' ? 'Urgent: ' : ''}${body.subject}`, link: `/admin/support/${out.id}`, email: priority === 'URGENT', sms: priority === 'URGENT' })
  pingAdmins('support')
  res.status(201).json(out)
})

r.post('/support/tickets/:id/rate', requireAuth, async (req, res) => {
  const { rating } = parse(z.object({ rating: z.number().int().min(1).max(5) }), req.body)
  const t = await db('support_tickets').where({ id: req.params.id, user_id: req.user.id }).first()
  if (!t || t.status !== 'RESOLVED') throw conflict('You can rate the help once the ticket is resolved.')
  await db('support_tickets').where({ id: t.id }).update({ rating })
  res.json({ ok: true })
})

// ---------- Support staff ----------
const staff = [requireAuth, requirePermission('SUPPORT')]

r.get('/admin/support', ...staff, async (req, res) => {
  const q = db('support_tickets as s').join('users as u', 'u.id', 's.user_id').leftJoin('trips as t', 't.id', 's.trip_id').select('s.*', 'u.full_name', 't.code as trip_code').limit(200)
  if (['OPEN', 'WAITING', 'RESOLVED'].includes(req.query.status)) q.where('s.status', req.query.status)
  const rows = await q.orderBy([{ column: 's.due_at' }])
  res.json({ tickets: rows.map((t) => ({ ...shape(t), person: t.full_name })) })
})

r.get('/admin/support/:id', ...staff, async (req, res) => {
  const t = await db('support_tickets as s').join('users as u', 'u.id', 's.user_id').leftJoin('trips as t', 't.id', 's.trip_id').where('s.id', req.params.id).select('s.*', 'u.full_name', 'u.email', 't.code as trip_code').first()
  if (!t) throw notFound('This ticket')
  await addParticipant(t.thread_id, req.user.id)
  await audit({ ...auditFrom(req), action: 'TICKET_OPENED', targetType: 'TICKET', targetId: t.code })
  res.json({ ticket: { ...shape(t), person: t.full_name, userId: t.user_id } })
})

r.post('/admin/support/:id/status', ...staff, async (req, res) => {
  const { status } = parse(z.object({ status: z.enum(['OPEN', 'RESOLVED']) }), req.body)
  const t = await db('support_tickets').where({ id: req.params.id }).first()
  if (!t) throw notFound('This ticket')
  await db('support_tickets').where({ id: t.id }).update({ status, resolved_at: status === 'RESOLVED' ? now() : null })
  await systemMessage(t.thread_id, status === 'RESOLVED' ? 'This ticket is resolved. Write here to open it again.' : 'This ticket is open again.')
  if (status === 'RESOLVED') await notify(t.user_id, { type: 'TICKET_RESOLVED', title: `Resolved: ${t.subject}`, body: 'How was the help? You can rate it.', link: '/help', email: true })
  await audit({ ...auditFrom(req), action: `TICKET_${status}`, targetType: 'TICKET', targetId: t.code })
  pingAdmins('support')
  res.json({ ok: true })
})

export default r

// Called after a message in a support chat: who has to answer next
export async function supportMessageSent(threadId, sender) {
  const t = await db('support_tickets').where({ thread_id: threadId }).first()
  if (!t) return
  if (String(t.user_id) === String(sender.id)) {
    if (t.status === 'OPEN') return
    const hours = await setting(t.priority === 'HIGH' ? 'support.high_hours' : 'support.normal_hours')
    await db('support_tickets').where({ id: t.id }).update({ status: 'OPEN', due_at: addHours(now(), hours), resolved_at: null })
  } else {
    await db('support_tickets').where({ id: t.id }).update({ status: 'WAITING', first_reply_at: t.first_reply_at ?? now() })
    await notify(t.user_id, { type: 'TICKET_REPLY', title: `Yaluwo replied: ${t.subject}`, link: `/messages/${threadId}`, email: true })
  }
  pingAdmins('support')
}
