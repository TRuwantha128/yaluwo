import { Router } from 'express'
import { z } from 'zod'
import { PARTNER_ONLY_HERE, isLocalPhone } from '../lib/countries.js'
import { db } from '../db/knex.js'
import { limiter, parse, upload } from '../middleware/http.js'
import { hasStepUp, requireAuth } from '../middleware/auth.js'
import { bad, conflict, needStepUp, notFound } from '../lib/errors.js'
import { closeAccount, exportFor } from '../services/privacy.js'
import { sendEmail } from '../services/messages.js'
import { encrypt, lookupHash, mask } from '../lib/crypto.js'
import { parseNic, ageOn } from '../lib/nic.js'
import { addHours, colomboDate, now } from '../lib/time.js'
import { setting } from '../services/settings.js'
import { saveUpload, signedUrl } from '../services/files.js'
import { notify, adminIds, pingAdmins } from '../services/notify.js'
import { maskContacts } from '../lib/mask.js'
import { publicSelf } from './auth.js'
import { memberBalance } from '../services/trips.js'
import { fmt } from '../services/money.js'
import { env } from '../config/env.js'
import { queueCheck } from '../services/identity.js'

const r = Router()
r.use(requireAuth)

const QUIZ = {
  budget: ['SAVER', 'MID', 'COMFORT'],
  pace: ['SLOW', 'BALANCED', 'PACKED'],
  food: ['ANYTHING', 'VEGETARIAN', 'VEGAN', 'HALAL'],
  smoking: ['NO', 'OUTSIDE_OK', 'YES'],
  drinking: ['NO', 'SOMETIMES', 'YES'],
  wake_time: ['EARLY', 'NORMAL', 'LATE'],
}

r.get('/', async (req, res) => {
  const profile = await db('profiles').where({ user_id: req.user.id }).first()
  const prefs = await db('preferences').where({ user_id: req.user.id }).first()
  const contact = await db('emergency_contacts').where({ user_id: req.user.id }).first()
  const verifications = await db('verifications').where({ user_id: req.user.id }).whereNot('status', 'REPLACED').orderBy('id', 'desc')
  // Pages changed since the person last accepted them
  const latest = await db('content_pages').where({ language: 'en', must_accept: true }).whereNotNull('published_at').select('slug', 'title', 'version').orderBy('version', 'desc')
  const consents = await db('consents').where({ user_id: req.user.id })
  const seen = new Set()
  const mustAccept = []
  for (const p of latest) {
    if (seen.has(p.slug)) continue
    seen.add(p.slug)
    if (!consents.some((c) => c.page === p.slug && c.version >= p.version)) mustAccept.push(p)
  }
  res.json({
    user: publicSelf(req.user),
    profile: {
      photo: signedUrl(profile?.photo_key, 3600),
      bio: profile?.bio ?? '',
      languages: profile?.languages ? (typeof profile.languages === 'string' ? JSON.parse(profile.languages) : profile.languages) : [],
      rating: profile?.avg_rating,
      reviews: profile?.review_count ?? 0,
      tripsCompleted: profile?.trips_completed ?? 0,
      badges: profile?.badges ? (typeof profile.badges === 'string' ? JSON.parse(profile.badges) : profile.badges) : [],
    },
    interests: (typeof prefs?.interests === 'string' ? JSON.parse(prefs.interests) : prefs?.interests) ?? [],
    preferences: prefs && Object.keys(QUIZ).some((k) => prefs[k]) ? Object.fromEntries(Object.keys(QUIZ).map((k) => [k, prefs[k]])) : null,
    emergencyContact: contact ? { name: contact.name, phone: contact.phone, relationship: contact.relationship, email: contact.email } : null,
    verifications: verifications.map(shapeVerification),
    mustAccept,
  })
})

// A traveller who is also a licensed guide adds the guide desk to the same account
r.post('/guide', async (req, res) => {
  if (req.user.isAdmin) throw conflict('Staff accounts cannot be guides.')
  if (req.user.status !== 'ACTIVE') throw conflict('Your account is being reviewed. Contact support.')
  if (!isLocalPhone(req.user.phone)) throw conflict(PARTNER_ONLY_HERE)
  await db('user_roles').insert({ user_id: req.user.id, role: 'GUIDE' }).onConflict(['user_id', 'role']).ignore()
  res.status(201).json({ ok: true })
})

const shapeVerification = (v) => ({
  id: v.id,
  type: v.type,
  status: v.status,
  reason: v.reason,
  number: v.number_enc ? '••••' : null,
  expiresOn: v.expires_on,
  submittedAt: v.created_at,
  checking: v.status === 'PENDING' && ['QUEUED', 'RUNNING'].includes(v.auto_status),
  auto: v.auto_result,
  vehicleId: v.vehicle_id,
})

r.put('/', async (req, res) => {
  const body = parse(z.object({ bio: z.string().max(600).optional(), languages: z.array(z.string().max(30)).max(10).optional() }), req.body)
  if (body.bio && maskContacts(body.bio).found) throw bad('Please remove phone numbers, emails and links from your bio.')
  await db('profiles').where({ user_id: req.user.id }).update({ ...(body.bio !== undefined && { bio: body.bio }), ...(body.languages && { languages: JSON.stringify(body.languages) }), updated_at: now() })
  res.json({ ok: true })
})

r.post('/photo', upload.single('photo'), async (req, res) => {
  const f = await saveUpload(req.file, { kind: 'image', folder: 'profile' })
  await db('profiles').where({ user_id: req.user.id }).update({ photo_key: f.key, updated_at: now() })
  res.json({ photo: signedUrl(f.key, 3600) })
})

// The 6-question travel-style quiz that powers the match %
r.put('/preferences', async (req, res) => {
  const shape = Object.fromEntries(Object.entries(QUIZ).map(([k, v]) => [k, z.enum(v)]))
  const body = parse(z.object(shape), req.body)
  await db('preferences').insert({ user_id: req.user.id, ...body }).onConflict('user_id').merge({ ...body, updated_at: now() })
  res.json({ ok: true })
})

// What they like to do on a trip: the same words that trips use
r.put('/interests', async (req, res) => {
  const { interests } = parse(z.object({ interests: z.array(z.string().max(60)).max(6, 'Choose up to 6') }), req.body)
  const known = await db('lookup_values').where({ list: 'TRIP_TAG', active: true }).pluck('label_en')
  const mine = JSON.stringify([...new Set(interests)].filter((x) => known.includes(x)))
  await db('preferences').insert({ user_id: req.user.id, interests: mine }).onConflict('user_id').merge({ interests: mine, updated_at: now() })
  res.json({ ok: true })
})

r.put('/emergency-contact', async (req, res) => {
  const body = parse(z.object({ name: z.string().trim().min(2).max(120), phone: z.string().trim().min(9).max(20), relationship: z.string().max(40).nullish(), email: z.union([z.literal(''), z.string().trim().toLowerCase().email('Enter a full email address').max(190)]).nullish() }), req.body)
  const email = body.email || null
  if (email && email === req.user.email) throw bad('Choose another person, not yourself.', { fields: { email: 'This is your own email' } })
  const old = await db('emergency_contacts').where({ user_id: req.user.id }).first()
  await db.transaction(async (trx) => {
    await trx('emergency_contacts').where({ user_id: req.user.id }).del()
    await trx('emergency_contacts').insert({ user_id: req.user.id, ...body, email, email_told_at: email && old?.email === email ? old.email_told_at : null })
  })
  res.json({ ok: true })
})

r.post('/consents', async (req, res) => {
  const body = parse(z.object({ pages: z.array(z.object({ slug: z.string(), version: z.number().int() })) }), req.body)
  for (const p of body.pages) await db('consents').insert({ user_id: req.user.id, page: p.slug, version: p.version, ip: req.ip, accepted_at: now() })
  res.json({ ok: true })
})

// ---------- ID verification (section 3) ----------
// NIC (or passport), a driving licence, or a police clearance. Files: front, back, selfie.
r.post(
  '/verifications',
  limiter(12, 60),
  upload.fields(['front', 'back', 'selfie', 'left', 'right'].map((name) => ({ name, maxCount: 1 }))),
  async (req, res) => {
    const body = parse(
      z.object({
        type: z.enum(['NIC', 'PASSPORT', 'LICENCE', 'POLICE']),
        number: z.string().trim().min(5).max(30),
        expiresOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        licenceClasses: z.string().max(60).optional(),
        country: z.string().max(2).optional(),
        source: z.enum(['camera', 'upload']).default('upload'), // photos taken live in the app, or files
        faceConsent: z.enum(['true', 'false']).default('false').transform((x) => x === 'true'),
      }),
      req.body,
    )
    const files = req.files ?? {}
    const need = { NIC: ['front', 'back', 'selfie'], PASSPORT: ['front', 'selfie'], LICENCE: ['front', 'back'], POLICE: ['front'] }[body.type]
    for (const f of need) if (!files[f]?.[0]) throw bad(`Add the ${f === 'selfie' ? 'live selfie' : `${f} photo`}.`, { fields: { [f]: 'Needed' } })

    const details = { entered: { classes: body.licenceClasses, country: body.country }, checks: [] }
    let number = body.number.toUpperCase().replace(/\s/g, '')
    if (body.type === 'NIC') {
      const nic = parseNic(number)
      if (!nic.valid) throw bad(nic.reason, { fields: { number: 'Check the number' } })
      number = nic.number
      // The birth date and gender are encoded in the NIC: compare with what was entered
      details.checks.push({ name: 'NIC format', ok: true, note: `${nic.format === 'OLD' ? 'Old' : 'New'} card` })
      details.checks.push({ name: 'Birth date matches', ok: nic.birthDate === req.user.date_of_birth, note: `NIC says ${nic.birthDate}, profile says ${req.user.date_of_birth}` })
      details.checks.push({ name: 'Gender matches', ok: nic.gender === req.user.gender, note: `NIC says ${nic.gender.toLowerCase()}` })
      details.nic = { birthDate: nic.birthDate, gender: nic.gender }
      const minAge = await setting('accounts.min_age')
      details.checks.push({ name: `Age ${minAge}+`, ok: ageOn(nic.birthDate, colomboDate()) >= minAge })
    }
    if (body.type === 'LICENCE' && body.expiresOn) {
      details.checks.push({ name: 'Licence not expired', ok: body.expiresOn > colomboDate(), note: `Expires ${body.expiresOn}` })
    }
    // One NIC (or licence, passport) can belong to one account only
    const hash = lookupHash(`${body.type}:${number}`)
    const dup = await db('verifications').where({ number_hash: hash }).whereNot({ user_id: req.user.id }).whereIn('status', ['PENDING', 'APPROVED']).first()
    if (dup) throw conflict('This ID number is already linked to another account. Contact support if this is a mistake.')
    // The automatic face check runs only with the person's separate consent; otherwise staff compare by eye
    const isId = body.type === 'NIC' || body.type === 'PASSPORT'
    const auto = isId && body.faceConsent && env.identityCheck
    if (auto) details.fromCamera = body.source === 'camera'
    else if (isId) details.checks.push({ name: 'Face matches the ID photo', ok: null, note: body.faceConsent ? 'The automatic check is off: compare by eye' : 'The person chose no automatic face check: compare by eye' })

    const keys = {}
    for (const f of ['front', 'back', 'selfie', 'left', 'right']) {
      if (files[f]?.[0]) keys[f] = (await saveUpload(files[f][0], { kind: ['front', 'back'].includes(f) ? 'document' : 'image', folder: `id/${req.user.id}` })).key
    }
    const hours = await setting('accounts.verification_hours')
    const id = await db.transaction(async (trx) => {
      await trx('verifications').where({ user_id: req.user.id, type: body.type }).whereIn('status', ['PENDING', 'RESUBMIT', 'REJECTED']).update({ status: 'REPLACED' })
      const [vid] = await trx('verifications').insert({
        user_id: req.user.id, type: body.type, number_enc: encrypt(number), number_hash: hash, file_keys: JSON.stringify(keys),
        details: JSON.stringify(details), expires_on: body.expiresOn ?? null, due_at: addHours(now(), hours), auto_status: auto ? 'QUEUED' : null,
      })
      if (isId && body.faceConsent) await trx('consents').insert({ user_id: req.user.id, page: 'face-check', version: 1, ip: req.ip, accepted_at: now() })
      return vid
    })
    if (auto) {
      // Runs in the background; the page shows the result as soon as it is there
      if (!env.isTest) queueCheck(id)
      return res.status(201).json({ id, status: 'PENDING', checking: true, masked: mask(number), message: 'Checking your ID now.' })
    }
    await notify(await adminIds(db, 'VERIFICATION'), { type: 'VERIFICATION_SUBMITTED', title: `New ${body.type.toLowerCase()} to check`, link: `/admin/verifications/${id}` })
    pingAdmins('verifications')
    res.status(201).json({ id, status: 'PENDING', masked: mask(number), message: `We'll check it within ${hours} hours.` })
  },
)

// ---------- Your data (workflow section 23) ----------
r.get('/export', limiter(5, 60), async (req, res) => {
  res.set('Content-Disposition', 'attachment; filename="yaluwo-my-data.json"')
  res.json(await exportFor(req.user.id))
})

r.post('/close-account', limiter(5, 60), async (req, res) => {
  if (!hasStepUp(req)) throw needStepUp()
  if (req.user.isAdmin) throw conflict('Staff and owner accounts are closed by the owner.')
  if (req.user.status !== 'ACTIVE') throw conflict('Your account is being reviewed. Contact support.')
  await closeAccount(req.user.id)
  await sendEmail(req.user.email, 'Your Yaluwo account is closed', 'Your account and personal details were removed. Payment records are kept without your name because the law requires it. Your ID photos are deleted automatically later, as the privacy notice explains.')
  res.json({ closed: true })
})

// ---------- My trips and what to do next ----------
r.get('/trips', async (req, res) => {
  const rows = await db('trip_members as m').join('trips as t', 't.id', 'm.trip_id').where('m.user_id', req.user.id)
    .whereNotIn('m.status', ['REJECTED'])
    .select('t.*', 'm.status as member_status', 'm.role as member_role', 'm.id as member_id', 'm.share_amount', 'm.fee_amount', 'm.expires_at as request_expires_at')
    .orderBy('t.start_date', 'asc')
  const out = []
  for (const t of rows) {
    const stops = await db('trip_stops').where({ trip_id: t.id }).orderBy('position')
    const members = await db('trip_members').where({ trip_id: t.id, status: 'APPROVED' }).count({ n: '*' }).first()
    let next = null
    const isOrganiser = t.member_role === 'ORGANISER'
    if (t.member_status === 'APPROVED') {
      if (t.status === 'DRAFT' && isOrganiser) next = { text: 'Finish and submit your trip', link: `/trips/${t.code}/edit` }
      if (t.status === 'PAYMENT_DUE') {
        const { balance } = await memberBalance({ id: t.member_id, share_amount: t.share_amount, fee_amount: t.fee_amount })
        if (balance > 0) next = { text: `Pay ${fmt(balance)} for ${t.title} by ${new Date(t.payment_due_at).toLocaleString('en-GB', { timeZone: 'Asia/Colombo', dateStyle: 'medium', timeStyle: 'short' })}`, link: `/trips/${t.code}#pay`, urgent: true, dueAt: t.payment_due_at }
      }
      if (isOrganiser && t.status === 'OPEN') {
        const pending = await db('trip_members').where({ trip_id: t.id, status: 'REQUESTED' }).count({ n: '*' }).first()
        if (pending.n > 0) next = { text: `${pending.n} join ${pending.n === 1 ? 'request' : 'requests'} to answer`, link: `/trips/${t.code}#requests`, urgent: true }
      }
      if (isOrganiser && t.status === 'BOOKING') next = { text: 'Book transport, then ask the group to pay', link: `/trips/${t.code}#booking` }
      if (t.status === 'COMPLETED') next = { text: 'Rate your trip companions and driver', link: `/trips/${t.code}#review` }
    }
    if (t.member_status === 'REQUESTED') next = { text: 'Waiting for the organiser to answer your request', link: `/trips/${t.code}` }
    out.push({
      code: t.code, title: t.title, status: t.status, startDate: t.start_date, endDate: t.end_date, seats: t.seats, members: Number(members.n),
      role: t.member_role, memberStatus: t.member_status, route: stops.map((s) => s.name), cover: signedUrl(t.cover_key, 3600), next,
    })
  }
  res.json({ trips: out })
})

r.get('/payments', async (req, res) => {
  const rows = await db('payments as p').leftJoin('trips as t', 't.id', 'p.trip_id').where('p.user_id', req.user.id).whereNot('p.status', 'CANCELLED')
    .select('p.*', 't.title', 't.code').orderBy('p.id', 'desc')
  const refunds = await db('refunds').where({ user_id: req.user.id }).orderBy('id', 'desc')
  const invoices = await db('invoices').where({ party_id: req.user.id, type: 'RECEIPT' })
  res.json({
    payments: rows.map((p) => ({
      id: p.id, orderId: p.order_id, trip: p.title, tripCode: p.code, purpose: p.purpose, channel: p.channel, amount: p.amount, status: p.status,
      paidAt: p.paid_at, refunded: p.refunded_amount, receipt: invoices.find((i) => i.payment_id === p.id)?.number ?? null,
    })),
    refunds: refunds.map((x) => ({ id: x.id, amount: x.amount, reason: x.reason, status: x.status, method: x.method, createdAt: x.created_at, processedAt: x.processed_at })),
  })
})

// ---------- Notifications ----------
r.get('/notifications', async (req, res) => {
  const rows = await db('notifications').where({ user_id: req.user.id }).orderBy('id', 'desc').limit(50)
  const unread = await db('notifications').where({ user_id: req.user.id }).whereNull('read_at').count({ n: '*' }).first()
  res.json({ unread: Number(unread.n), items: rows.map((n) => ({ id: n.id, type: n.type, title: n.title, body: n.body, link: n.link, read: Boolean(n.read_at), createdAt: n.created_at })) })
})

r.post('/notifications/read', async (req, res) => {
  const body = parse(z.object({ ids: z.array(z.number()).optional() }), req.body)
  const q = db('notifications').where({ user_id: req.user.id }).whereNull('read_at')
  if (body.ids?.length) q.whereIn('id', body.ids)
  await q.update({ read_at: now() })
  res.json({ ok: true })
})

// ---------- Blocking ----------
r.post('/blocks/:userId', async (req, res) => {
  const other = await db('users').where({ id: req.params.userId }).first()
  if (!other || other.id === req.user.id) throw notFound('This person')
  await db('blocks').insert({ user_id: req.user.id, blocked_user_id: other.id }).onConflict(['user_id', 'blocked_user_id']).ignore()
  res.json({ blocked: true })
})
r.delete('/blocks/:userId', async (req, res) => {
  await db('blocks').where({ user_id: req.user.id, blocked_user_id: req.params.userId }).del()
  res.json({ blocked: false })
})

export default r
