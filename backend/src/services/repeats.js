import { db } from '../db/knex.js'
import { addDays, colomboDate, now } from '../lib/time.js'
import { notify } from './notify.js'
import { setting } from './settings.js'
import { setStatus } from './trips.js'
import { campusOf } from './campus.js'
import { inCircle } from './circles.js'
import { mayHear } from './regular.js'
import { copyTrip } from '../routes/trips.js'

export const AHEAD = 28 // a trip opens four weeks before it starts: time to fill the seats, book and pay
export const STEP_DAYS = { WEEK: 7, TWO_WEEKS: 14, MONTH: 28 }

// The n-th date. A month later is the same day of the month, or its last day (31 January, 28 February).
export function repeatDate(first, every, n) {
  const day = String(first).slice(0, 10)
  if (every !== 'MONTH') return addDays(day, STEP_DAYS[every] * n)
  const [y, m, d] = day.split('-').map(Number)
  const last = new Date(Date.UTC(y, m + n, 0)).getUTCDate()
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10)
}

// May this person still publish this trip without a check by the team?
async function problem(user, trip, trx) {
  if (user.status !== 'ACTIVE') return 'the account is not active'
  if (!user.id_verified_at || (trip.gender_rule !== 'MIXED' && !user.gender_verified)) return 'the ID is not verified'
  if (trip.hidden) return 'Yaluwo took the trip off the Trip Board'
  if (trip.campus && (await campusOf(user.id, trx)) !== trip.campus) return 'the university email must be confirmed again'
  if (trip.circle_id && !(await inCircle(trip.circle_id, user.id, trx))) return 'you are not in the group any more'
  return null
}

// Opens the next trips of one repeat. Safe to run again: the count moves in the same step.
export async function runRepeat(id) {
  return db.transaction(async (trx) => {
    const r = await trx('trip_repeats').where({ id, active: true }).forUpdate().first()
    if (!r) return 0
    const trip = await trx('trips').where({ id: r.trip_id }).first()
    const user = await trx('users').where({ id: r.user_id }).first()
    const soonest = addDays(colomboDate(), (await setting('trips.min_days_ahead')) + 1)
    let { made } = r
    let opened = 0
    for (; made < r.times; made++) {
      const date = repeatDate(r.first_date, r.every, made)
      if (date > addDays(colomboDate(), AHEAD)) break
      if (date < soonest) continue // the server was off for a long time: this date is gone
      const why = await problem(user, trip, trx)
      if (why) {
        await trx('trip_repeats').where({ id }).update({ active: false, stopped: why })
        await notify(r.user_id, { type: 'REPEAT', title: `${trip.title} does not repeat any more`, body: `The reason: ${why}.`, link: `/trips/${trip.code}#repeat`, email: true }, trx)
        return opened
      }
      const code = await copyTrip(trx, user, trip, date, { repeat_id: r.id })
      const fresh = await trx('trips').where({ code }).first()
      await setStatus(fresh, 'OPEN', { actorId: user.id, trx, text: fresh.private ? 'The private trip is open. Send its link to your group.' : 'The trip is live on the Trip Board.', extra: { submitted_at: now(), published_at: now() } })
      await notify(r.user_id, { type: 'REPEAT', title: `Your next trip is open: ${trip.title}`, body: `It starts on ${date}. You can change or cancel it like every trip.`, link: `/trips/${code}` }, trx)
      await notify(await mayHear(r, fresh, trx), { type: 'REPEAT', title: `New date: ${trip.title}`, body: `It starts on ${date}. Ask for your seat.`, link: `/trips/${code}` }, trx)
      opened++
    }
    await trx('trip_repeats').where({ id }).update({ made, active: made < r.times })
    return opened
  })
}

export async function repeatJob() {
  let n = 0
  for (const id of await db('trip_repeats').where({ active: true }).pluck('id')) n += await runRepeat(id)
  return n
}
