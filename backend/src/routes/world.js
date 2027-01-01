import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { COUNTRIES } from '../lib/countries.js'
import { notFound } from '../lib/errors.js'
import { placesOf, whyNot } from '../services/worldplaces.js'
import { now } from '../lib/time.js'
import { limiter, parse } from '../middleware/http.js'
import { optionalAuth, requireActive, requireAuth } from '../middleware/auth.js'

// Yaluwo World. Trips, drivers and payments are in Sri Lanka only; people can vote for the country that should be next.
const r = Router()
async function votes(user) {
  const rows = await db('country_votes').groupBy('country').select('country').count({ n: '*' }).select(db.raw("count(*) filter (where role <> 'TRAVELLER') as partners"))
  const mine = user ? await db('country_votes').where({ user_id: user.id }).first('country', 'role') : null
  const list = rows.map((x) => ({ country: x.country, votes: Number(x.n), partners: Number(x.partners) })).sort((a, b) => b.votes - a.votes || a.country.localeCompare(b.country))
  return { total: list.reduce((s, x) => s + x.votes, 0), countries: list, mine: mine ? { country: mine.country, as: mine.role } : null }
}
r.get('/world/votes', optionalAuth, async (req, res) => res.json(await votes(req.user)))
r.put('/world/vote', requireAuth, requireActive, limiter(20, 60), async (req, res) => {
  const body = parse(z.object({ country: z.string().toUpperCase().refine((c) => COUNTRIES.has(c), 'Choose a country from the list'), as: z.enum(['TRAVELLER', 'DRIVER', 'GUIDE', 'HOST']).default('TRAVELLER') }), req.body)
  await db('country_votes').insert({ user_id: req.user.id, country: body.country, role: body.as, created_at: now() }).onConflict('user_id').merge()
  res.json(await votes(req.user))
})
r.delete('/world/vote', requireAuth, async (req, res) => {
  await db('country_votes').where({ user_id: req.user.id }).del()
  res.json(await votes(req.user))
})
// More places of one country, for its regions. null: not loaded yet, try again a little later.
r.get('/world/places/:cc', limiter(120), async (req, res) => {
  const cc = String(req.params.cc).toUpperCase()
  if (cc !== 'LK' && !COUNTRIES.has(cc)) throw notFound('This country')
  const places = await placesOf(cc)
  if (places) res.set('Cache-Control', 'public, max-age=3600')
  res.json(places ? { places } : { places, why: whyNot(cc) })
})
export default r
