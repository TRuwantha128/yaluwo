import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { limiter, parse, upload } from '../middleware/http.js'
import { requireActive, requireAuth, requireVerified } from '../middleware/auth.js'
import { conflict, forbidden, notFound } from '../lib/errors.js'
import { addDays, colomboDate, now } from '../lib/time.js'
import { checkSignature, signedLink } from '../services/files.js'
import { notify } from '../services/notify.js'
import { smallPhoto } from '../services/small.js'
import { mayFollow } from '../services/follows.js'
import { activeMembers, checkStartDate, tripByCode } from '../services/trips.js'
import { createDraft } from './trips.js'

const r = Router()
const DONE = ['COMPLETED', 'CLOSED']
const list = (v) => (v == null ? [] : typeof v === 'string' ? JSON.parse(v) : v)

// ---------- Files kept in the database (voice messages, photos of lost things) ----------
async function kept(res, key, req, find) {
  if (!checkSignature(key, req.query.exp, String(req.query.sig ?? ''))) throw forbidden('This link has expired.')
  const f = await find()
  if (!f?.bytes) throw notFound('This file')
  res.set({ 'Content-Type': f.mime, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" }).send(f.bytes)
}
r.get('/files/voice/:id', limiter(600), (req, res) => kept(res, `voice/${req.params.id}`, req, () => db('voice_notes').where({ message_id: req.params.id }).first('audio as bytes', 'mime')))
r.get('/files/lost/:kind/:id', limiter(600), (req, res) => kept(res, `lost/${req.params.kind}/${req.params.id}`, req, async () => {
  const row = await db(req.params.kind === 'item' ? 'lost_items' : 'lost_answers').where({ id: req.params.id }).first('image as bytes')
  return row && { ...row, mime: 'image/jpeg' }
}))

// ---------- Trip again ----------
r.post('/trips/:code/again', requireAuth, requireActive, limiter(20, 60), async (req, res) => {
  const { startDate } = parse(z.object({ startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a start date') }), req.body)
  const old = await tripByCode(req.params.code)
  const me = (await activeMembers(old.id)).find((m) => String(m.user_id) === String(req.user.id))
  if (!me) throw forbidden('Only people who were on this trip can do that.')
  if (!DONE.includes(old.status)) throw conflict('You can do this when the trip is over.')
  await checkStartDate(startDate)
  const stops = (await db('trip_stops').where({ trip_id: old.id }).orderBy('position')).map((s) => ({ name: s.name, lat: Number(s.lat), lng: Number(s.lng), nights: s.nights, placeId: s.google_place_id, placeRef: s.place_ref }))
  // A women-only trip stays one only if its new organiser is a woman
  const own = { WOMEN: 'FEMALE', MEN: 'MALE' }[old.gender_rule]
  const code = await db.transaction((trx) => createDraft(trx, req.user, {
    title: old.title, description: old.description ?? '', startDate, seats: old.seats, genderRule: own && own !== req.user.gender ? 'MIXED' : old.gender_rule, flexible: Boolean(old.flexible), childrenWelcome: Boolean(old.children_welcome),
    tags: list(old.tags), vehiclePref: old.vehicle_pref, access: list(old.access), private: Boolean(old.private), stops,
  }, { again_of: old.id, day_plan: old.day_plan == null ? null : JSON.stringify(list(old.day_plan)), start_time: old.deal_id ? null : old.start_time, meet_place: old.deal_id ? null : old.meet_place }))
  res.status(201).json({ code })
})

// ---------- Following ----------
const first = (n) => n.split(' ')[0]
async function follows(id) {
  const side = (mine, other) => db('follows as f').join('users as u', 'u.id', `f.${other}`).where(`f.${mine}`, id).where('u.status', 'ACTIVE').orderBy('f.created_at', 'desc').select('u.id', 'u.full_name')
  const driver = async (x) => Boolean(await db('user_roles').where({ user_id: x }).whereIn('role', ['DRIVER', 'FLEET']).first())
  const shape = async (rows) => Promise.all(rows.map(async (u) => ({ id: u.id, firstName: first(u.full_name), driver: await driver(u.id) })))
  return { following: await shape(await side('user_id', 'followed_id')), followers: await shape(await side('followed_id', 'user_id')) }
}
const personId = (req) => parse(z.object({ id: z.coerce.number().int().positive() }), { id: req.params.id }).id
r.get('/me/follows', requireAuth, async (req, res) => res.json(await follows(req.user.id)))
r.get('/people/:id/follow', requireAuth, async (req, res) => {
  const id = personId(req)
  const on = Boolean(await db('follows').where({ user_id: req.user.id, followed_id: id }).first())
  res.json({ on, may: on || (await mayFollow(req.user.id, id)) })
})
r.post('/people/:id/follow', requireAuth, requireActive, requireVerified, limiter(30, 60), async (req, res) => {
  const id = personId(req)
  if (!(await mayFollow(req.user.id, id))) throw forbidden('You can follow drivers, guides and people you have finished a trip with.')
  const fresh = await db('follows').insert({ user_id: req.user.id, followed_id: id }).onConflict(['user_id', 'followed_id']).ignore()
  if (fresh.length) await notify(id, { type: 'FOLLOW', title: `${first(req.user.full_name)} follows you now`, body: 'They hear about your new public trips. You can remove them under My trips.', link: '/me#follows' })
  res.status(201).json({ on: true, may: true })
})
r.delete('/people/:id/follow', requireAuth, async (req, res) => {
  await db('follows').where({ user_id: req.user.id, followed_id: personId(req) }).del()
  res.json({ on: false, ...(await follows(req.user.id)) })
})
r.delete('/me/followers/:id', requireAuth, async (req, res) => {
  await db('follows').where({ user_id: personId(req), followed_id: req.user.id }).del()
  res.json(await follows(req.user.id))
})

// ---------- Lost and found ----------
const DAYS = 30
async function wasThere(code, user) {
  const trip = await tripByCode(code)
  const people = await activeMembers(trip.id)
  const partners = await db('bookings as b').join('users as u', 'u.id', 'b.partner_id').where('b.trip_id', trip.id).whereIn('b.status', ['ACCEPTED', 'COMPLETED']).distinct('u.id', 'u.full_name')
  const all = [...people.map((m) => ({ id: m.user_id, name: first(m.full_name) })), ...partners.filter((p) => !people.some((m) => String(m.user_id) === String(p.id))).map((p) => ({ id: p.id, name: first(p.full_name), partner: true }))]
  if (!user.isAdmin && !all.some((p) => String(p.id) === String(user.id))) throw forbidden('Only people who were on this trip can do that.')
  return { trip, all }
}
const open = (trip) => trip.status === 'ONGOING' || (DONE.includes(trip.status) && addDays(trip.end_date, DAYS) >= colomboDate())
async function board({ trip, all }, user) {
  const name = (id) => all.find((p) => String(p.id) === String(id))?.name ?? 'Yaluwo'
  const COLS = ['id', 'user_id', 'created_at']
  const items = await db('lost_items').where({ trip_id: trip.id }).orderBy('id', 'desc').select(...COLS, 'what', 'place', 'status', db.raw('image is not null as photo'))
  const answers = items.length ? await db('lost_answers').whereIn('item_id', items.map((i) => i.id)).orderBy('id').select(...COLS, 'item_id', 'found', 'text', db.raw('image is not null as photo')) : []
  const mine = (x) => String(x.user_id) === String(user.id)
  return {
    open: open(trip), until: addDays(trip.end_date, DAYS),
    items: items.map((i) => ({
      id: i.id, what: i.what, place: i.place, status: i.status, at: i.created_at, who: name(i.user_id), mine: mine(i), photo: i.photo ? signedLink(`lost/item/${i.id}`, 3600) : null,
      answers: answers.filter((a) => a.item_id === i.id).map((a) => ({ id: a.id, who: name(a.user_id), mine: mine(a), found: a.found, text: a.text, at: a.created_at, photo: a.photo ? signedLink(`lost/answer/${a.id}`, 3600) : null })),
    })),
  }
}
r.get('/trips/:code/lost', requireAuth, async (req, res) => res.json(await board(await wasThere(req.params.code, req.user), req.user)))

r.post('/trips/:code/lost', requireAuth, requireActive, limiter(20, 60), upload.single('photo'), async (req, res) => {
  const b = parse(z.object({ what: z.string().trim().min(2, 'What did you lose?').max(120), place: z.string().trim().max(120).optional() }), req.body ?? {})
  const who = await wasThere(req.params.code, req.user)
  if (!open(who.trip)) throw conflict(`Lost and found is open during the trip and ${DAYS} days after it.`)
  if (Number((await db('lost_items').where({ trip_id: who.trip.id, user_id: req.user.id }).count({ n: '*' }).first()).n) >= 10) throw conflict('You can add 10 things for one trip.')
  const image = await smallPhoto(req.file)
  await db('lost_items').insert({ trip_id: who.trip.id, user_id: req.user.id, what: b.what, place: b.place || null, image })
  await notify(who.all.filter((p) => String(p.id) !== String(req.user.id)).map((p) => p.id), { type: 'LOST', title: `${first(req.user.full_name)} lost something: ${b.what}`, body: 'Please look in your bags and in the vehicle.', link: `/trips/${who.trip.code}#lost`, email: DONE.includes(who.trip.status) })
  res.status(201).json(await board(who, req.user))
})

async function item(req) {
  const { id } = parse(z.object({ id: z.coerce.number().int().positive() }), { id: req.params.id })
  const x = await db('lost_items as i').join('trips as t', 't.id', 'i.trip_id').where('i.id', id).first('i.id', 'i.user_id', 'i.what', 'i.status', 't.code')
  if (!x) throw notFound('This thing')
  return { x, who: await wasThere(x.code, req.user) }
}
r.post('/lost/:id/answers', requireAuth, requireActive, limiter(40, 60), upload.single('photo'), async (req, res) => {
  const b = parse(z.object({ found: z.enum(['true', 'false']).default('false'), text: z.string().trim().min(2, 'Write a message.').max(300) }), req.body ?? {})
  const { x, who } = await item(req)
  if (x.status === 'BACK') throw conflict('The owner has it back.')
  if (!open(who.trip)) throw conflict(`Lost and found is open during the trip and ${DAYS} days after it.`)
  const own = String(x.user_id) === String(req.user.id)
  const found = b.found === 'true' && !own
  await db('lost_answers').insert({ item_id: x.id, user_id: req.user.id, found, text: b.text, image: await smallPhoto(req.file) })
  if (found) await db('lost_items').where({ id: x.id }).update({ status: 'FOUND' })
  // The owner hears every answer; the finders hear what the owner says
  const to = own ? await db('lost_answers').where({ item_id: x.id }).whereNot('user_id', req.user.id).distinct().pluck('user_id') : x.user_id
  await notify(to, { type: 'LOST', title: found ? `Found: ${x.what}` : `${first(req.user.full_name)} wrote about: ${x.what}`, body: b.text, link: `/trips/${who.trip.code}#lost`, email: found })
  res.status(201).json(await board(who, req.user))
})
r.post('/lost/:id/back', requireAuth, async (req, res) => {
  const { x, who } = await item(req)
  if (String(x.user_id) !== String(req.user.id)) throw forbidden('Only the owner can do that.')
  await db('lost_items').where({ id: x.id }).update({ status: 'BACK' })
  const helped = await db('lost_answers').where({ item_id: x.id, found: true }).whereNot('user_id', req.user.id).distinct().pluck('user_id')
  await notify(helped, { type: 'LOST', title: `${first(req.user.full_name)} has it back: ${x.what}`, body: 'Thank you for your help.', link: `/trips/${who.trip.code}#lost` })
  res.json(await board(who, req.user))
})

// Recordings and photos are not kept for ever
export async function forgetOldFiles() {
  const before = new Date(now().getTime() - 180 * 864e5)
  const a = await db('voice_notes').where('created_at', '<', before).del()
  const b = await db('lost_items').where('created_at', '<', before).whereNotNull('image').update({ image: null })
  const c = await db('lost_answers').where('created_at', '<', before).whereNotNull('image').update({ image: null })
  return a + b + c
}
export default r
