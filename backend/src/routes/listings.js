import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { parse, upload } from '../middleware/http.js'
import { requireActive, requireAuth, requireRole } from '../middleware/auth.js'
import { bad, conflict, forbidden, notFound } from '../lib/errors.js'
import { maskContacts } from '../lib/mask.js'
import { encrypt, lookupHash } from '../lib/crypto.js'
import { addHours, colomboDate, now } from '../lib/time.js'
import { setting } from '../services/settings.js'
import { saveUpload, signedUrl } from '../services/files.js'
import { adminIds, notify, pingAdmins } from '../services/notify.js'
import { KINDS, KIND_ROLE, shapeItem } from '../services/listings.js'

// What hotels, restaurants, guides and activity providers sell (workflow sections 10 and 11)
const r = Router()
const partner = [requireAuth, requireRole('SUPPLIER', 'GUIDE', 'ACTIVITY')]
const MIN_PHOTOS = 3
const json = (v, d) => (v == null ? d : typeof v === 'string' ? JSON.parse(v) : v)

const schema = z.object({
  kind: z.enum(['STAY', 'FOOD', 'GUIDE', 'ACTIVITY', 'MAKER']),
  name: z.string().trim().min(3, 'Give it a name').max(120),
  description: z.string().trim().min(20, 'Write a few sentences').max(2000),
  placeName: z.string().trim().min(2).max(120),
  lat: z.coerce.number().min(5.5).max(10.2),
  lng: z.coerce.number().min(79.3).max(82.2),
  details: z.object({
    guideType: z.enum(['NATIONAL', 'CHAUFFEUR', 'AREA', 'SITE']).optional(),
    languages: z.array(z.string().max(30)).max(10).optional(),
    years: z.coerce.number().int().min(0).max(60).optional(),
    skills: z.array(z.string().max(30)).max(10).optional(),
    drives: z.boolean().optional(),
    tags: z.array(z.string().max(30)).max(12).optional(),
    bring: z.string().max(300).optional(),
    minutes: z.coerce.number().int().min(10).max(2000).optional(),
  }).default({}),
})
const itemSchema = z.object({
  id: z.coerce.number().int().optional(),
  name: z.string().trim().min(2, 'Name each item').max(120),
  description: z.string().max(500).optional().default(''),
  unit: z.enum(['NIGHT', 'PERSON', 'GROUP', 'DAY']),
  price: z.coerce.number().min(100, 'The price looks too low').max(5_000_000),
  capacity: z.coerce.number().int().min(1).max(500),
  quantity: z.coerce.number().int().min(1).max(500),
  active: z.boolean().default(true),
})

async function mine(req) {
  const l = await db('listings').where({ id: req.params.id, owner_id: req.user.id }).first()
  if (!l) throw notFound('This listing')
  return l
}
async function shape(l) {
  const items = await db('listing_items').where({ listing_id: l.id }).orderBy('id')
  const days = await db('availability').where({ owner_type: 'LISTING', owner_id: l.id }).where('date', '>=', colomboDate()).orderBy('date')
  return { id: l.id, kind: l.kind, name: l.name, description: l.description, placeName: l.place_name, lat: Number(l.lat), lng: Number(l.lng), details: json(l.details, {}), status: l.status, rejectReason: l.reject_reason, licenceExpires: l.licence_expires, rating: l.avg_rating, reviews: l.review_count, photos: json(l.photo_keys, []).map((k) => ({ key: k, url: signedUrl(k, 3600) })), items: items.map(shapeItem), closed: days.map((d) => d.date) }
}

r.get('/listings', ...partner, async (req, res) => {
  const rows = await db('listings').where({ owner_id: req.user.id }).orderBy('id')
  res.json({ listings: await Promise.all(rows.map(shape)), minPhotos: MIN_PHOTOS, kinds: Object.keys(KINDS).filter((k) => req.user.roles.includes(KIND_ROLE[k])), units: KINDS })
})

function check(body, user) {
  if (!user.roles.includes(KIND_ROLE[body.kind])) throw forbidden('Your account type cannot add this kind of listing.')
  if (maskContacts(`${body.name} ${body.description}`).found) throw bad('Please remove phone numbers, emails and links. Guests book through Yaluwo.', { fields: { description: 'No contact details' } })
  if (body.kind === 'GUIDE' && !body.details.guideType) throw bad('Choose your guide type.', { fields: { guideType: 'Needed' } })
}
const columns = (b) => ({ kind: b.kind, name: b.name, description: b.description, place_name: b.placeName, lat: b.lat, lng: b.lng, details: JSON.stringify(b.details), updated_at: now() })

r.post('/listings', ...partner, requireActive, async (req, res) => {
  const body = parse(schema, req.body)
  check(body, req.user)
  const [id] = await db('listings').insert({ ...columns(body), owner_id: req.user.id, photo_keys: '[]' })
  res.status(201).json({ listing: await shape(await db('listings').where({ id }).first()) })
})

r.put('/listings/:id', ...partner, requireActive, async (req, res) => {
  const l = await mine(req)
  const body = parse(schema, { ...req.body, kind: l.kind })
  check(body, req.user)
  // What travellers rely on is checked again when it changes
  const moved = l.name !== body.name || Number(l.lat).toFixed(4) !== body.lat.toFixed(4) || Number(l.lng).toFixed(4) !== body.lng.toFixed(4) || json(l.details, {}).guideType !== body.details.guideType
  await db('listings').where({ id: l.id }).update({ ...columns(body), ...(moved && ['APPROVED', 'PAUSED'].includes(l.status) && { status: 'DRAFT', reject_reason: 'The name, place or guide type changed. Send it for checking again.' }) })
  res.json({ listing: await shape(await db('listings').where({ id: l.id }).first()) })
})

r.put('/listings/:id/items', ...partner, requireActive, async (req, res) => {
  const l = await mine(req)
  const { items } = parse(z.object({ items: z.array(itemSchema).min(1, 'Add at least one item').max(40) }), req.body)
  if (items.some((i) => !KINDS[l.kind].includes(i.unit))) throw bad('That price type does not fit this listing.')
  await db.transaction(async (trx) => {
    const old = await trx('listing_items').where({ listing_id: l.id })
    for (const i of items) {
      const row = { name: i.name, description: i.description, unit: i.unit, price: i.price, capacity: i.capacity, quantity: i.quantity, active: i.active, updated_at: now() }
      if (i.id && old.some((o) => o.id === i.id)) await trx('listing_items').where({ id: i.id }).update(row)
      else await trx('listing_items').insert({ ...row, listing_id: l.id })
    }
    // Removed items are switched off, never deleted: old bookings point to them
    const kept = items.map((i) => i.id).filter(Boolean)
    for (const o of old) if (!kept.includes(o.id)) await trx('listing_items').where({ id: o.id }).update({ active: false })
  })
  res.json({ listing: await shape(l) })
})

r.post('/listings/:id/photos', ...partner, requireActive, upload.array('photos', 8), async (req, res) => {
  const l = await mine(req)
  const keys = json(l.photo_keys, [])
  if (!req.files?.length) throw bad('Choose at least one photo.')
  if (keys.length + req.files.length > 15) throw bad('At most 15 photos.')
  for (const f of req.files) keys.push((await saveUpload(f, { kind: 'image', folder: `listings/${l.id}` })).key)
  await db('listings').where({ id: l.id }).update({ photo_keys: JSON.stringify(keys) })
  // New photos on a live listing are looked at before the next booking season: tell the team
  if (l.status === 'APPROVED') await notify(await adminIds(db, 'VERIFICATION'), { type: 'LISTING_PHOTOS', title: `New photos: ${l.name}`, link: `/listings/${l.id}` })
  res.json({ listing: await shape(await db('listings').where({ id: l.id }).first()) })
})
r.post('/listings/:id/photos/remove', ...partner, async (req, res) => {
  const l = await mine(req)
  const keys = json(l.photo_keys, []).filter((k) => k !== req.body?.key)
  if (l.status === 'APPROVED' && keys.length < MIN_PHOTOS) throw conflict(`Keep at least ${MIN_PHOTOS} photos.`)
  await db('listings').where({ id: l.id }).update({ photo_keys: JSON.stringify(keys) })
  res.json({ listing: await shape(await db('listings').where({ id: l.id }).first()) })
})

r.put('/listings/:id/closed', ...partner, async (req, res) => {
  const l = await mine(req)
  const { date, closed } = parse(z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), closed: z.boolean() }), req.body)
  if (closed) await db('availability').insert({ owner_type: 'LISTING', owner_id: l.id, date, status: 'BLOCKED' }).onConflict(['owner_type', 'owner_id', 'date']).ignore()
  else await db('availability').where({ owner_type: 'LISTING', owner_id: l.id, date }).del()
  res.json({ listing: await shape(l) })
})

r.post('/listings/:id/pause', ...partner, async (req, res) => {
  const l = await mine(req)
  const { paused } = parse(z.object({ paused: z.boolean() }), req.body)
  if (!['APPROVED', 'PAUSED'].includes(l.status)) throw conflict('Only an approved listing can be paused.')
  await db('listings').where({ id: l.id }).update({ status: paused ? 'PAUSED' : 'APPROVED' })
  res.json({ listing: await shape(await db('listings').where({ id: l.id }).first()) })
})

// Business registration, or the SLTDA licence for guides, then a person checks everything
r.post('/listings/:id/submit', ...partner, requireActive, upload.fields([{ name: 'document', maxCount: 1 }, { name: 'permit', maxCount: 1 }]), async (req, res) => {
  const l = await mine(req)
  if (!['DRAFT', 'REJECTED'].includes(l.status)) throw conflict('This listing is already sent or live.')
  if (!req.user.id_verified_at) throw forbidden('Verify your own ID first.')
  const guide = l.kind === 'GUIDE'
  const body = parse(z.object({ number: z.string().trim().min(3, guide ? 'Your SLTDA licence number' : 'The registration number').max(40), expiresOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'The expiry date').optional() }), req.body)
  if (guide && !body.expiresOn) throw bad('Enter the expiry date of your SLTDA licence.', { fields: { expiresOn: 'Needed' } })
  if (body.expiresOn && body.expiresOn <= colomboDate()) throw bad('This licence has expired.', { fields: { expiresOn: 'Expired' } })
  if (!req.files?.document?.[0]) throw bad(guide ? 'Add a photo of your SLTDA licence.' : 'Add the business registration.', { fields: { document: 'Needed' } })
  if (json(l.photo_keys, []).length < MIN_PHOTOS) throw bad(`Add at least ${MIN_PHOTOS} photos first.`)
  if (!(await db('listing_items').where({ listing_id: l.id, active: true }).first())) throw bad('Add at least one thing to book, with a price.')
  const keys = { document: (await saveUpload(req.files.document[0], { kind: 'document', folder: `listings/${l.id}/docs` })).key }
  if (req.files.permit?.[0]) keys.permit = (await saveUpload(req.files.permit[0], { kind: 'document', folder: `listings/${l.id}/docs` })).key
  const type = guide ? 'SLTDA' : 'BUSINESS'
  const maker = l.kind === 'MAKER' // small family hosts often have no company: a letter of the Grama Niladhari is enough
  const hash = lookupHash(`${type}:${body.number}`)
  const other = await db('verifications').where({ number_hash: hash }).whereNot({ user_id: req.user.id }).whereIn('status', ['PENDING', 'APPROVED']).first()
  await db.transaction(async (trx) => {
    await trx('verifications').where({ listing_id: l.id }).whereIn('status', ['PENDING', 'REJECTED', 'RESUBMIT', 'APPROVED']).update({ status: 'REPLACED' })
    await trx('verifications').insert({ user_id: req.user.id, type, listing_id: l.id, number_enc: encrypt(body.number), number_hash: hash, file_keys: JSON.stringify(keys), expires_on: body.expiresOn ?? null, details: JSON.stringify({ checks: [{ name: 'Number not used by another partner', ok: !other }, { name: guide ? 'Licence matches the SLTDA list' : maker ? 'Registration, or the letter of the Grama Niladhari, matches the name' : 'Registration matches the business name', ok: null, note: 'Check by eye' }] }), due_at: addHours(now(), await setting('accounts.verification_hours')) })
    await trx('listings').where({ id: l.id }).update({ status: 'PENDING', reject_reason: null })
  })
  await notify(await adminIds(db, 'VERIFICATION'), { type: 'LISTING_REVIEW', title: `Listing to check: ${l.name}`, link: '/admin/verifications' })
  pingAdmins('verifications')
  res.json({ listing: await shape(await db('listings').where({ id: l.id }).first()) })
})

export default r
