import { db } from '../db/knex.js'
import { countryName, countrySos, isAbroad } from '../lib/countries.js'
import { env } from '../config/env.js'
import { addMinutes, now } from '../lib/time.js'
import { encrypt, lookupHash } from '../lib/crypto.js'
import { canHoldEmails, dropEmail, holdEmail } from './later.js'
import { sendEmail } from './messages.js'
import { notify } from './notify.js'

// "Tell my family if I do not check in." Half an hour after the time the person chose, their contact gets one
// email. It waits at the email service, so it goes out even while our own server sleeps.
export const GRACE_MIN = 30
export const lk = (d) => new Date(d).toLocaleString('en-GB', { timeZone: 'Asia/Colombo', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })
const first = (name) => name.split(' ')[0]
const stopLink = (email) => `${env.appUrl}/no-safety-emails/${Buffer.from(encrypt(JSON.stringify({ stop: email }))).toString('base64url')}`
export const isStopped = async (email) => Boolean(await db('safety_email_stops').where({ email_hash: lookupHash(email) }).first())

// On a server that never sleeps (SAFETY_ON_SERVER=true), and in development, the minute job may send it instead
const onServer = () => !env.isProd || env.safetyOnServer
export const safetyReady = async () => (env.canEmail && (await canHoldEmails())) || onServer()

export async function alertText({ user, trip, dueAt, note, email }) {
  const stops = (await db('trip_stops').where({ trip_id: trip.id }).orderBy('position')).map((s) => s.name)
  const ride = await db('bookings as b').join('vehicles as v', 'v.id', 'b.vehicle_id').join('users as u', 'u.id', 'b.partner_id').where({ 'b.trip_id': trip.id, 'b.status': 'ACCEPTED' }).first('v.make', 'v.model', 'v.plate', 'u.full_name')
  const name = first(user.full_name)
  return {
    subject: `Please check on ${user.full_name}`,
    text: [
      `${user.full_name} is on a trip in ${countryName(trip.country)} and promised to check in by ${lk(dueAt)} (Sri Lanka time). That has not happened.`,
      `This often means no signal or an empty battery. Please call ${name} first: ${user.phone}`,
      [`Trip: ${trip.title}`, `Route: ${stops.join(', ')}`, ride && `Vehicle: ${ride.make} ${ride.model}, ${ride.plate}, driver ${first(ride.full_name)}`, note && `${name} wrote: ${note}`].filter(Boolean).join('\n'),
      `If you cannot reach ${name} and you are worried, ${isAbroad(trip) ? `contact the police in ${countryName(trip.country)}${countrySos(trip.country) ? ` (emergency number there: ${countrySos(trip.country)})` : ''}, and your own foreign ministry.` : 'call the police in Sri Lanka on 119, or an ambulance on 1990.'} Yaluwo is a website and not a rescue service: nobody is on the way because of this email.`,
      `You get this because ${name} chose you as a contact. To stop these emails: ${stopLink(email)}`,
    ].join('\n\n'),
  }
}

// The contact hears about it before the first check, not for the first time in an emergency
export async function tellContact(user, contact) {
  if (contact.email_told_at) return
  const name = first(user.full_name)
  await sendEmail(contact.email, `${user.full_name} chose you as a contact`, `Hello ${contact.name},\n\n${user.full_name} travels with a group through Yaluwo (${env.appUrl}) and chose you as the person to tell if a check-in is missed. You do not have to do anything now.\n\nIf ${name} does not check in on time, you get one email with the trip, the vehicle and ${name}'s number.\n\nYou do not want this? Stop it here: ${stopLink(contact.email)}`)
  await db('emergency_contacts').where({ id: contact.id }).update({ email_told_at: now() })
}

// Returns the id at the email service (null when our own server sends it), or false when nothing would watch
export async function arm({ user, trip, dueAt, note, contact }) {
  const { subject, text } = await alertText({ user, trip, dueAt, note, email: contact.email })
  if (await canHoldEmails()) return (await holdEmail(contact.email, subject, text, addMinutes(dueAt, GRACE_MIN))) ?? false
  return onServer() ? null : false
}

// Ends a check. false: the waiting email could not be stopped, so the person must try again.
export async function disarm(check) {
  if (!check.provider_id || new Date(check.alert_at) <= now()) return true
  return dropEmail(check.provider_id)
}

// Every minute: a reminder to the person when the time is up, and the news to the organiser after an alert
export async function safetyJob() {
  for (const c of await db('safety_checks').where({ status: 'ACTIVE', reminded: false }).where('due_at', '<=', now()).where('alert_at', '>', now())) {
    await db('safety_checks').where({ id: c.id }).update({ reminded: true })
    const trip = await db('trips').where({ id: c.trip_id }).first()
    await notify(c.user_id, { type: 'SAFETY_DUE', title: 'Are you safe?', body: `Tap "I am safe". Otherwise ${c.contact_name} gets an email at ${lk(c.alert_at)}.`, link: `/trips/${trip.code}#safe`, sms: false })
  }
  let n = 0
  for (const c of await db('safety_checks').where({ status: 'ACTIVE' }).where('alert_at', '<=', now())) {
    // One server process wins, so the email never goes out twice
    if (!(await db('safety_checks').where({ id: c.id, status: 'ACTIVE' }).update({ status: 'ALERTED' }))) continue
    const user = await db('users').where({ id: c.user_id }).first()
    const trip = await db('trips').where({ id: c.trip_id }).first()
    if (!c.provider_id && c.contact_email) {
      const { subject, text } = await alertText({ user, trip, dueAt: c.due_at, note: c.note, email: c.contact_email })
      await sendEmail(c.contact_email, subject, text)
    }
    await notify(c.user_id, { type: 'SAFETY_ALERT', title: `${c.contact_name} was told that you did not check in`, body: 'Tap "I am safe" and they get a second email.', link: `/trips/${trip.code}#safe` })
    if (String(trip.organiser_id) !== String(c.user_id)) await notify(trip.organiser_id, { type: 'SAFETY_ALERT', title: `${first(user.full_name)} did not check in on time`, body: `${trip.title}. Please try to reach them.`, link: `/trips/${trip.code}`, email: true })
    n++
  }
  // The address is not needed any more some days after an alert
  await db('safety_checks').where({ status: 'ALERTED' }).whereNotNull('contact_email').where('alert_at', '<', addMinutes(now(), -14 * 1440)).update({ contact_email: null })
  return n
}
