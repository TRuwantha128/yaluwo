import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { env } from '../config/env.js'
import { limiter, parse } from '../middleware/http.js'
import { requireActive, requireAuth } from '../middleware/auth.js'
import { bad, conflict, forbidden, notFound } from '../lib/errors.js'
import { randomToken } from '../lib/crypto.js'
import { pushKeys, pushServiceOk } from '../services/push.js'
import { tripByCode } from '../services/trips.js'
import { overlapsConfirmed } from './trips.js'
import { keyFits } from '../services/private.js'
import { campusName, fitsCampus } from '../services/campus.js'
import { waitPlace } from '../services/waitlist.js'

// The waiting list, invite links and notifications on the phone
const r = Router()

// ---------- Waiting list ----------
r.post('/trips/:code/waitlist', requireAuth, requireActive, limiter(30, 60), async (req, res) => {
  const trip = await tripByCode(req.params.code)
  if (trip.hidden || !keyFits(trip, req.body?.key)) throw notFound('This trip')
  if (trip.status !== 'FULL') throw conflict(trip.status === 'OPEN' ? 'There is a free seat. Ask to join now.' : 'This trip is not taking new people.')
  const m = await db('trip_members').where({ trip_id: trip.id, user_id: req.user.id }).first()
  if (m?.status === 'APPROVED') throw conflict('You are already in this trip.')
  if (m?.status === 'REMOVED') throw forbidden('You were removed from this trip.')
  if (trip.gender_rule !== 'MIXED' && req.user.gender !== (trip.gender_rule === 'WOMEN' ? 'FEMALE' : 'MALE')) throw forbidden(`This is a ${trip.gender_rule === 'WOMEN' ? 'women' : 'men'}-only trip.`)
  if (!(await fitsCampus(trip, req.user))) throw forbidden(`This trip is only for ${campusName(trip.campus)}. Confirm your university email first.`)
  if (await overlapsConfirmed(req.user.id, trip)) throw conflict('You are already going on another trip on these dates.')
  // The same answer as for the join request, and it never says who blocked whom
  if (await db('blocks').where({ user_id: trip.organiser_id, blocked_user_id: req.user.id }).orWhere({ user_id: req.user.id, blocked_user_id: trip.organiser_id }).first()) throw forbidden("You can't join this trip.")
  await db('trip_waitlist').insert({ trip_id: trip.id, user_id: req.user.id }).onConflict(['trip_id', 'user_id']).ignore()
  res.status(201).json({ place: await waitPlace(trip.id, req.user.id) })
})
r.delete('/trips/:code/waitlist', requireAuth, async (req, res) => {
  const trip = await tripByCode(req.params.code)
  await db('trip_waitlist').where({ trip_id: trip.id, user_id: req.user.id }).del()
  res.json({ place: null })
})

// ---------- Invite a friend ----------
r.get('/me/invite', requireAuth, requireActive, async (req, res) => {
  await db('invite_codes').insert({ user_id: req.user.id, code: randomToken(7) }).onConflict('user_id').ignore()
  const { code } = await db('invite_codes').where({ user_id: req.user.id }).first('code')
  const { n } = await db('invites_used').where({ invited_by: req.user.id }).count({ n: '*' }).first()
  res.json({ code, link: `${env.appUrl}/signup?invite=${code}`, joined: Number(n) })
})
// Only a first name, for the line "Asha invited you"
r.get('/invites/:code', limiter(60), async (req, res) => {
  const who = await db('invite_codes as i').join('users as u', 'u.id', 'i.user_id').where({ 'i.code': String(req.params.code), 'u.status': 'ACTIVE' }).first('u.full_name')
  if (!who) throw notFound('This invite')
  res.json({ name: who.full_name.split(' ')[0] })
})

// ---------- Notifications on the phone ----------
r.get('/push/key', requireAuth, async (_req, res) => res.json({ key: (await pushKeys()).publicKey }))
const device = z.object({ endpoint: z.string().max(600), keys: z.object({ p256dh: z.string().regex(/^[\w-]{80,100}=*$/), auth: z.string().regex(/^[\w-]{16,30}=*$/) }) })
r.post('/me/push', requireAuth, limiter(30, 60), async (req, res) => {
  const d = parse(device, req.body)
  if (!pushServiceOk(d.endpoint)) throw bad('This browser can not get notifications from Yaluwo.')
  // One phone, one person: the last one to log in and turn it on
  await db('push_devices').insert({ user_id: req.user.id, endpoint: d.endpoint, p256dh: d.keys.p256dh, auth: d.keys.auth }).onConflict('endpoint').merge(['user_id', 'p256dh', 'auth'])
  const old = await db('push_devices').where({ user_id: req.user.id }).orderBy('id', 'desc').offset(5).limit(20).select('id')
  if (old.length) await db('push_devices').whereIn('id', old.map((x) => x.id)).del()
  res.status(201).json({ on: true })
})
r.post('/me/push/off', requireAuth, async (req, res) => {
  const { endpoint } = parse(z.object({ endpoint: z.string().max(600) }), req.body)
  await db('push_devices').where({ endpoint, user_id: req.user.id }).del()
  res.json({ on: false })
})

export default r
