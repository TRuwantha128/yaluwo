import { db } from '../db/knex.js'
import { notify } from './notify.js'
import { randomToken } from '../lib/crypto.js'

// A circle is a closed group: a company, a school, a club or a family. Its trips are seen only by its own people.
export const circlesOf = async (userId, trx = db) => (userId ? trx('circle_members').where({ user_id: userId }).pluck('circle_id') : [])
export const inCircle = async (circleId, userId, trx = db) => Boolean(userId && (await trx('circle_members').where({ circle_id: circleId, user_id: userId }).first('user_id')))

// Somebody leaves, is taken out, or closes the account. A group without its leader goes to the person who is in it longest.
export async function leaveCircle(circle, userId, trx = db) {
  await trx('circle_members').where({ circle_id: circle.id, user_id: userId }).del()
  if (String(circle.owner_id) !== String(userId)) return
  const next = await trx('circle_members as c').join('users as u', 'u.id', 'c.user_id').where({ 'c.circle_id': circle.id, 'u.status': 'ACTIVE' }).orderBy('c.created_at').orderBy('c.user_id').first('c.user_id')
  if (!next) return endCircle(circle, trx)
  await trx('circles').where({ id: circle.id }).update({ owner_id: next.user_id })
  await notify(next.user_id, { type: 'CIRCLE', title: `You now lead the group ${circle.name}`, body: 'The person who led it left.', link: `/groups/${circle.code}` }, trx)
}
// The trips stay closed: from now on they open only with their own secret link
export async function endCircle(circle, trx = db) {
  for (const t of await trx('trips').where({ circle_id: circle.id }).select('id', 'join_key')) await trx('trips').where({ id: t.id }).update({ circle_id: null, private: true, join_key: t.join_key ?? randomToken(12) })
  await trx('circles').where({ id: circle.id }).del()
}
export async function leaveAllCircles(userId, trx = db) {
  for (const c of await trx('circles').whereIn('id', trx('circle_members').where({ user_id: userId }).select('circle_id'))) await leaveCircle(c, userId, trx)
}
