import { db } from '../db/knex.js'
import { notify } from './notify.js'

// A seat is free: everyone on the waiting list hears it at the same time, and the organiser chooses
// (they see who waited longest).
export async function tellWaiting(trip, trx = db) {
  const ids = (await trx('trip_waitlist').where({ trip_id: trip.id }).orderBy('id').select('user_id')).map((w) => w.user_id)
  await notify(ids, { type: 'SEAT_FREE', title: `A seat is free: ${trip.title}`, body: 'Ask the organiser now. Others on the waiting list got this too.', link: `/trips/${trip.code}`, email: true }, trx)
}
export async function waitPlace(tripId, userId, trx = db) {
  const mine = await trx('trip_waitlist').where({ trip_id: tripId, user_id: userId }).first('id')
  if (!mine) return null
  const { n } = await trx('trip_waitlist').where({ trip_id: tripId }).where('id', '<=', mine.id).count({ n: '*' }).first()
  return Number(n)
}
