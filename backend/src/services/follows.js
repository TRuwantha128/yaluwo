import { db } from '../db/knex.js'

import { notify } from './notify.js'
import { tripLink } from './private.js'
import { onlyCampus } from './campus.js'

// Drivers and guides offer a service, so anyone may follow them. Everybody else only by people who finished a trip
// with them: nobody should be able to watch the plans of a stranger.
export async function mayFollow(userId, otherId, trx = db) {
  if (String(userId) === String(otherId)) return false
  const other = await trx('users').where({ id: otherId, status: 'ACTIVE' }).first('id')
  if (!other) return false
  if (await trx('blocks').where({ user_id: userId, blocked_user_id: otherId }).orWhere({ user_id: otherId, blocked_user_id: userId }).first()) return false
  if (await trx('user_roles').where({ user_id: otherId }).whereIn('role', ['DRIVER', 'FLEET', 'GUIDE']).first()) return true
  return Boolean(await trx('trip_members as a').join('trip_members as b', 'b.trip_id', 'a.trip_id').join('trips as t', 't.id', 'a.trip_id')
    .where({ 'a.user_id': userId, 'a.status': 'APPROVED', 'b.user_id': otherId, 'b.status': 'APPROVED' }).whereIn('t.status', ['COMPLETED', 'CLOSED']).first('t.id'))
}

const followersOf = (id, trx, gender = null) => trx('follows as f').join('users as u', 'u.id', 'f.user_id').where('f.followed_id', id).where('u.status', 'ACTIVE').modify((q) => gender && q.where('u.gender', gender))
  .whereNotExists(trx('blocks as b').whereRaw('(b.user_id = f.user_id and b.blocked_user_id = f.followed_id) or (b.user_id = f.followed_id and b.blocked_user_id = f.user_id)')).pluck('f.user_id')

// Who heard it, so that an alert does not say the same thing twice
export async function tellFollowers(userId, { gender = null, only = {}, title, body, link, except = [] }, trx = db) {
  const may = only.campus || only.circle_id ? (await trx('users').modify(onlyCampus(only, 'id', trx)).pluck('id')).map(String) : null
  const ids = (await followersOf(userId, trx, gender)).filter((id) => !except.includes(id) && (!may || may.includes(String(id))))
  await notify(ids, { type: 'FOLLOW', title, body, link }, trx)
  return ids
}

// "Trip again": the people of the last trip get the link first
export async function tellOldGroup(trip, trx = db) {
  if (!trip.again_of) return []
  const ids = (await trx('trip_members as m').join('users as u', 'u.id', 'm.user_id').where({ 'm.trip_id': trip.again_of, 'm.status': 'APPROVED', 'u.status': 'ACTIVE' }).whereNot('m.user_id', trip.organiser_id)
    .modify((q) => trip.gender_rule !== 'MIXED' && q.where('u.gender', trip.gender_rule === 'WOMEN' ? 'FEMALE' : 'MALE'))
    .whereNotExists(trx('blocks as b').whereRaw('(b.user_id = m.user_id and b.blocked_user_id = ?) or (b.user_id = ? and b.blocked_user_id = m.user_id)', [trip.organiser_id, trip.organiser_id])).pluck('m.user_id'))
  const me = await trx('users').where({ id: trip.organiser_id }).first('full_name')
  await notify(ids, { type: 'AGAIN', title: `${me.full_name.split(' ')[0]} invites you again: ${trip.title}`, body: `The start is on ${trip.start_date}. Ask for your seat.`, link: tripLink(trip), email: true }, trx)
  return ids
}
