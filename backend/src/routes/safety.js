import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { limiter, parse } from '../middleware/http.js'
import { requireActive, requireAuth, requireVerified } from '../middleware/auth.js'
import { bad, conflict, forbidden, unavailable } from '../lib/errors.js'
import { decrypt, lookupHash } from '../lib/crypto.js'
import { maskContacts } from '../lib/mask.js'
import { addMinutes, colomboDate, now } from '../lib/time.js'
import { sendEmail } from '../services/messages.js'
import { GRACE_MIN, alertText, arm, disarm, isStopped, safetyReady, tellContact } from '../services/safety.js'
import { tripByCode } from '../services/trips.js'

const r = Router()
const NOT_SET = 'The safety check could not be set, so nobody is watching the time. Please try again, or tell a friend.'

async function member(code, user) {
  const trip = await tripByCode(code)
  if (!(await db('trip_members').where({ trip_id: trip.id, user_id: user.id, status: 'APPROVED' }).first())) throw forbidden('Only people on this trip can do that.')
  return trip
}
const isOpen = (trip) => trip.status === 'ONGOING' || (trip.status === 'CONFIRMED' && trip.start_date <= colomboDate())
const hide = (email) => email && email.replace(/^(.).*(@.*)$/, '$1•••$2')
// The running check, or an alert that was not answered yet
const current = (userId) => db('safety_checks').where({ user_id: userId }).whereIn('status', ['ACTIVE', 'ALERTED']).whereNull('ended_at').orderBy('id', 'desc').first()

async function state(trip, user) {
  const c = await current(user.id)
  const contact = await db('emergency_contacts').where({ user_id: user.id }).first()
  const open = isOpen(trip)
  const sample = open && contact?.email ? (await alertText({ user, trip, dueAt: c?.due_at ?? addMinutes(now(), 120), note: c?.note, email: contact.email })).text.split('\n\n').slice(0, -1).join('\n\n') : null
  return {
    open, ready: await safetyReady(), grace: GRACE_MIN, sample,
    contact: contact ? { name: contact.name, phone: contact.phone, relationship: contact.relationship, email: hide(contact.email), stopped: contact.email ? await isStopped(contact.email) : false } : null,
    check: c ? { dueAt: c.due_at, alertAt: c.alert_at, note: c.note, contact: c.contact_name, alerted: c.status === 'ALERTED' || new Date(c.alert_at) <= now() } : null,
  }
}

r.get('/trips/:code/safety', requireAuth, async (req, res) => {
  res.set('Cache-Control', 'no-store').json(await state(await member(req.params.code, req.user), req.user))
})

r.post('/trips/:code/safety', requireAuth, requireActive, requireVerified, limiter(20, 60), async (req, res) => {
  const body = parse(z.object({ minutes: z.coerce.number().int().min(30).max(720), note: z.string().trim().max(120).optional() }), req.body)
  const trip = await member(req.params.code, req.user)
  if (!isOpen(trip)) throw conflict('The safety check opens on the days of the trip.')
  if (body.note && maskContacts(body.note).found) throw bad('Please leave out phone numbers, emails and links.', { fields: { note: 'No contact details' } })
  const contact = await db('emergency_contacts').where({ user_id: req.user.id }).first()
  if (!contact?.email) throw bad('Add the email of the person we should tell.')
  if (await isStopped(contact.email)) throw conflict('This person does not want these emails. Choose another contact.')
  if (await current(req.user.id)) throw conflict('You already have a safety check. Tap "I am safe" first.')
  if (!(await safetyReady())) throw unavailable(NOT_SET)
  await tellContact(req.user, contact)
  const dueAt = addMinutes(now(), body.minutes)
  const held = await arm({ user: req.user, trip, dueAt, note: body.note, contact })
  if (held === false) throw unavailable(NOT_SET)
  const row = { trip_id: trip.id, user_id: req.user.id, due_at: dueAt, alert_at: addMinutes(dueAt, GRACE_MIN), note: body.note || null, contact_name: contact.name, contact_email: contact.email, provider_id: held }
  try {
    await db('safety_checks').insert(row)
  } catch (e) {
    await disarm(row) // pressed twice at once: one check is enough
    if (e.code === '23505') throw conflict('You already have a safety check. Tap "I am safe" first.')
    throw e
  }
  res.status(201).json(await state(trip, req.user))
})

// More time: the new email is set before the old one is stopped, so there is never a moment without one
r.post('/trips/:code/safety/extend', requireAuth, limiter(30, 60), async (req, res) => {
  const c = await current(req.user.id)
  if (!c || c.status !== 'ACTIVE' || new Date(c.alert_at) <= now()) throw conflict('This safety check is over. Start a new one.')
  const trip = await db('trips').where({ id: c.trip_id }).first()
  const dueAt = addMinutes(new Date(Math.max(new Date(c.due_at), now())), 60)
  if (dueAt > addMinutes(new Date(c.created_at), 1440)) throw conflict('One safety check can last a day at most.')
  const held = await arm({ user: req.user, trip, dueAt, note: c.note, contact: { name: c.contact_name, email: c.contact_email } })
  if (held === false) throw unavailable('The time could not be changed. The old time still counts.')
  if (!(await disarm(c))) {
    await disarm({ provider_id: held, alert_at: addMinutes(dueAt, GRACE_MIN) })
    throw unavailable('The time could not be changed. The old time still counts.')
  }
  await db('safety_checks').where({ id: c.id, status: 'ACTIVE' }).update({ due_at: dueAt, alert_at: addMinutes(dueAt, GRACE_MIN), provider_id: held, reminded: false })
  res.json(await state(await member(req.params.code, req.user), req.user))
})

// Works also after the trip has ended or the person has left it
r.post('/trips/:code/safety/safe', requireAuth, async (req, res) => {
  const c = await current(req.user.id)
  if (c) {
    const sent = c.status === 'ALERTED' || new Date(c.alert_at) <= now()
    if (!sent && !(await disarm(c))) throw unavailable(`We could not stop the email to ${c.contact_name}. Try again in a moment, or tell them yourself.`)
    const won = await db('safety_checks').where({ id: c.id }).whereNull('ended_at').update({ status: 'SAFE', ended_at: now(), contact_email: null })
    if (won && sent && c.contact_email) await sendEmail(c.contact_email, `${req.user.full_name} is safe`, `Good news: ${req.user.full_name} has just checked in on Yaluwo and is safe. You do not have to do anything.`)
  }
  res.json({ ok: true })
})

// The contact said no. A button on a page, because mail programs open links by themselves.
r.post('/safety/stop', limiter(20, 60), async (req, res) => {
  const { token } = parse(z.object({ token: z.string().max(2000) }), req.body)
  let email
  try {
    email = JSON.parse(decrypt(Buffer.from(token, 'base64url').toString())).stop
  } catch {
    /* not one of our links */
  }
  if (!email) throw bad('This link is not complete. Open it again from the email.')
  await db('safety_email_stops').insert({ email_hash: lookupHash(email) }).onConflict('email_hash').ignore()
  res.json({ ok: true })
})

export default r
