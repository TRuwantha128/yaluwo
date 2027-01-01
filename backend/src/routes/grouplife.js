import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { limiter, parse } from '../middleware/http.js'
import { requireActive, requireAuth } from '../middleware/auth.js'
import { conflict, forbidden, notFound } from '../lib/errors.js'
import { addDays, addHours, addMinutes, colomboDate, now } from '../lib/time.js'
import { split } from '../services/expenses.js'
import { signedLink } from '../services/files.js'
import { rates } from '../services/fx.js'
import { notify } from '../services/notify.js'
import { emitToUser } from '../services/realtime.js'
import { activeMembers, memberBalance, tripByCode, tripDays } from '../services/trips.js'
import { clean, insider } from './together.js'

// Small things a group does together: meet again at the van, order food, share rooms, look back
const r = Router()
const name = (m) => m.full_name.split(' ')[0]
const same = (a, b) => String(a) === String(b)
const list = (v) => (v == null ? [] : typeof v === 'string' ? JSON.parse(v) : v)
const idIn = (req) => parse(z.object({ id: z.coerce.number().int().positive() }), req.params).id
const clockAt = (d) => new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Colombo' })

r.get('/rates', async (_req, res) => res.set('Cache-Control', 'public, max-age=3600').json(await rates()))

// ---------- Back at the van ----------
const tell = (members, code) => { for (const m of members) emitToUser(m.user_id, 'gather', { code }) }
async function gatherOf(trip, members, me) {
  const g = await db('trip_gathers').where({ trip_id: trip.id, over: false }).where('at', '>', addHours(now(), -2)).orderBy('id', 'desc').first()
  const canSet = same(trip.organiser_id, me) && ['CONFIRMED', 'ONGOING'].includes(trip.status)
  if (!g) return { gather: null, canSet }
  const here = (await db('trip_gather_here').where({ gather_id: g.id }).pluck('user_id')).map(String)
  return { canSet, now: now(), gather: { id: g.id, place: g.place, at: g.at, mine: here.includes(String(me)), people: members.map((m) => ({ id: String(m.user_id), name: name(m), here: here.includes(String(m.user_id)) })) } }
}
r.get('/trips/:code/gather', requireAuth, async (req, res) => {
  const { trip, members } = await insider(req.params.code, req.user)
  res.json(await gatherOf(trip, members, req.user.id))
})
r.post('/trips/:code/gather', requireAuth, requireActive, limiter(60, 60), async (req, res) => {
  const b = parse(z.object({ place: z.string().trim().min(2, 'Where do you meet?').max(120), at: z.coerce.date() }), req.body)
  const { trip, members } = await insider(req.params.code, req.user)
  if (!same(trip.organiser_id, req.user.id)) throw forbidden('Only the organiser can do this.')
  if (!['CONFIRMED', 'ONGOING'].includes(trip.status)) throw conflict('This opens when the trip is confirmed.')
  if (b.at < addMinutes(now(), 2) || b.at > addHours(now(), 24)) throw conflict('Choose a time in the next 24 hours.')
  clean(b.place, 'place')
  await db('trip_gathers').where({ trip_id: trip.id, over: false }).update({ over: true })
  // A short break: this first message is the reminder
  const [id] = await db('trip_gathers').insert({ trip_id: trip.id, set_by: req.user.id, place: b.place, at: b.at, reminded_at: b.at < addMinutes(now(), 13) ? now() : null })
  await db('trip_gather_here').insert({ gather_id: id, user_id: req.user.id })
  await notify(members.map((m) => m.user_id).filter((x) => !same(x, req.user.id)), { type: 'GATHER', title: `Be back at ${clockAt(b.at)}: ${b.place}`, body: 'Tap "I am here" when you arrive.', link: `/trips/${trip.code}#gather` })
  tell(members, trip.code)
  res.status(201).json(await gatherOf(trip, members, req.user.id))
})
async function gatherIn(req) {
  const g = await db('trip_gathers as g').join('trips as t', 't.id', 'g.trip_id').where('g.id', idIn(req)).where('g.over', false).select('g.*', 't.code').first()
  if (!g) throw notFound('This meeting')
  return { g, ...(await insider(g.code, req.user)) }
}
r.post('/gathers/:id/here', requireAuth, limiter(60), async (req, res) => {
  const { here } = parse(z.object({ here: z.boolean().default(true) }), req.body ?? {})
  const { g, trip, members } = await gatherIn(req)
  if (here) await db('trip_gather_here').insert({ gather_id: g.id, user_id: req.user.id }).onConflict(['gather_id', 'user_id']).ignore()
  else await db('trip_gather_here').where({ gather_id: g.id, user_id: req.user.id }).del()
  const now_ = await gatherOf(trip, members, req.user.id)
  if (here && members.length > 1 && now_.gather?.people.every((p) => p.here)) await notify(trip.organiser_id, { type: 'GATHER', title: 'Everyone is back. You can go!', body: trip.title, link: `/trips/${trip.code}#gather` })
  tell(members, trip.code)
  res.json(now_)
})
r.post('/gathers/:id/later', requireAuth, limiter(60), async (req, res) => {
  const { g, trip, members } = await gatherIn(req)
  if (!same(trip.organiser_id, req.user.id)) throw forbidden('Only the organiser can do this.')
  const from = new Date(g.at) > now() ? new Date(g.at) : now()
  const at = addMinutes(from, 10)
  await db('trip_gathers').where({ id: g.id }).update({ at, reminded_at: null, missing_told_at: null })
  await notify(members.map((m) => m.user_id).filter((x) => !same(x, req.user.id)), { type: 'GATHER', title: `10 minutes more: be back at ${clockAt(at)}`, body: g.place, link: `/trips/${trip.code}#gather` })
  tell(members, trip.code)
  res.json(await gatherOf(trip, members, req.user.id))
})
r.delete('/gathers/:id', requireAuth, async (req, res) => {
  const { g, trip, members } = await gatherIn(req)
  if (!same(trip.organiser_id, req.user.id)) throw forbidden('Only the organiser can do this.')
  await db('trip_gathers').where({ id: g.id }).update({ over: true })
  tell(members, trip.code)
  res.json(await gatherOf(trip, members, req.user.id))
})
// Every minute: 10 minutes before, those who are not there; 2 minutes after, the organiser
export async function gatherJob() {
  const soon = await db('trip_gathers as g').join('trips as t', 't.id', 'g.trip_id').where('g.over', false).whereNull('g.reminded_at').where('g.at', '<=', addMinutes(now(), 10)).where('g.at', '>', now()).select('g.*', 't.code', 't.organiser_id')
  const late = await db('trip_gathers as g').join('trips as t', 't.id', 'g.trip_id').where('g.over', false).whereNull('g.missing_told_at').where('g.at', '<=', addMinutes(now(), -2)).where('g.at', '>', addHours(now(), -1)).select('g.*', 't.code', 't.organiser_id')
  const away = async (g) => {
    const here = (await db('trip_gather_here').where({ gather_id: g.id }).pluck('user_id')).map(String)
    return (await activeMembers(g.trip_id)).filter((m) => !here.includes(String(m.user_id)))
  }
  for (const g of soon) {
    await db('trip_gathers').where({ id: g.id }).update({ reminded_at: now() })
    await notify((await away(g)).map((m) => m.user_id), { type: 'GATHER', title: `${Math.max(1, Math.round((new Date(g.at) - now()) / 60000))} minutes left: ${g.place}`, body: 'Start walking back now.', link: `/trips/${g.code}#gather` })
  }
  for (const g of late) {
    await db('trip_gathers').where({ id: g.id }).update({ missing_told_at: now() })
    const missing = await away(g)
    if (missing.length) await notify(g.organiser_id, { type: 'GATHER', title: `Not back yet: ${missing.map(name).join(', ')}`, body: g.place, link: `/trips/${g.code}#gather` })
  }
  return soon.length + late.length
}

// ---------- Who eats what ----------
export const DIETS = ['ANYTHING', 'VEGETARIAN', 'VEGAN', 'HALAL', 'NO_BEEF', 'NO_PORK', 'NO_FISH', 'NOT_SPICY']
const EATING = ['OPEN', 'FULL', 'BOOKING', 'PAYMENT_DUE', 'CONFIRMED', 'ONGOING']
async function meals(trip, members, me) {
  const ids = members.map((m) => String(m.user_id))
  const rows = (await db('trip_meals').where({ trip_id: trip.id })).filter((x) => ids.includes(String(x.user_id))).map((x) => ({ ...x, diets: list(x.diets) }))
  const mine = rows.find((x) => same(x.user_id, me))
  const lead = same(trip.organiser_id, me)
  return {
    open: EATING.includes(trip.status), people: members.length, answered: rows.length, lead,
    mine: mine ? { diets: mine.diets, note: mine.note ?? '' } : null,
    counts: DIETS.map((d) => [d, rows.filter((x) => x.diets.includes(d)).length]).filter(([, n]) => n),
    // Names and allergies are for the person who orders
    list: lead ? members.map((m) => { const x = rows.find((y) => same(y.user_id, m.user_id)); return { name: name(m), diets: x?.diets ?? null, note: x?.note ?? null } }) : null,
  }
}
r.get('/trips/:code/meals', requireAuth, async (req, res) => {
  const { trip, members } = await insider(req.params.code, req.user)
  res.json(await meals(trip, members, req.user.id))
})
r.put('/trips/:code/meals', requireAuth, requireActive, limiter(60, 60), async (req, res) => {
  const b = parse(z.object({ diets: z.array(z.enum(DIETS)).min(1, 'Choose what you eat').max(8), note: z.string().trim().max(160).default('') }), req.body)
  const { trip, members } = await insider(req.params.code, req.user)
  if (!EATING.includes(trip.status)) throw conflict('This trip is over.')
  clean(b.note, 'note')
  const row = { diets: JSON.stringify(b.diets.includes('ANYTHING') ? ['ANYTHING'] : [...new Set(b.diets)]), note: b.note || null }
  await db('trip_meals').insert({ trip_id: trip.id, user_id: req.user.id, ...row }).onConflict(['trip_id', 'user_id']).merge(row)
  res.json(await meals(trip, members, req.user.id))
})
r.delete('/trips/:code/meals', requireAuth, async (req, res) => {
  const { trip, members } = await insider(req.params.code, req.user)
  await db('trip_meals').where({ trip_id: trip.id, user_id: req.user.id }).del()
  res.json(await meals(trip, members, req.user.id))
})
export async function forgetMeals() {
  return db('trip_meals').whereIn('trip_id', db('trips').where((q) => q.where('end_date', '<', addDays(colomboDate(), -30)).orWhere('status', 'CANCELLED')).select('id')).del()
}

// ---------- Rooms ----------
const SLEEPING = ['BOOKING', 'PAYMENT_DUE', 'CONFIRMED', 'ONGOING']
async function rooms(trip, members, me, trx = db) {
  const ids = members.map((m) => String(m.user_id))
  const who = (id) => name(members.find((m) => same(m.user_id, id)))
  const people = (await trx('trip_room_people').where({ trip_id: trip.id }).orderBy('created_at')).filter((p) => ids.includes(String(p.user_id)))
  const placed = people.filter((p) => p.inside).map((p) => String(p.user_id))
  return {
    open: SLEEPING.includes(trip.status),
    mine: people.filter((p) => same(p.user_id, me)).map((p) => ({ room: p.room_id, inside: p.inside }))[0] ?? null,
    rooms: (await trx('trip_rooms').where({ trip_id: trip.id }).orderBy('id')).map((x) => {
      const inside = people.filter((p) => same(p.room_id, x.id) && p.inside)
      return { id: x.id, beds: x.beds, people: inside.map((p) => ({ id: String(p.user_id), name: who(p.user_id) })), asking: people.filter((p) => same(p.room_id, x.id) && !p.inside).map((p) => ({ id: String(p.user_id), name: who(p.user_id), iSaidYes: list(p.yes).map(String).includes(String(me)), yes: list(p.yes).length, of: inside.length })) }
    }),
    without: members.filter((m) => !placed.includes(String(m.user_id))).map(name),
  }
}
// After every change: who has a yes from everyone inside moves in; an empty room goes away
async function settleRoom(trx, roomId, trip) {
  const room = await trx('trip_rooms').where({ id: roomId }).forUpdate().first()
  if (!room) return
  for (const p of await trx('trip_room_people').where({ room_id: roomId, inside: false }).orderBy('created_at')) {
    const inside = (await trx('trip_room_people').where({ room_id: roomId, inside: true }).pluck('user_id')).map(String)
    const yes = list(p.yes).map(String)
    if (inside.length < room.beds && inside.length && inside.every((x) => yes.includes(x))) {
      await trx('trip_room_people').where({ trip_id: p.trip_id, user_id: p.user_id }).update({ inside: true })
      await notify(p.user_id, { type: 'ROOM', title: 'You have a room', body: `Everyone in the room said yes. ${trip.title}`, link: `/trips/${trip.code}#rooms` }, trx)
    }
  }
  if (!(await trx('trip_room_people').where({ room_id: roomId, inside: true }).first())) await trx('trip_rooms').where({ id: roomId }).del()
}
const roomStep = (fn) => async (req, res) => {
  const { trip, members } = await insider(req.params.code, req.user)
  if (!SLEEPING.includes(trip.status)) throw conflict('Rooms open when the group is locked.')
  await db.transaction((trx) => fn({ req, trip, members, trx, me: req.user.id }))
  res.json(await rooms(trip, members, req.user.id))
}
async function roomHere(trx, trip, id) {
  const room = await trx('trip_rooms').where({ id, trip_id: trip.id }).forUpdate().first()
  if (!room) throw notFound('This room')
  return room
}
async function leaveRoom(trx, trip, userId) {
  const old = await trx('trip_room_people').where({ trip_id: trip.id, user_id: userId }).first()
  if (!old) return
  await trx('trip_room_people').where({ trip_id: trip.id, user_id: userId }).del()
  await settleRoom(trx, old.room_id, trip)
}
r.get('/trips/:code/rooms', requireAuth, async (req, res) => {
  const { trip, members } = await insider(req.params.code, req.user)
  res.json(await rooms(trip, members, req.user.id))
})
r.post('/trips/:code/rooms', requireAuth, requireActive, limiter(60, 60), roomStep(async ({ req, trip, trx, me }) => {
  const { beds } = parse(z.object({ beds: z.coerce.number().int().min(1).max(8) }), req.body)
  await leaveRoom(trx, trip, me)
  const [id] = await trx('trip_rooms').insert({ trip_id: trip.id, beds })
  await trx('trip_room_people').insert({ trip_id: trip.id, user_id: me, room_id: id, inside: true, yes: '[]' })
}))
r.post('/trips/:code/rooms/:id/ask', requireAuth, requireActive, limiter(60, 60), roomStep(async ({ req, trip, trx, me }) => {
  const room = await roomHere(trx, trip, idIn(req))
  const inside = await trx('trip_room_people').where({ room_id: room.id, inside: true }).pluck('user_id')
  if (inside.some((x) => same(x, me))) throw conflict('You are already in this room.')
  if (inside.length >= room.beds) throw conflict('This room is full.')
  await leaveRoom(trx, trip, me)
  await trx('trip_room_people').insert({ trip_id: trip.id, user_id: me, room_id: room.id, inside: false, yes: '[]' })
  await notify(inside, { type: 'ROOM', title: `${req.user.full_name.split(' ')[0]} would like to share your room`, body: 'Only if everyone in the room says yes.', link: `/trips/${trip.code}#rooms` }, trx)
}))
// Saying no is quiet: the other person only sees that the place is open again
r.post('/trips/:code/rooms/:id/answer', requireAuth, requireActive, limiter(60, 60), roomStep(async ({ req, trip, trx, me }) => {
  const b = parse(z.object({ person: z.coerce.string().max(20), yes: z.boolean() }), req.body)
  const room = await roomHere(trx, trip, idIn(req))
  if (!(await trx('trip_room_people').where({ room_id: room.id, user_id: me, inside: true }).first())) throw forbidden('Only the people in this room can answer.')
  const p = await trx('trip_room_people').where({ room_id: room.id, user_id: b.person, inside: false }).first()
  if (!p) throw conflict('This question is not open any more.')
  if (!b.yes) await trx('trip_room_people').where({ room_id: room.id, user_id: b.person }).del()
  else {
    await trx('trip_room_people').where({ room_id: room.id, user_id: b.person }).update({ yes: JSON.stringify([...new Set([...list(p.yes).map(String), String(me)])]) })
    await settleRoom(trx, room.id, trip)
  }
}))
r.post('/trips/:code/rooms/leave', requireAuth, limiter(60, 60), roomStep(async ({ trip, trx, me }) => leaveRoom(trx, trip, me)))

// ---------- The trip in one page ----------
r.get('/trips/:code/summary', requireAuth, async (req, res) => {
  const trip = await tripByCode(req.params.code)
  const members = await activeMembers(trip.id)
  const me = members.find((m) => same(m.user_id, req.user.id))
  if (!me) throw forbidden('Only people who were on this trip can see this.')
  if (!['COMPLETED', 'CLOSED'].includes(trip.status)) throw conflict('This page opens when the trip is over.')
  const stops = await db('trip_stops').where({ trip_id: trip.id }).orderBy('position')
  const spent = (await db('trip_expenses').where({ trip_id: trip.id, kind: 'EXPENSE' }).whereNull('removed_at').select('amount', 'category', 'shared_with')).map((x) => ({ ...x, amount: Number(x.amount), shared: list(x.shared_with).map(String).sort((a, b) => Number(a) - Number(b)) }))
  const mine = (x) => (split(x.amount, x.shared).find(([id]) => id === String(req.user.id))?.[1] ?? 0) / 100
  const byKind = {}
  for (const x of spent) { const n = mine(x); if (n) byKind[x.category] = Math.round(((byKind[x.category] ?? 0) + n) * 100) / 100 }
  const photos = await db('trip_photos').where({ trip_id: trip.id }).whereNull('kept_out_by').orderBy(['day', 'id']).select('id', 'width', 'height', 'caption', 'day')
  res.json({
    code: trip.code, title: trip.title, startDate: trip.start_date, endDate: trip.end_date, days: tripDays(stops), km: Number(trip.total_km) || 0, vehicle: trip.vehicle_pref, checkedIn: Boolean(me.checked_in_at),
    stops: stops.map((s) => ({ name: s.name, lat: Number(s.lat), lng: Number(s.lng), nights: s.nights, placeRef: s.place_ref })),
    people: members.map(name),
    money: { yaluwo: Number((await memberBalance(me)).credit) || 0, shared: byKind, groupShared: Math.round(spent.reduce((s, x) => s + x.amount, 0) * 100) / 100 },
    photos: photos.slice(0, 24).map((p) => ({ id: p.id, url: signedLink(`trip-photos/${p.id}`, 3600), w: p.width, h: p.height, caption: p.caption, day: p.day })),
  })
})
export default r
