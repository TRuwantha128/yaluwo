import { Router } from 'express'
import fs from 'node:fs'
import { db } from '../db/knex.js'
import { env } from '../config/env.js'
import { notFound, forbidden } from '../lib/errors.js'
import { limiter } from '../middleware/http.js'
import { allSettings, activeRateCard, vehicleRates, lookups } from '../services/settings.js'
import { checkSignature, filePath } from '../services/files.js'
import { phoneCodeNeeded } from './auth.js'



const r = Router()

// Active settings, rate card and lists for the website (no secrets, no bank details)
r.get('/config', async (_req, res) => {
  const map = await allSettings()
  const values = {}
  for (const [key, s] of map) if (s.group !== 'money_safety') values[key] = s.value
  const card = await activeRateCard('VEHICLE')
  const rates = card ? await vehicleRates(card.id) : []
  const lists = {}
  for (const list of ['TRIP_TAG', 'LANGUAGE', 'REPORT_REASON', 'CANCEL_REASON', 'VEHICLE_PHOTO_ANGLE', 'BANK']) lists[list] = await lookups(list)
  const pages = await db('content_pages').whereNotNull('published_at').where({ language: 'en' }).select('slug', 'title', 'version', 'must_accept').orderBy('version', 'desc')
  const latest = {}
  for (const p of pages) latest[p.slug] ??= p
  res.json({
    settings: values,
    rateCard: card && {
      id: card.id,
      version: card.version,
      vehicles: rates.filter((x) => x.active).map((x) => ({
        typeId: x.vehicle_type_id, code: x.code, name: x.name_en, maxPassengers: x.max_passengers,
        ratePerKm: x.rate_per_km, dayMinimum: x.day_minimum, dailyRate: x.daily_rate, dailyKm: x.daily_km,
        driverAllowance: x.driver_allowance, emptyReturnPct: x.empty_return_pct,
      })),
    },
    lists,
    legal: Object.values(latest),
    payments: { mode: env.payhere.mode },
    signup: { emailCode: true, phoneCode: phoneCodeNeeded(), demoCodes: env.demoCodes },
    routes: { google: Boolean(env.googleServerKey), roads: Boolean(env.googleServerKey || env.osrmUrl) },
    assistant: env.canAsk,
    environment: env.isProd ? 'live' : env.isTest ? 'test' : 'local',
  })
})

r.get('/legal/:slug', async (req, res) => {
  const page = await db('content_pages').where({ slug: req.params.slug, language: 'en' }).whereNotNull('published_at').orderBy('version', 'desc').first()
  if (!page) throw notFound('This page')
  res.json({ slug: page.slug, title: page.title, version: page.version, body: page.body, publishedAt: page.published_at })
})

// Private files through signed links that expire after 5 minutes
r.get(/^\/files\/(.+)$/, async (req, res) => {
  const key = req.params[0]
  if (!checkSignature(key, req.query.exp, req.query.sig)) throw forbidden('This link has expired.')
  const full = filePath(key)
  if (!fs.existsSync(full)) throw notFound('This file')
  res.set('Cache-Control', 'private, max-age=300')
  res.set('X-Content-Type-Options', 'nosniff')
  res.sendFile(full)
})

// The picture WhatsApp and Facebook show for a trip: its own cover, or the first place on the route
r.get('/trips/:code/share.jpg', limiter(120), async (req, res) => {
  const trip = await db('trips').where({ code: String(req.params.code).toUpperCase(), hidden: false, private: false, campus: null, circle_id: null }).whereIn('status', ['OPEN', 'FULL', 'BOOKING', 'PAYMENT_DUE', 'CONFIRMED', 'ONGOING', 'COMPLETED', 'CLOSED']).first()
  if (!trip) throw notFound('This trip')
  let source = trip.cover_key && fs.existsSync(filePath(trip.cover_key)) ? filePath(trip.cover_key) : null
  if (!source) {
    const stops = await db('trip_stops').where({ trip_id: trip.id }).orderBy('position')
    for (const id of [...stops.slice(1), stops[0]].map((s) => s?.place_ref).filter((x) => /^[a-z0-9-]{2,60}$/.test(x ?? ''))) {
      const photo = await fetch(`${env.appUrl}/media/destinations/${id}/1.webp`, { signal: AbortSignal.timeout(5000) }).catch(() => null)
      if (photo?.ok && photo.headers.get('content-type')?.startsWith('image/')) { source = Buffer.from(await photo.arrayBuffer()); break }
    }
  }
  if (!source) return res.redirect(302, `${env.appUrl}/brand/og-image.jpg`)
  const { default: sharp } = await import('sharp')
  res.set({ 'Cache-Control': 'public, max-age=3600', 'Content-Type': 'image/jpeg', 'Cross-Origin-Resource-Policy': 'cross-origin' }).send(await sharp(source).resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 82 }).toBuffer())
})

// Which version is running, and the last table file it applied (the code is public on GitHub)
r.get('/health', async (_req, res) => {
  const { rows } = await db.raw('select max(name) as name from knex_migrations')
  res.set('Cache-Control', 'no-store').json({ ok: true, version: (process.env.RENDER_GIT_COMMIT ?? '').slice(0, 7) || null, tables: rows[0].name })
})

export default r
