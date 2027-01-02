import { db } from '../db/knex.js'

// Who asked to hear about each new date of a trip that repeats. Nobody, when the trip is closed to others.
export async function mayHear(repeat, trip, trx = db) {
  if (trip.private || trip.hidden || trip.campus || trip.circle_id) return []
  return trx('repeat_fans as f').join('users as u', 'u.id', 'f.user_id').where({ 'f.repeat_id': repeat.id, 'u.status': 'ACTIVE' }).whereNot('f.user_id', repeat.user_id)
    .modify((q) => trip.gender_rule !== 'MIXED' && q.where('u.gender', trip.gender_rule === 'WOMEN' ? 'FEMALE' : 'MALE'))
    .whereNotExists(trx('blocks as b').whereRaw('(b.user_id = f.user_id and b.blocked_user_id = ?) or (b.user_id = ? and b.blocked_user_id = f.user_id)', [repeat.user_id, repeat.user_id])).pluck('f.user_id')
}
