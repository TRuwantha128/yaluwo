import { db } from '../db/knex.js'
import { now } from '../lib/time.js'
import { inCircle } from './circles.js'

// Universities whose own email addresses show that someone belongs there. An address in a part
// of the university counts too (for example @stu.cmb.ac.lk). To add one, add a line.
export const CAMPUSES = [
  ['colombo', 'University of Colombo', ['cmb.ac.lk']],
  ['peradeniya', 'University of Peradeniya', ['pdn.ac.lk']],
  ['jayewardenepura', 'University of Sri Jayewardenepura', ['sjp.ac.lk']],
  ['kelaniya', 'University of Kelaniya', ['kln.ac.lk']],
  ['moratuwa', 'University of Moratuwa', ['mrt.ac.lk', 'uom.lk']],
  ['jaffna', 'University of Jaffna', ['jfn.ac.lk']],
  ['ruhuna', 'University of Ruhuna', ['ruh.ac.lk']],
  ['eastern', 'Eastern University', ['esn.ac.lk']],
  ['south-eastern', 'South Eastern University', ['seu.ac.lk']],
  ['rajarata', 'Rajarata University', ['rjt.ac.lk']],
  ['sabaragamuwa', 'Sabaragamuwa University', ['sab.ac.lk']],
  ['wayamba', 'Wayamba University', ['wyb.ac.lk']],
  ['uva', 'Uva Wellassa University', ['uwu.ac.lk']],
  ['vpa', 'University of the Visual and Performing Arts', ['vpa.ac.lk']],
  ['gampaha', 'Gampaha Wickramarachchi University', ['gwu.ac.lk']],
  ['vavuniya', 'University of Vavuniya', ['vau.ac.lk']],
  ['open', 'Open University of Sri Lanka', ['ou.ac.lk']],
  ['kdu', 'Kotelawala Defence University', ['kdu.ac.lk']],
  ['sliit', 'SLIIT', ['sliit.lk']],
  ['nsbm', 'NSBM Green University', ['nsbm.ac.lk']],
  ['iit', 'Informatics Institute of Technology', ['iit.ac.lk']],
]
export const CAMPUS_MONTHS = 12
export const campusName = (id) => CAMPUSES.find(([c]) => c === id)?.[1] ?? null
export function campusOfEmail(email) {
  const host = String(email).toLowerCase().split('@')[1] ?? ''
  return CAMPUSES.find(([, , ends]) => ends.some((d) => host === d || host.endsWith(`.${d}`)))?.[0] ?? null
}
export async function campusOf(userId, trx = db) {
  if (!userId) return null
  return (await trx('campus_members').where({ user_id: userId }).where('until', '>', now()).first('campus'))?.campus ?? null
}
// A campus trip is for people of that university; everyone may see the others
// The same for a closed group (services/circles.js)
export const fitsCampus = async (trip, user, trx = db) => {
  if (!trip.campus && !trip.circle_id) return true
  if (!user) return false
  if (user.isAdmin) return true
  return trip.circle_id ? inCircle(trip.circle_id, user.id, trx) : (await campusOf(user.id, trx)) === trip.campus
}
export const onlyFor = (trip) => (trip.circle_id ? 'This trip is only for the people of one group. Ask them for the link of the group.' : `This trip is only for ${campusName(trip.campus)}. Confirm your university email first.`)
// For lists of people who hear about a trip
export const onlyCampus = ({ campus, circle_id }, column, trx = db) => (q) => {
  if (campus) q.whereIn(column, trx('campus_members').where({ campus }).where('until', '>', now()).select('user_id'))
  if (circle_id) q.whereIn(column, trx('circle_members').where({ circle_id }).select('user_id'))
}
