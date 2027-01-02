import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { env } from '../config/env.js'
import { limiter, parse, upload } from '../middleware/http.js'
import { requireActive, requireAuth } from '../middleware/auth.js'
import { bad, conflict, forbidden, notFound } from '../lib/errors.js'
import { maskContacts } from '../lib/mask.js'
import { randomToken } from '../lib/crypto.js'
import { checkSignature, signedLink } from '../services/files.js'
import { notifyMembers, tripByCode } from '../services/trips.js'

// The group's photos, and one page to share after the trip (the trip story)
const r = Router()
const PER_TRIP = 24
const PER_PERSON = 8
const WITH_PHOTOS = ['ONGOING', 'COMPLETED', 'CLOSED']
const DONE = ['COMPLETED', 'CLOSED']
const LIST = ['id', 'trip_id', 'user_id', 'width', 'height', 'day', 'caption', 'in_story', 'kept_out_by', 'created_at'] // never the image itself

async function insider(code, user) {
  const trip = await tripByCode(code)
  const member = await db('trip_members').where({ trip_id: trip.id, user_id: user.id, status: 'APPROVED' }).first()
  if (!member && !user.isAdmin) throw forbidden('Only people on this trip can do that.')
  return { trip, member, organiser: member?.role === 'ORGANISER' }
}
const lastDay = (trip) => Math.round((new Date(trip.end_date) - new Date(trip.start_date)) / 864e5) + 1
const plain = (text, field) => {
  if (text && maskContacts(text).found) throw bad('Please leave out phone numbers, emails and links.', { fields: { [field]: 'No contact details' } })
  return text || null
}
const inStory = (p) => p.in_story && !p.kept_out_by
const sendImage = (res, image, cache) => res.set({ 'Content-Type': 'image/jpeg', 'Cache-Control': cache, 'Cross-Origin-Resource-Policy': 'cross-origin' }).send(image)

async function album({ trip, organiser }, user) {
  const photos = await db('trip_photos as p').join('users as u', 'u.id', 'p.user_id').where({ 'p.trip_id': trip.id }).orderBy(['p.day', 'p.id']).select(...LIST.map((c) => `p.${c}`), 'u.full_name')
  const story = await db('trip_stories').where({ trip_id: trip.id }).first()
  const mine = photos.filter((p) => String(p.user_id) === String(user.id)).length
  return {
    open: WITH_PHOTOS.includes(trip.status), canShare: organiser && DONE.includes(trip.status), days: lastDay(trip),
    left: Math.max(0, Math.min(PER_TRIP - photos.length, PER_PERSON - mine)),
    photos: photos.map((p) => ({
      id: p.id, url: signedLink(`trip-photos/${p.id}`, 3600), w: p.width, h: p.height, day: p.day, caption: p.caption, by: p.full_name.split(' ')[0],
      mine: String(p.user_id) === String(user.id), inStory: inStory(p), keptOut: Boolean(p.kept_out_by), canRemove: organiser || user.isAdmin || String(p.user_id) === String(user.id),
    })),
    story: story ? { open: story.open, intro: story.intro, link: story.open ? `${env.appUrl}/story/${story.token}` : null } : null,
  }
}

r.get('/trips/:code/photos', requireAuth, async (req, res) => {
  res.json(await album(await insider(req.params.code, req.user), req.user))
})

r.post('/trips/:code/photos', requireAuth, requireActive, limiter(40, 60), upload.array('photos', PER_PERSON), async (req, res) => {
  const who = await insider(req.params.code, req.user)
  const { trip, member } = who
  if (!member) throw forbidden('Only people on this trip can do that.')
  if (!WITH_PHOTOS.includes(trip.status)) throw conflict('Photos open when the trip starts.')
  const body = parse(z.object({ day: z.coerce.number().int().min(1).max(lastDay(trip)).default(1), caption: z.string().trim().max(120).optional(), inStory: z.enum(['true', 'false']).default('false') }), req.body ?? {})
  if (!req.files?.length) throw bad('Please choose a photo.')
  const caption = plain(body.caption, 'caption')
  const { default: sharp } = await import('sharp')
  const images = []
  for (const f of req.files) {
    // Made again as a small JPEG: this drops the place, the phone model and anything else hidden in the file
    const made = await sharp(f.buffer, { limitInputPixels: 60_000_000 }).rotate().resize(1400, 1400, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 74, mozjpeg: true }).toBuffer({ resolveWithObject: true }).catch(() => null)
    if (!made) throw bad('This photo could not be read. Use a JPG, PNG or WebP photo.')
    images.push({ image: made.data, width: made.info.width, height: made.info.height })
  }
  await db.transaction(async (trx) => {
    await trx('trips').where({ id: trip.id }).forUpdate().first('id') // two people adding at once still keep to the limit
    const have = await trx('trip_photos').where({ trip_id: trip.id }).select('user_id')
    if (have.length + images.length > PER_TRIP) throw conflict(`A trip can keep ${PER_TRIP} photos. Remove one first.`)
    if (have.filter((p) => String(p.user_id) === String(req.user.id)).length + images.length > PER_PERSON) throw conflict(`Each person can add ${PER_PERSON} photos.`)
    await trx('trip_photos').insert(images.map((i, n) => ({ ...i, trip_id: trip.id, user_id: req.user.id, day: body.day, caption: n ? null : caption, in_story: body.inStory === 'true' })))
  })
  res.status(201).json(await album(who, req.user))
})

async function photoOf(id, user) {
  const { id: photoId } = parse(z.object({ id: z.coerce.number().int().positive() }), { id })
  const photo = await db('trip_photos as p').join('trips as t', 't.id', 'p.trip_id').where('p.id', photoId).select(...LIST.map((c) => `p.${c}`), 't.code').first()
  if (!photo) throw notFound('This photo')
  return { photo, who: await insider(photo.code, user) }
}
r.delete('/trip-photos/:id', requireAuth, async (req, res) => {
  const { photo, who } = await photoOf(req.params.id, req.user)
  if (!who.organiser && !req.user.isAdmin && String(photo.user_id) !== String(req.user.id)) throw forbidden('Only the person who added it or the organiser can remove it.')
  await db('trip_photos').where({ id: photo.id }).del()
  res.json(await album(who, req.user))
})
// Anyone in the group can keep a photo out of the story, without giving a reason.
// Only the same person can let it back in.
r.post('/trip-photos/:id/keep-out', requireAuth, async (req, res) => {
  const { out } = parse(z.object({ out: z.boolean() }), req.body)
  const { photo, who } = await photoOf(req.params.id, req.user)
  if (!who.member) throw forbidden('Only people on this trip can do that.')
  if (out) await db('trip_photos').where({ id: photo.id }).whereNull('kept_out_by').update({ kept_out_by: req.user.id })
  else if (photo.kept_out_by && String(photo.kept_out_by) !== String(req.user.id)) throw forbidden('Someone in the group wants this photo kept out.')
  else await db('trip_photos').where({ id: photo.id }).update({ kept_out_by: null })
  res.json(await album(who, req.user))
})
r.get('/files/trip-photos/:id', limiter(600), async (req, res) => {
  if (!/^\d+$/.test(req.params.id) || !checkSignature(`trip-photos/${req.params.id}`, req.query.exp, String(req.query.sig ?? ''))) throw forbidden('This link has expired.')
  const p = await db('trip_photos').where({ id: req.params.id }).first('image')
  if (!p) throw notFound('This photo')
  sendImage(res, p.image, 'private, max-age=3600')
})

// ---------- The story page ----------
r.put('/trips/:code/story', requireAuth, requireActive, limiter(30, 60), async (req, res) => {
  const body = parse(z.object({ open: z.boolean(), intro: z.string().trim().max(600).default('') }), req.body)
  const who = await insider(req.params.code, req.user)
  if (!who.organiser) throw forbidden('Only the organiser can do that.')
  if (!DONE.includes(who.trip.status)) throw conflict('The story opens when the trip is over.')
  const intro = plain(body.intro, 'intro')
  const old = await db('trip_stories').where({ trip_id: who.trip.id }).first()
  // Turned off and on again: a new link, so the old one stays closed
  const token = old?.open ? old.token : randomToken(18)
  await db('trip_stories').insert({ trip_id: who.trip.id, token, intro, open: body.open }).onConflict('trip_id').merge({ token, intro, open: body.open })
  if (!old && body.open) await notifyMembers(who.trip.id, { type: 'STORY', title: 'Your trip story is ready', body: who.trip.title, link: `/trips/${who.trip.code}#story` }, { except: req.user.id })
  res.json(await album(who, req.user))
})

async function openStory(token) {
  const story = await db('trip_stories').where({ token: String(token), open: true }).first()
  const trip = story && (await db('trips').where({ id: story.trip_id, hidden: false }).whereIn('status', DONE).first())
  if (!trip) throw notFound('This story')
  const photos = (await db('trip_photos').where({ trip_id: trip.id, in_story: true }).whereNull('kept_out_by').orderBy(['day', 'id']).select(...LIST))
  return { story, trip, photos }
}
// For "Use this route": the times and the places the group left out. Notes stay private, they may hold names.
const easyPlan = (v) => { const p = typeof v === 'string' ? JSON.parse(v) : v; return p ? { start: p.start, meals: p.meals, skip: p.skip } : null }
r.get('/story/:token', limiter(120), async (req, res) => {
  const { story, trip, photos } = await openStory(req.params.token)
  const people = await db('trip_members').where({ trip_id: trip.id, status: 'APPROVED' }).count('* as n').first()
  const ride = await db('bookings as b').join('vehicles as v', 'v.id', 'b.vehicle_id').leftJoin('vehicle_types as vt', 'vt.id', 'v.type_id').where({ 'b.trip_id': trip.id }).whereIn('b.status', ['ACCEPTED', 'COMPLETED']).first('vt.name_en as type')
  const legs = await db('trip_legs').where({ trip_id: trip.id }).orderBy('position')
  // No names, no money, no meeting point: only what the group chose to show
  res.set('Cache-Control', 'no-store').json({
    title: trip.title, country: trip.country, plan: easyPlan(trip.day_plan), intro: story.intro, startDate: trip.start_date, endDate: trip.end_date, people: Number(people.n), vehicle: ride?.type ?? null,
    km: Math.round(legs.reduce((n, l) => n + Number(l.km), 0)),
    stops: (await db('trip_stops').where({ trip_id: trip.id }).orderBy('position')).map((s) => ({ name: s.name, lat: Number(s.lat), lng: Number(s.lng), nights: s.nights, placeRef: s.place_ref })),
    photos: photos.map((p) => ({ id: p.id, url: `${env.apiUrl}/api/v1/story/${story.token}/photos/${p.id}.jpg`, w: p.width, h: p.height, day: p.day, caption: p.caption })),
  })
})
r.get('/story/:token/photos/:id.jpg', limiter(600), async (req, res) => {
  const { photos } = await openStory(req.params.token)
  const p = photos.find((x) => String(x.id) === req.params.id)
  if (!p) throw notFound('This photo')
  // Short, so a photo that is taken out is gone from other people's phones soon
  sendImage(res, (await db('trip_photos').where({ id: p.id }).first('image')).image, 'public, max-age=600')
})

export default r
