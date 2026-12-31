import { db } from '../db/knex.js'
import { now } from '../lib/time.js'
import { notify } from './notify.js'

export const VERIFICATION_LABEL = { NIC: 'ID', PASSPORT: 'passport', LICENCE: 'driving licence', POLICE: 'police clearance', VEHICLE: 'vehicle', BANK: 'bank account', BUSINESS: 'listing', SLTDA: 'guide profile' }
const linkFor = (type) => (type === 'BANK' ? '/partner/earnings' : type === 'VEHICLE' ? '/partner/vehicles' : ['BUSINESS', 'SLTDA'].includes(type) ? '/partner/listings' : '/verify')

// Everything that happens when a document is approved, by a person or by the automatic check
export async function approveVerification(v, { trx = db, reviewerId, note = null }) {
  const details = v.details ? (typeof v.details === 'string' ? JSON.parse(v.details) : v.details) : {}
  await trx('verifications').where({ id: v.id }).update({ status: 'APPROVED', reviewed_by: reviewerId, reviewed_at: now(), reason: note })
  if (v.type === 'NIC' || v.type === 'PASSPORT') {
    // Gender and birth date from the verified NIC are used for women-only trips and the age rule
    const update = { id_verified_at: now(), gender_verified: true }
    if (details.nic) Object.assign(update, { gender: details.nic.gender, date_of_birth: details.nic.birthDate })
    await trx('users').where({ id: v.user_id }).update(update)
  }
  if (v.type === 'VEHICLE') {
    await trx('vehicles').where({ id: v.vehicle_id }).update({ status: 'APPROVED', reject_reason: null, photos_verified_at: now() })
    await trx('vehicle_photos').where({ vehicle_id: v.vehicle_id }).update({ verified: true })
  }
  if (v.type === 'BANK') await trx('bank_accounts').where({ id: details.bankAccountId }).update({ status: 'VERIFIED', verified_by: reviewerId })
  if (v.listing_id) await trx('listings').where({ id: v.listing_id }).update({ status: 'APPROVED', reject_reason: null, licence_expires: v.expires_on ?? null, updated_at: now() })
  await notify(v.user_id, { type: 'VERIFICATION_APPROVED', title: `Your ${VERIFICATION_LABEL[v.type]} is verified`, link: linkFor(v.type), email: true }, trx)
}

export async function refuseVerification(v, { trx = db, reviewerId, status, reason }) {
  const details = v.details ? (typeof v.details === 'string' ? JSON.parse(v.details) : v.details) : {}
  await trx('verifications').where({ id: v.id }).update({ status, reviewed_by: reviewerId, reviewed_at: now(), reason })
  if (v.type === 'VEHICLE') await trx('vehicles').where({ id: v.vehicle_id }).update({ status: 'REJECTED', reject_reason: reason })
  if (v.type === 'BANK') await trx('bank_accounts').where({ id: details.bankAccountId }).update({ status: 'REJECTED', reason })
  if (v.listing_id) await trx('listings').where({ id: v.listing_id }).update({ status: 'REJECTED', reject_reason: reason, updated_at: now() })
  await notify(v.user_id, {
    type: `VERIFICATION_${status}`,
    title: status === 'RESUBMIT' ? `Please send a clearer photo of your ${VERIFICATION_LABEL[v.type]}` : `Your ${VERIFICATION_LABEL[v.type]} was not accepted`,
    body: reason, link: linkFor(v.type), email: true,
  }, trx)
}
