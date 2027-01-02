import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { limiter, parse, upload } from '../middleware/http.js'
import { requireActive, requireAuth } from '../middleware/auth.js'
import { bad, conflict, forbidden, notFound } from '../lib/errors.js'
import { maskContacts } from '../lib/mask.js'
import { now } from '../lib/time.js'
import { smallPhoto } from '../services/small.js'
import { signedLink } from '../services/files.js'
import { balances, settle } from '../services/expenses.js'
import { fmt } from '../services/money.js'
import { rates } from '../services/fx.js'
import { notify } from '../services/notify.js'
import { activeMembers, notifyMembers, tripByCode } from '../services/trips.js'

// Shared expenses during the trip, and who brings what. No money moves here: it is the group's notebook.
const r = Router()
const json = (v) => (typeof v === 'string' ? JSON.parse(v) : v)
const SPENDING = ['BOOKING', 'PAYMENT_DUE', 'CONFIRMED', 'ONGOING', 'COMPLETED']
const idIn = (req) => parse(z.object({ id: z.coerce.number().int().positive() }), req.params).id

export async function insider(code, user) {
  const trip = await tripByCode(code)
  const members = await activeMembers(trip.id)
  if (!members.some((m) => String(m.user_id) === String(user.id))) throw forbidden('Only people on this trip can do that.')
  return { trip, members }
}
export const clean = (text, field) => {
  if (maskContacts(text).found) throw bad('Please leave out phone numbers, emails and links.', { fields: { [field]: 'No contact details' } })
  return text
}

async function book(trip, members, me) {
  const rows = (await db('trip_expenses').where({ trip_id: trip.id }).whereNull('removed_at').orderBy('id', 'desc')
    .select('id', 'kind', 'category', 'title', 'amount', 'paid_by', 'added_by', 'shared_with', 'created_at', 'currency', 'paid_amount', db.raw('bill is not null as has_bill'))).map((x) => ({ ...x, paidBy: String(x.paid_by), sharedWith: json(x.shared_with).map(String) }))
  // Someone may have left after an expense was written down: their name still belongs in the book
  const ids = [...new Set([...members.map((m) => String(m.user_id)), ...rows.flatMap((x) => [x.paidBy, ...x.sharedWith])])]
  const names = Object.fromEntries((await db('users').whereIn('id', ids).select('id', 'full_name')).map((u) => [String(u.id), u.full_name.split(' ')[0]]))
  const b = balances(rows)
  const spent = rows.filter((x) => x.kind === 'EXPENSE')
  return {
    open: SPENDING.includes(trip.status),
    me: String(me),
    people: ids.map((id) => ({ id, name: names[id], here: members.some((m) => String(m.user_id) === id), balance: (b[id] ?? 0) / 100 })),
    total: spent.reduce((s, x) => s + Number(x.amount), 0),
    settle: settle(b),
    expenses: rows.map((x) => ({ id: x.id, kind: x.kind, category: x.category, title: x.title, amount: Number(x.amount), ...(x.currency && { currency: x.currency, paid: Number(x.paid_amount) }), paidBy: x.paidBy, sharedWith: x.sharedWith, at: x.created_at, bill: x.has_bill ? signedLink(`bill/${x.id}`, 3600) : null, canRemove: [String(x.added_by), x.paidBy].includes(String(me)) })),
  }
}

r.get('/trips/:code/expenses', requireAuth, async (req, res) => {
  const { trip, members } = await insider(req.params.code, req.user)
  res.json(await book(trip, members, req.user.id))
})

r.post('/trips/:code/expenses', requireAuth, requireActive, limiter(120, 60), async (req, res) => {
  const body = parse(z.object({
    title: z.string().trim().min(2, 'What was it for?').max(80),
    amount: z.coerce.number().positive('Enter the amount').max(1e11),
    currency: z.string().regex(/^[A-Z]{3}$/).nullish(),
    rupees: z.coerce.number().min(1).max(5_000_000).nullish(),
    category: z.enum(['FOOD', 'TICKETS', 'FUEL', 'STAY', 'OTHER']).default('OTHER'),
    paidBy: z.coerce.string().max(20),
    sharedWith: z.array(z.coerce.string().max(20)).min(1, 'Choose who shares it').max(60),
  }), req.body)
  const { trip, members } = await insider(req.params.code, req.user)
  if (!SPENDING.includes(trip.status)) throw conflict('Expenses open when the group is locked and close with the trip.')
  const ids = members.map((m) => String(m.user_id))
  const shared = [...new Set(body.sharedWith)]
  if (!ids.includes(body.paidBy) || shared.some((x) => !ids.includes(x))) throw bad('Choose people from this trip.')
  clean(body.title, 'title')
  const money = await inRupees(body)
  await db('trip_expenses').insert({ trip_id: trip.id, paid_by: body.paidBy, added_by: req.user.id, title: body.title, category: body.category, ...money, shared_with: JSON.stringify(shared) })
  res.status(201).json(await book(trip, members, req.user.id))
})

// Rupees are what the group counts in. The rate of the day is used once and kept, so old expenses never change.
// Somebody who sees the real amount on the bank statement can write that instead.
async function inRupees(body) {
  if (!body.currency || body.currency === 'LKR') {
    if (body.amount < 1) throw bad('Enter the amount', { fields: { amount: 'Enter the amount' } })
    if (body.amount > 5_000_000) throw bad('Enter the amount', { fields: { amount: 'Check this number' } })
    return { amount: body.amount }
  }
  const rate = Number((await rates()).rates?.[body.currency]) || null
  const about = rate && body.amount / rate
  if (!body.rupees && !about) throw conflict('There is no exchange rate today. Write the rupees too.')
  // A missing or an extra zero is easy to type
  if (body.rupees && about && (body.rupees > about * 2 || body.rupees < about / 2)) throw bad('The rupees do not fit this amount. Check both numbers.', { fields: { rupees: 'Check this number' } })
  const amount = Math.round((body.rupees ?? about) * 100) / 100
  if (amount < 1 || amount > 5_000_000) throw bad('Enter the amount', { fields: { amount: 'Check this number' } })
  return { amount, currency: body.currency, paid_amount: body.amount }
}

// Only the person who got the money can say it arrived
r.post('/trips/:code/paybacks', requireAuth, requireActive, limiter(60, 60), async (req, res) => {
  const body = parse(z.object({ from: z.coerce.string().max(20), amount: z.coerce.number().min(0.01).max(5_000_000) }), req.body)
  const { trip, members } = await insider(req.params.code, req.user)
  if (!SPENDING.includes(trip.status)) throw conflict('This trip is over.')
  const now_ = await book(trip, members, req.user.id)
  const due = now_.settle.find((s) => s.from === body.from && s.to === String(req.user.id))
  if (!due || body.amount > due.amount + 0.005) throw conflict('That does not match what is still owed.')
  await db('trip_expenses').insert({ trip_id: trip.id, kind: 'PAYBACK', paid_by: body.from, added_by: req.user.id, title: 'Paid back', amount: body.amount, shared_with: JSON.stringify([String(req.user.id)]) })
  await notify(body.from, { type: 'PAYBACK', title: `${req.user.full_name.split(' ')[0]} got your ${fmt(body.amount)}`, body: trip.title, link: `/trips/${trip.code}#expenses` })
  res.status(201).json(await book(trip, members, req.user.id))
})

async function mine(req, why) {
  const x = await db('trip_expenses as e').join('trips as t', 't.id', 'e.trip_id').where('e.id', idIn(req)).whereNull('e.removed_at').select('e.id', 'e.kind', 'e.added_by', 'e.paid_by', 't.code').first()
  if (!x) throw notFound('This expense')
  const { trip, members } = await insider(x.code, req.user)
  if (![String(x.added_by), String(x.paid_by)].includes(String(req.user.id))) throw forbidden(why)
  return { x, trip, members }
}

// A photo of the bill, so that everyone can check the amount
r.post('/expenses/:id/bill', requireAuth, requireActive, limiter(60, 60), upload.single('photo'), async (req, res) => {
  const { x, trip, members } = await mine(req, 'Only the person who added or paid it can add the bill.')
  if (x.kind !== 'EXPENSE' || !SPENDING.includes(trip.status)) throw conflict('This trip is over.')
  const bill = await smallPhoto(req.file, 1400)
  if (!bill) throw bad('Choose a photo.')
  await db('trip_expenses').where({ id: x.id }).update({ bill })
  res.status(201).json(await book(trip, members, req.user.id))
})

r.delete('/expenses/:id', requireAuth, async (req, res) => {
  const { x, trip, members } = await mine(req, 'Only the person who added or paid it can remove it.')
  await db('trip_expenses').where({ id: x.id }).update({ removed_at: now(), bill: null })
  res.json(await book(trip, members, req.user.id))
})

// ---------- Who brings what ----------
async function items(trip, me) {
  const rows = await db('trip_items as i').leftJoin('users as u', 'u.id', 'i.brought_by').where('i.trip_id', trip.id).orderBy('i.id').select('i.*', 'u.full_name')
  return { items: rows.map((i) => ({ id: i.id, name: i.name, by: i.full_name?.split(' ')[0] ?? null, mine: String(i.brought_by) === String(me), canRemove: String(i.added_by) === String(me) || String(trip.organiser_id) === String(me) })) }
}
r.get('/trips/:code/items', requireAuth, async (req, res) => {
  const { trip } = await insider(req.params.code, req.user)
  res.json(await items(trip, req.user.id))
})
r.post('/trips/:code/items', requireAuth, requireActive, limiter(120, 60), async (req, res) => {
  const { names } = parse(z.object({ names: z.array(z.string().trim().min(2).max(60)).min(1).max(10) }), req.body)
  const { trip } = await insider(req.params.code, req.user)
  if (['COMPLETED', 'CLOSED', 'CANCELLED'].includes(trip.status)) throw conflict('This trip is over.')
  clean(names.join(' '), 'names')
  const have = (await db('trip_items').where({ trip_id: trip.id }).select('name')).map((x) => x.name.toLowerCase())
  const fresh = [...new Set(names)].filter((n) => !have.includes(n.toLowerCase()))
  if (have.length + fresh.length > 60) throw bad('The list can hold 60 things.')
  if (fresh.length) {
    await db('trip_items').insert(fresh.map((name) => ({ trip_id: trip.id, name, added_by: req.user.id })))
    if (!have.length) await notifyMembers(trip.id, { type: 'ITEMS', title: 'Who brings what?', body: trip.title, link: `/trips/${trip.code}#packing` }, { except: req.user.id })
  }
  res.status(201).json(await items(trip, req.user.id))
})
async function itemOf(req) {
  const i = await db('trip_items as i').join('trips as t', 't.id', 'i.trip_id').where('i.id', idIn(req)).select('i.*', 't.code').first()
  if (!i) throw notFound('This item')
  return { i, ...(await insider(i.code, req.user)) }
}
r.post('/items/:id/bring', requireAuth, requireActive, async (req, res) => {
  const { bring } = parse(z.object({ bring: z.boolean() }), req.body)
  const { i, trip } = await itemOf(req)
  // Taken by someone else since the page was opened: the first person keeps it
  const done = bring
    ? await db('trip_items').where({ id: i.id }).whereNull('brought_by').update({ brought_by: req.user.id })
    : await db('trip_items').where({ id: i.id, brought_by: req.user.id }).update({ brought_by: null })
  if (!done && bring && String(i.brought_by) !== String(req.user.id)) throw conflict('Someone else is already bringing this.')
  res.json(await items(trip, req.user.id))
})
r.delete('/items/:id', requireAuth, async (req, res) => {
  const { i, trip } = await itemOf(req)
  if (![String(i.added_by), String(trip.organiser_id)].includes(String(req.user.id))) throw forbidden('Only the organiser or the person who added it can remove it.')
  await db('trip_items').where({ id: i.id }).del()
  res.json(await items(trip, req.user.id))
})

export default r
