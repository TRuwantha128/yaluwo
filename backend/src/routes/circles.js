import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { limiter, parse } from '../middleware/http.js'
import { optionalAuth, requireActive, requireAuth } from '../middleware/auth.js'
import { conflict, forbidden, notFound } from '../lib/errors.js'
import { randomToken } from '../lib/crypto.js'
import { signedUrl } from '../services/files.js'
import { notify } from '../services/notify.js'
import { newCode } from '../services/trips.js'
import { endCircle, inCircle, leaveCircle } from '../services/circles.js'
import { clean } from './together.js'

// Groups of a company, school, club or family: /groups
export const KINDS = ['COMPANY', 'SCHOOL', 'CLUB', 'FAMILY']
const MOST_OWN = 5
const MOST_PEOPLE = 500
const r = Router()
const same = (a, b) => String(a) === String(b)
const count = async (id, trx = db) => Number((await trx('circle_members').where({ circle_id: id }).count({ n: '*' }).first()).n)

async function mine(req, { lead = false } = {}) {
  const c = await db('circles').where({ code: String(req.params.code).toUpperCase() }).first()
  if (!c || !(await inCircle(c.id, req.user.id))) throw notFound('This group')
  if (lead && !same(c.owner_id, req.user.id)) throw forbidden('Only the person who leads the group can do this.')
  return c
}
async function view(c, me) {
  const people = await db('circle_members as m').join('users as u', 'u.id', 'm.user_id').leftJoin('profiles as p', 'p.user_id', 'u.id').where({ 'm.circle_id': c.id, 'u.status': 'ACTIVE' }).orderBy('m.created_at').orderBy('u.id').select('u.id', 'u.full_name', 'u.id_verified_at', 'p.photo_key')
  return {
    code: c.code, kind: c.kind, name: c.name, lead: same(c.owner_id, me), joinKey: c.join_key,
    people: people.map((p) => ({ id: p.id, name: p.full_name.split(' ')[0], photo: signedUrl(p.photo_key, 3600), verified: Boolean(p.id_verified_at), lead: same(p.id, c.owner_id), me: same(p.id, me) })),
  }
}
const body = z.object({ name: z.string().trim().min(3, 'Give the group a name').max(60), kind: z.enum(KINDS) })

r.get('/circles', requireAuth, async (req, res) => {
  const rows = await db('circle_members as m').join('circles as c', 'c.id', 'm.circle_id').where('m.user_id', req.user.id).orderBy('c.name').select('c.*')
  res.json({ circles: await Promise.all(rows.map(async (c) => ({ code: c.code, kind: c.kind, name: c.name, lead: same(c.owner_id, req.user.id), people: await count(c.id) }))) })
})
r.post('/circles', requireAuth, requireActive, limiter(20, 60), async (req, res) => {
  const b = parse(body, req.body)
  clean(b.name, 'name')
  if (Number((await db('circles').where({ owner_id: req.user.id }).count({ n: '*' }).first()).n) >= MOST_OWN) throw conflict(`You can lead ${MOST_OWN} groups.`)
  const c = await db.transaction(async (trx) => {
    const [row] = await trx('circles').insert({ code: await newCode('circles', 'GR', trx), name: b.name, kind: b.kind, owner_id: req.user.id, join_key: randomToken(12) }).returning('*')
    const made = typeof row === 'object' ? row : await trx('circles').where({ id: row }).first()
    await trx('circle_members').insert({ circle_id: made.id, user_id: req.user.id })
    return made
  })
  res.status(201).json(await view(c, req.user.id))
})

// The link. Before somebody joins, it shows only the name and how many people are in it.
const byKey = async (key) => (/^[\w-]{8,40}$/.test(key) && (await db('circles').where({ join_key: key }).first())) || null
r.get('/circles/join/:key', limiter(60), optionalAuth, async (req, res) => {
  const c = await byKey(req.params.key)
  if (!c) throw notFound('This link')
  res.json({ name: c.name, kind: c.kind, people: await count(c.id), code: req.user && (await inCircle(c.id, req.user.id)) ? c.code : null })
})
r.post('/circles/join/:key', requireAuth, requireActive, limiter(30, 60), async (req, res) => {
  const c = await byKey(req.params.key)
  if (!c) throw notFound('This link')
  if (await db('blocks').where({ user_id: c.owner_id, blocked_user_id: req.user.id }).orWhere({ user_id: req.user.id, blocked_user_id: c.owner_id }).first()) throw forbidden('You cannot join this group.')
  if (!(await inCircle(c.id, req.user.id))) {
    if ((await count(c.id)) >= MOST_PEOPLE) throw conflict('This group is full.')
    await db('circle_members').insert({ circle_id: c.id, user_id: req.user.id }).onConflict(['circle_id', 'user_id']).ignore()
    await notify(c.owner_id, { type: 'CIRCLE', title: `${req.user.full_name.split(' ')[0]} joined the group ${c.name}`, link: `/groups/${c.code}` })
  }
  res.json({ code: c.code })
})

r.get('/circles/:code', requireAuth, async (req, res) => res.json(await view(await mine(req), req.user.id)))
r.put('/circles/:code', requireAuth, requireActive, limiter(40, 60), async (req, res) => {
  const b = parse(body, req.body)
  clean(b.name, 'name')
  const c = await mine(req, { lead: true })
  await db('circles').where({ id: c.id }).update({ name: b.name, kind: b.kind })
  res.json(await view({ ...c, ...b }, req.user.id))
})
const fresh = async (c) => { const join_key = randomToken(12); await db('circles').where({ id: c.id }).update({ join_key }); return { ...c, join_key } }
r.post('/circles/:code/new-link', requireAuth, requireActive, limiter(20, 60), async (req, res) => res.json(await view(await fresh(await mine(req, { lead: true })), req.user.id)))
// Taken out: the old link stops, so the person cannot walk in again
r.delete('/circles/:code/people/:id', requireAuth, requireActive, async (req, res) => {
  const { id } = parse(z.object({ id: z.coerce.number().int().positive() }), { id: req.params.id })
  const c = await mine(req, { lead: true })
  if (same(id, req.user.id)) throw conflict('Use "Leave the group" for yourself.')
  await leaveCircle(c, id)
  res.json(await view(await fresh(c), req.user.id))
})
r.post('/circles/:code/leave', requireAuth, async (req, res) => {
  const c = await mine(req)
  await db.transaction((trx) => leaveCircle(c, req.user.id, trx))
  res.json({ ok: true })
})
r.delete('/circles/:code', requireAuth, async (req, res) => {
  const c = await mine(req, { lead: true })
  await db.transaction((trx) => endCircle(c, trx))
  res.json({ ok: true })
})
export default r
