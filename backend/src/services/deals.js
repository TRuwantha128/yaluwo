import { db } from '../db/knex.js'
import { notify } from './notify.js'
import { addDays, colomboDate } from '../lib/time.js'
import { setting } from './settings.js'

// An empty van deal: a driver goes home without passengers and sells that road for less.
// Taking one makes an ordinary trip, so joining, paying, refunds and payouts are the usual ones.
export const firstDealDay = async () => addDays(colomboDate(), await setting('trips.min_days_ahead'))

// The deal this trip was made from, while the driver still stands by it
export const dealOf = (trip, trx = db) => (trip.deal_id ? trx('van_deals').where({ id: trip.deal_id, trip_id: trip.id, status: 'TAKEN' }).first() : null)

// The van is promised to a group that took a deal on one of these days
export const promised = (vehicleId, trip, trx = db) => trx('van_deals').where({ vehicle_id: vehicleId, status: 'TAKEN' }).whereNot('trip_id', trip.id).where('date', '>=', trip.start_date).where('date', '<=', trip.end_date).first()

// The van got a job on these days: an open deal in the middle of it cannot stay.
// A deal on the last day can: it starts where the job ends.
export async function dropOpenDeals(vehicleId, trip, bookingId, trx = db) {
  const open = await trx('van_deals').where({ vehicle_id: vehicleId, status: 'OPEN' }).where('date', '>=', trip.start_date).where('date', '<=', trip.end_date)
  for (const d of open) await trx('van_deals').where({ id: d.id }).update(d.date === trip.end_date && d.date !== trip.start_date ? { source_booking_id: bookingId } : { status: 'WITHDRAWN' })
}

// The group gave up: the seats are for sale again, if there is still time
export async function reopenDeal(trip, trx = db) {
  const deal = await dealOf(trip, trx)
  if (!deal) return
  const open = deal.date >= (await firstDealDay())
  await trx('van_deals').where({ id: deal.id }).update({ status: open ? 'OPEN' : 'WITHDRAWN', trip_id: null })
  if (open) await notify(deal.driver_id, { type: 'DEAL', title: `Your empty van is for sale again: ${deal.from_name} to ${deal.to_name}`, body: 'The group cancelled.', link: '/partner/empty' }, trx)
}

// The job that would leave the van there is gone. An open deal goes with it. If a group already counts
// on the van, the driver decides: he can still come, or he says no and they hear it.
export async function jobGone(bookingIds, trx = db) {
  const deals = await trx('van_deals').whereIn('source_booking_id', bookingIds).whereIn('status', ['OPEN', 'TAKEN'])
  for (const d of deals) {
    await trx('van_deals').where({ id: d.id }).update({ source_booking_id: null, ...(d.status === 'OPEN' && { status: 'WITHDRAWN' }) })
    await notify(d.driver_id, { type: 'DEAL', title: d.status === 'OPEN' ? `Your empty van deal ended: ${d.from_name} to ${d.to_name}` : `A group still counts on your van: ${d.from_name} to ${d.to_name}`, body: d.status === 'OPEN' ? 'The job before it was cancelled.' : 'The job before it was cancelled. If you cannot come, take the deal back now.', link: '/partner/empty', email: d.status === 'TAKEN' }, trx)
  }
}

// The driver cannot drive it after all. A group that took it keeps its trip, at the normal price.
export async function pullDeal(deal, trx = db, { quiet = false } = {}) {
  await trx('van_deals').where({ id: deal.id }).update({ status: 'WITHDRAWN' })
  await trx('driver_offers').where({ trip_id: deal.trip_id, vehicle_id: deal.vehicle_id, status: 'OPEN' }).update({ status: 'WITHDRAWN' })
  const trip = deal.trip_id && await trx('trips').where({ id: deal.trip_id }).first()
  if (!trip) return
  const fee = await setting('fees.booking_fee_pct')
  await trx('trips').where({ id: trip.id }).update({ price_estimate: Math.round((Number(deal.normal_price) * (100 + fee)) / trip.seats) / 100 })
  if (!quiet) await notify(trip.organiser_id, { type: 'DEAL', title: `The empty van for ${trip.title} is gone`, body: 'The driver cannot come. Your trip stays open, and you can book another driver at the normal price.', link: `/trips/${trip.code}`, email: true }, trx)
}
