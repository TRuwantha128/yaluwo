import fs from 'node:fs/promises'
import { db } from '../db/knex.js'
import { randomToken, sha256 } from '../lib/crypto.js'
import { now } from '../lib/time.js'
import { conflict } from '../lib/errors.js'
import { setting } from './settings.js'
import { filePath } from './files.js'
import { ACTIVE_STATUSES } from './trips.js'
import { revokeAll } from './sessions.js'
import { leaveAllCircles } from './circles.js'

const json = (v, d) => (v == null ? d : typeof v === 'string' ? JSON.parse(v) : v)

// Everything Yaluwo holds about one person, for "Download my data" (workflow section 23)
export async function exportFor(userId) {
  const u = await db('users').where({ id: userId }).first()
  const mine = (table, col = 'user_id') => db(table).where({ [col]: userId })
  const pick = (rows, keys) => rows.map((r) => Object.fromEntries(keys.map((k) => [k, r[k]])))
  return {
    madeAt: now().toISOString(),
    account: pick([u], ['id', 'email', 'phone', 'full_name', 'gender', 'date_of_birth', 'nationality', 'status', 'created_at', 'id_verified_at', 'email_verified_at', 'phone_verified_at', 'last_login_at'])[0],
    roles: (await mine('user_roles')).map((r) => r.role),
    profile: pick(await mine('profiles'), ['bio', 'languages', 'avg_rating', 'review_count', 'trips_completed', 'badges'])[0] ?? null,
    travelStyle: pick(await mine('preferences'), ['budget', 'pace', 'food', 'smoking', 'drinking', 'wake_time', 'interests'])[0] ?? null,
    emergencyContacts: pick(await mine('emergency_contacts'), ['name', 'phone', 'relationship', 'email']),
    roadReports: pick(await mine('road_reports'), ['kind', 'place', 'note', 'created_at']),
    freeDays: pick(await mine('trip_free_days'), ['days']),
    readyAnswers: pick(await mine('trip_ready'), ['answer', 'note']),
    flights: pick(await mine('trip_flyers'), ['trip_id', 'way', 'state', 'flight_id']),
    tickets: pick(await mine('tickets'), ['ref', 'seller', 'flights', 'passengers', 'bags', 'total', 'status', 'created_at']),
    readyToFly: pick(await mine('trip_fly_ready'), ['trip_id', 'passport', 'visa', 'insurance']),
    hotelsAdded: pick(await mine('trip_hotels', 'added_by'), ['stop', 'name', 'url', 'price']),
    hotelChoices: pick(await mine('trip_hotel_people'), ['hotel_id', 'state']),
    flightsAdded: pick(await mine('trip_flights', 'added_by'), ['numbers', 'from_air', 'to_air', 'leaves_local', 'lands_local', 'price']),
    airportArrivals: pick(await mine('airport_arrivals'), ['airport', 'lands_at', 'flight_no', 'place_name', 'people']),
    countryVote: pick(await mine('country_votes'), ['country', 'role', 'created_at'])[0] ?? null,
    seats: pick(await mine('trip_seats'), ['seat']),
    foodOnTrips: pick(await mine('trip_meals'), ['diets', 'note']),
    university: pick(await mine('campus_members'), ['campus', 'until'])[0] ?? null,
    translations: pick(await mine('translations'), ['lang', 'word', 'text', 'state', 'created_at']),
    groups: (await db('circle_members as m').join('circles as c', 'c.id', 'm.circle_id').where('m.user_id', userId).select('c.name', 'c.kind', 'm.created_at')),
    regularTripsFollowed: (await mine('repeat_fans')).length,
    repeatingTrips: pick(await mine('trip_repeats'), ['every', 'first_date', 'times', 'made', 'active']),
    following: (await mine('follows')).length,
    lostThings: (await db('lost_items').where({ user_id: userId }).select('what', 'place', 'status', 'created_at')),
    voiceMessages: Number((await db('messages').where({ sender_id: userId, kind: 'VOICE' }).count({ n: '*' }).first()).n),
    tripAlerts: pick(await mine('trip_alerts'), ['place', 'month', 'max_price', 'tag', 'access', 'women', 'created_at']),
    pickups: pick(await mine('trip_pickups'), ['name', 'status', 'created_at']),
    emptyVanDeals: pick(await mine('van_deals', 'driver_id'), ['from_name', 'to_name', 'date', 'price', 'status']),
    safetyChecks: pick(await mine('safety_checks'), ['due_at', 'note', 'contact_name', 'status', 'created_at']),
    idChecks: pick(await mine('verifications'), ['type', 'status', 'face_score', 'created_at', 'reviewed_at', 'expires_on', 'reason']),
    consents: pick(await mine('consents'), ['page', 'version', 'accepted_at', 'ip']),
    trips: await db('trip_members as m').join('trips as t', 't.id', 'm.trip_id').where('m.user_id', userId).select('t.code', 't.title', 't.start_date', 't.end_date', 'm.role', 'm.status', 'm.share_amount', 'm.fee_amount'),
    payments: pick(await mine('payments'), ['order_id', 'purpose', 'channel', 'amount', 'status', 'paid_at', 'refunded_amount']),
    refunds: pick(await mine('refunds'), ['amount', 'reason', 'status', 'created_at', 'processed_at']),
    payouts: pick(await mine('payouts', 'partner_id'), ['kind', 'gross', 'commission', 'amount', 'status', 'paid_at']),
    vehicles: pick(await mine('vehicles', 'owner_id'), ['make', 'model', 'year', 'plate', 'seats', 'status']),
    listings: pick(await mine('listings', 'owner_id'), ['kind', 'name', 'place_name', 'status']),
    reviewsWritten: pick(await mine('reviews', 'reviewer_id'), ['subject_type', 'overall', 'comment', 'created_at']),
    messagesSent: pick(await mine('messages', 'sender_id'), ['thread_id', 'content', 'created_at']),
    tripPhotos: pick(await db('trip_photos').where({ user_id: userId }).select('id', 'day', 'caption', 'in_story', 'created_at'), ['id', 'day', 'caption', 'in_story', 'created_at']),
    waitingFor: await db('trip_waitlist as w').join('trips as t', 't.id', 'w.trip_id').where('w.user_id', userId).select('t.code', 'w.created_at'),
    phonesWithNotifications: pick(await mine('push_devices'), ['created_at']),
    friendsInvited: (await mine('invites_used', 'invited_by')).length,
    supportTickets: pick(await mine('support_tickets'), ['code', 'subject', 'status', 'created_at']),
    placeTips: pick(await mine('place_tips'), ['place_ref', 'text', 'month', 'created_at']),
    savedForTrips: pick(await mine('trip_saved'), ['trip_id', 'amount']),
    fingerprintLogins: pick(await mine('passkeys'), ['device', 'created_at', 'last_used_at']),
    devices: pick(await mine('refresh_tokens'), ['device', 'ip', 'created_at', 'revoked_at']),
  }
}

// Nothing may be left open with other people: no running trip, booking, payout or refund
async function checkNothingOpen(userId) {
  const trip = await db('trip_members as m').join('trips as t', 't.id', 'm.trip_id').where({ 'm.user_id': userId, 'm.status': 'APPROVED' }).whereIn('t.status', ACTIVE_STATUSES).first('t.title')
  if (trip) throw conflict(`You are still in "${trip.title}". Leave or finish the trip first.`)
  const booking = await db('bookings as b').join('trips as t', 't.id', 'b.trip_id').where('b.partner_id', userId).whereIn('b.status', ['REQUESTED', 'ACCEPTED']).first('t.title')
  if (booking) throw conflict(`You still have a booking for "${booking.title}".`)
  const owed = await db('payouts').where({ partner_id: userId }).whereNotIn('status', ['PAID', 'CANCELLED']).first()
  if (owed) throw conflict('You still have a payout on the way. Close the account after it is paid.')
  if (await db('safety_checks').where({ user_id: userId, status: 'ACTIVE' }).first()) throw conflict('Your safety check is still running. Tap "I am safe" on the trip page first.')
  const refund = await db('refunds').where({ user_id: userId, status: 'PENDING' }).first()
  if (refund) throw conflict('You still have a refund on the way. Close the account after it arrives.')
}

// The owner's setup link proves who reads this email, so the ordinary account gives it up.
// Nothing is deleted: the account keeps its trips and name, but nobody can log in to it.
export async function freeEmailAndPhone(userId, trx) {
  await checkNothingOpen(userId)
  await trx('users').where({ id: userId }).update({ email: `moved-${userId}@moved.invalid`, phone: `moved-${userId}`, status: 'LOCKED', status_reason: 'EMAIL_MOVED_TO_OWNER', updated_at: now() })
  for (const t of ['push_devices', 'security_tokens', 'trusted_devices', 'passkeys']) await trx(t).where({ user_id: userId }).del()
  await revokeAll(userId, null, trx)
}

// Closing an account: the login and the personal details go at once. Payments and bookings stay
// (accounting), without the person's name. ID photos go after the time in the settings.
export async function closeAccount(userId) {
  await checkNothingOpen(userId)
  const profile = await db('profiles').where({ user_id: userId }).first()
  await db.transaction(async (trx) => {
    await trx('users').where({ id: userId }).update({
      email: `closed-${userId}@deleted.invalid`, phone: `closed-${userId}`, full_name: 'Closed account', password_hash: sha256(randomToken()), totp_secret_enc: null, totp_enabled: false,
      date_of_birth: null, status: 'BANNED', status_reason: 'CLOSED_BY_USER', id_verified_at: null, last_login_ip: null, updated_at: now(),
    })
    await trx('profiles').where({ user_id: userId }).update({ photo_key: null, bio: null, languages: null })
    for (const t of ['preferences', 'emergency_contacts', 'backup_codes', 'passkeys', 'password_history', 'security_tokens', 'notifications', 'trip_photos', 'trip_waitlist', 'push_devices', 'safety_checks', 'road_reports', 'trip_alerts', 'trip_pickups', 'follows', 'campus_members', 'repeat_fans', 'language_leads', 'trip_meals', 'trip_free_days', 'trip_ready', 'country_votes', 'trip_flyers', 'tickets', 'trip_fly_ready', 'place_tips', 'trip_saved', 'trip_hotel_people', 'airport_arrivals', 'trip_seats', 'trip_front_asks', 'trip_room_people', 'trip_gather_here', 'trip_repeats', 'lost_items', 'lost_answers', 'invite_codes', 'invites_used']) await trx(t).where({ user_id: userId }).del()
    await trx('follows').where({ followed_id: userId }).del()
    await leaveAllCircles(userId, trx)
    await trx('trip_members').where({ user_id: userId }).update({ share_phone: false })
    await trx('voice_notes').whereIn('message_id', trx('messages').where({ sender_id: userId, kind: 'VOICE' }).select('id')).del()
    await trx('vehicles').where({ owner_id: userId }).update({ status: 'SUSPENDED' })
    await trx('listings').where({ owner_id: userId }).update({ status: 'PAUSED' })
    await trx('verifications').where({ user_id: userId }).whereIn('status', ['PENDING', 'APPROVED']).update({ status: 'REPLACED' }) // the same person may come back later
    await revokeAll(userId, null, trx)
  })
  if (profile?.photo_key) await fs.rm(filePath(profile.photo_key), { force: true })
}

// ID photos of closed accounts, 12 months later, unless a dispute is still open
export async function deleteOldIdPhotos() {
  const months = await setting('accounts.id_keep_months')
  const before = new Date(now())
  before.setMonth(before.getMonth() - months)
  const rows = await db('verifications as v').join('users as u', 'u.id', 'v.user_id').where('u.status_reason', 'CLOSED_BY_USER').where('u.updated_at', '<', before).whereNotNull('v.file_keys').select('v.id', 'v.file_keys', 'v.user_id').limit(50)
  let n = 0
  for (const v of rows) {
    const open = await db('disputes as d').join('bookings as b', 'b.id', 'd.booking_id').whereNot('d.status', 'DECIDED').where((w) => w.where('b.partner_id', v.user_id).orWhere('d.opened_by', v.user_id)).first('d.id')
    if (open) continue
    for (const key of Object.values(json(v.file_keys, {}))) await fs.rm(filePath(key), { force: true })
    await db('verifications').where({ id: v.id }).update({ file_keys: null, number_enc: null })
    n++
  }
  return n
}
