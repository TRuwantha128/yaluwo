import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { limiter, parse } from '../middleware/http.js'
import { optionalAuth, requireActive, requireAuth } from '../middleware/auth.js'
import { bad, conflict, forbidden, notFound } from '../lib/errors.js'
import { addDays, colomboDate, now } from '../lib/time.js'
import { adminIds, notify, pingAdmins } from '../services/notify.js'
import { notifyMembers } from '../services/trips.js'
import { clean, insider } from './together.js'

const r = Router()
const same = (a, b) => String(a) === String(b)

/* Tips for a place: only from people who were there on a finished trip ----- */
const placeIn = (req) => parse(z.object({ place: z.string().regex(/^[a-z0-9-]{2,60}$/) }), req.params).place
const visit = (place, userId) => db('trip_members as m').join('trips as t', 't.id', 'm.trip_id').join('trip_stops as s', 's.trip_id', 't.id')
  .where({ 'm.user_id': userId, 'm.status': 'APPROVED', 's.place_ref': place }).whereNotNull('m.checked_in_at').whereIn('t.status', ['COMPLETED', 'CLOSED']).orderBy('t.end_date', 'desc').first('t.end_date')
async function tipsView(place, user) {
  const rows = await db('place_tips as p').join('users as u', 'u.id', 'p.user_id').where({ 'p.place_ref': place, 'p.hidden': false, 'u.status': 'ACTIVE' }).orderBy('p.id', 'desc').limit(30).select('p.*', 'u.full_name')
  const mine = user && (await db('place_tips').where({ place_ref: place, user_id: user.id }).first())
  return { tips: rows.map((x) => ({ id: x.id, text: x.text, month: x.month, by: x.full_name.split(' ')[0], mine: same(x.user_id, user?.id) })), may: Boolean(user && !mine?.hidden && (await visit(place, user.id))), my: mine && !mine.hidden ? mine.text : null }
}
r.get('/places/:place/tips', optionalAuth, async (req, res) => res.json(await tipsView(placeIn(req), req.user)))
r.put('/places/:place/tips', requireAuth, requireActive, limiter(30, 60), async (req, res) => {
  const place = placeIn(req)
  const { text } = parse(z.object({ text: z.string().trim().min(10, 'Write a few more words').max(200) }), req.body)
  const was = await visit(place, req.user.id)
  if (!was) throw forbidden('Only people who were there on a Yaluwo trip can write a tip.')
  clean(text, 'text')
  const old = await db('place_tips').where({ place_ref: place, user_id: req.user.id }).first()
  if (old?.hidden) throw conflict('The Yaluwo team took your tip away, so you cannot write another one here.')
  await db('place_tips').insert({ place_ref: place, user_id: req.user.id, text, month: String(was.end_date).slice(0, 7) }).onConflict(['place_ref', 'user_id']).merge(['text', 'month'])
  res.json(await tipsView(place, req.user))
})
r.delete('/places/:place/tips', requireAuth, async (req, res) => {
  // A tip that the team took away stays, so it cannot be written again
  await db('place_tips').where({ place_ref: placeIn(req), user_id: req.user.id, hidden: false }).del()
  res.json(await tipsView(placeIn(req), req.user))
})
const HIDE_AT = 3 // this many reports hide a tip until the team has looked
r.post('/tips/:id/report', requireAuth, limiter(30, 60), async (req, res) => {
  const { id } = parse(z.object({ id: z.coerce.number().int().positive() }), req.params)
  const tip = await db('place_tips').where({ id, hidden: false }).first()
  if (!tip) throw notFound('This tip')
  if (same(tip.user_id, req.user.id)) throw conflict('This is your own tip. You can remove it.')
  await db('reports').insert({ reporter_id: req.user.id, target_type: 'TIP', target_id: id, reason: 'Wrong or rude tip' }).onConflict(['reporter_id', 'target_type', 'target_id']).ignore()
  const { n } = await db('reports').where({ target_type: 'TIP', target_id: id, status: 'OPEN' }).count({ n: '*' }).first()
  if (Number(n) >= HIDE_AT) await db('place_tips').where({ id }).update({ hidden: true })
  if (Number(n) === 1) await notify(await adminIds(db, 'SUPPORT'), { type: 'REPORT', title: 'New report: tip for a place', link: '/admin/reports' })
  pingAdmins('reports')
  res.json({ reported: true })
})

/* Save together: a goal and a date. Yaluwo holds no money -------------------- */
const SAVING = ['OPEN', 'FULL', 'BOOKING', 'PAYMENT_DUE', 'CONFIRMED']
async function goalView(trip, members, me) {
  const goal = await db('trip_goals').where({ trip_id: trip.id }).first()
  const saved = await db('trip_saved').where({ trip_id: trip.id })
  const of = (id) => saved.find((s) => same(s.user_id, id))?.amount ?? 0
  return {
    open: SAVING.includes(trip.status), lead: same(trip.organiser_id, me), goal: goal ? { amount: goal.amount, due: String(goal.due).slice(0, 10) } : null, mine: of(me),
    // The others see only who is ready, never how much somebody has
    people: goal ? members.map((m) => ({ name: m.full_name.split(' ')[0], ready: of(m.user_id) >= goal.amount, me: same(m.user_id, me) })) : [],
  }
}
const mustSave = (trip) => { if (!SAVING.includes(trip.status)) throw conflict('This trip has started or is over.') }
r.get('/trips/:code/goal', requireAuth, async (req, res) => { const { trip, members } = await insider(req.params.code, req.user); res.json(await goalView(trip, members, req.user.id)) })
r.put('/trips/:code/goal', requireAuth, requireActive, limiter(40, 60), async (req, res) => {
  const b = parse(z.object({ amount: z.coerce.number().int().min(500, 'Write at least Rs 500').max(5_000_000), due: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date') }), req.body)
  const { trip, members } = await insider(req.params.code, req.user)
  if (!same(trip.organiser_id, req.user.id)) throw forbidden('Only the organiser can do this.')
  mustSave(trip)
  if (b.due <= colomboDate() || b.due > String(trip.start_date).slice(0, 10)) throw bad('Choose a day after today and not after the start of the trip.', { fields: { due: 'Check the date' } })
  const old = await db('trip_goals').where({ trip_id: trip.id }).first()
  await db('trip_goals').insert({ trip_id: trip.id, amount: b.amount, due: b.due, reminded_at: null }).onConflict('trip_id').merge()
  if (!old || old.amount !== b.amount || String(old.due).slice(0, 10) !== b.due) await notifyMembers(trip.id, { type: 'GOAL', title: 'Your group saves together for the trip', body: trip.title, link: `/trips/${trip.code}#goal` }, { except: req.user.id })
  res.json(await goalView(trip, members, req.user.id))
})
r.delete('/trips/:code/goal', requireAuth, async (req, res) => {
  const { trip, members } = await insider(req.params.code, req.user)
  if (!same(trip.organiser_id, req.user.id)) throw forbidden('Only the organiser can do this.')
  await db('trip_goals').where({ trip_id: trip.id }).del()
  await db('trip_saved').where({ trip_id: trip.id }).del()
  res.json(await goalView(trip, members, req.user.id))
})
r.put('/trips/:code/goal/mine', requireAuth, requireActive, limiter(120, 60), async (req, res) => {
  const { amount } = parse(z.object({ amount: z.coerce.number().int().min(0).max(5_000_000) }), req.body)
  const { trip, members } = await insider(req.params.code, req.user)
  mustSave(trip)
  if (!(await db('trip_goals').where({ trip_id: trip.id }).first())) throw conflict('The organiser has not set an amount yet.')
  await db('trip_saved').insert({ trip_id: trip.id, user_id: req.user.id, amount }).onConflict(['trip_id', 'user_id']).merge()
  res.json(await goalView(trip, members, req.user.id))
})
// Called every minute: one reminder, a week before the date, only to people who are not ready
export async function goalJob() {
  const today = colomboDate()
  const rows = await db('trip_goals as g').join('trips as t', 't.id', 'g.trip_id').whereNull('g.reminded_at').whereIn('t.status', SAVING).where('g.due', '<=', addDays(today, 7)).where('g.due', '>=', today).select('g.*', 't.code', 't.title')
  let n = 0
  for (const g of rows) {
    if (!(await db('trip_goals').where({ trip_id: g.trip_id }).whereNull('reminded_at').update({ reminded_at: now() }))) continue
    const ready = (await db('trip_saved').where({ trip_id: g.trip_id }).where('amount', '>=', g.amount)).map((s) => String(s.user_id))
    const late = (await db('trip_members').where({ trip_id: g.trip_id, status: 'APPROVED' }).pluck('user_id')).filter((id) => !ready.includes(String(id)))
    if (late.length) { await notify(late, { type: 'GOAL', title: 'One week left to save for your trip', body: g.title, link: `/trips/${g.code}#goal` }); n += late.length }
  }
  return n
}
export default r
