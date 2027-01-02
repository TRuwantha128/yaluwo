import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db/knex.js'
import { limiter, parse } from '../middleware/http.js'
import { optionalAuth, requireActive, requireAuth, requirePermission, requireVerified } from '../middleware/auth.js'
import { bad, conflict, forbidden, notFound } from '../lib/errors.js'
import { hasContactDetails } from '../lib/mask.js'
import { now } from '../lib/time.js'
import { adminIds, notify } from '../services/notify.js'
import { audit, auditFrom } from '../services/audit.js'
import { WORD, WORDS, wrongWith } from '../services/words.js'

// "Translate Yaluwo": people add a language, write its texts and check each other. See HANDOVER.md.
const r = Router()
const same = (a, b) => String(a) === String(b)
// Codes of languages have two or three letters. One that has no code gets x- and a short name.
const codeOf = z.string().regex(/^([a-z]{2,3}(-[A-Z][a-z]{3})?|x-[a-z]{2,8})$/, 'Choose a language')
const AGREE = { on: 2, new: 1 } // how many others must say "good" before a text is used

async function language(code) {
  const l = await db('languages').where({ code: String(code) }).first()
  if (!l) throw notFound('This language')
  return l
}
const trusted = async (user, code) => Boolean(user && ((user.isAdmin && (user.isOwner || user.permissions.includes('SUPPORT'))) || (await db('language_leads').where({ lang: code, user_id: user.id }).first('user_id'))))

r.get('/languages', async (_req, res) => {
  const list = await db('languages').orderBy('created_at').orderBy('name_en')
  const live = await db('translations').where({ state: 'LIVE' }).groupBy('lang').select('lang').count({ n: '*' })
  const wait = await db('translations').where({ state: 'WAIT' }).groupBy('lang').select('lang').count({ n: '*' })
  const people = await db('translations').whereNot({ state: 'NO' }).groupBy('lang').select('lang').countDistinct({ n: 'user_id' })
  const of = (rows, code) => Number(rows.find((x) => x.lang === code)?.n ?? 0)
  res.json({ total: WORDS.length, languages: list.map((l) => ({ code: l.code, name: l.name, nameEn: l.name_en, rtl: l.rtl, on: l.on, builtIn: l.built_in, done: l.built_in ? WORDS.length : of(live, l.code), improved: of(live, l.code), waiting: of(wait, l.code), people: of(people, l.code) })) })
})

// The texts themselves, for the website. A language that is not switched on can be looked at too: nothing in it is secret.
const kept = new Map()
r.get('/languages/:code/words', async (req, res) => {
  const l = await language(req.params.code)
  const { n, at } = await db('translations').where({ lang: l.code, state: 'LIVE' }).count({ n: '*' }).max({ at: 'changed_at' }).first()
  const v = `${n}-${at ? new Date(at).getTime() : 0}`
  if (kept.get(l.code)?.v !== v) {
    const rows = await db('translations').where({ lang: l.code, state: 'LIVE' }).select('word', 'text')
    kept.set(l.code, { v, words: Object.fromEntries(rows.filter((x) => WORD.has(x.word)).map((x) => [WORD.get(x.word).text, x.text])) })
  }
  res.set('Cache-Control', 'public, max-age=60')
  res.json({ code: l.code, name: l.name, rtl: l.rtl, on: l.on, ...kept.get(l.code) })
})

r.post('/languages', requireAuth, requireActive, requireVerified, limiter(10, 60), async (req, res) => {
  const b = parse(z.object({ code: codeOf, name: z.string().trim().min(2, 'Write the name of the language').max(40), nameEn: z.string().trim().min(2, 'Write the name in English').max(40), rtl: z.boolean().default(false) }), req.body)
  if (b.code === 'en') throw conflict('English is the language that everybody translates from.')
  if (hasContactDetails(`${b.name} ${b.nameEn}`) || /[<>{}\d]/.test(b.name + b.nameEn)) throw bad('Write only the name of the language.', { fields: { name: 'Only the name' } })
  if (await db('languages').where({ code: b.code }).orWhereRaw('lower(name_en) = ?', [b.nameEn.toLowerCase()]).first()) throw conflict('This language is on the list already.')
  const mine = await db('languages').where({ created_by: req.user.id, on: false }).count({ n: '*' }).first()
  if (Number(mine.n) >= 2) throw conflict('You have two new languages already. Finish one of them first.')
  await db('languages').insert({ code: b.code, name: b.name, name_en: b.nameEn, rtl: b.rtl, created_by: req.user.id })
  await notify(await adminIds(db, 'SUPPORT'), { type: 'LANGUAGE', title: `New language: ${b.nameEn}`, body: 'Somebody began to translate Yaluwo.', link: '/admin/languages' })
  res.status(201).json({ code: b.code })
})

// Cards to work on. write: texts that nobody finished. check: texts of other people that wait.
r.get('/languages/:code/cards', optionalAuth, limiter(240), async (req, res) => {
  const q = parse(z.object({ kind: z.enum(['write', 'check']), q: z.string().trim().max(80).default(''), skip: z.string().max(400).default('') }), req.query)
  const l = await language(req.params.code)
  const me = req.user?.id ?? 0
  const skip = new Set(q.skip.split(','))
  const lead = await trusted(req.user, l.code)
  if (q.kind === 'check') {
    const rows = await db('translations as t').where({ 't.lang': l.code, 't.state': 'WAIT' }).whereNot('t.user_id', me).whereNotExists(db('translation_votes as v').whereRaw('v.translation_id = t.id').where('v.user_id', me)).orderBy('t.id').limit(300)
      .select('t.*', db('translation_votes as g').whereRaw('g.translation_id = t.id and g.good').count().as('good'))
    // Careful texts first for the people who may decide them; for the others they come last
    const cards = rows.filter((t) => WORD.has(t.word) && !skip.has(String(t.id))).map((t) => ({ id: t.id, word: t.word, text: WORD.get(t.word).text, careful: WORD.get(t.word).careful, answer: t.text, good: Number(t.good) }))
    cards.sort((a, b) => (lead ? b.careful - a.careful : a.careful - b.careful))
    return res.json({ lead, left: cards.length, cards: cards.slice(0, 10) })
  }
  const live = Object.fromEntries((await db('translations').where({ lang: l.code, state: 'LIVE' }).select('word', 'text')).map((x) => [x.word, x.text]))
  const own = Object.fromEntries((await db('translations').where({ lang: l.code, user_id: me }).select('word', 'text', 'state')).map((x) => [x.word, x]))
  const waits = new Set(await db('translations').where({ lang: l.code, state: 'WAIT' }).pluck('word'))
  const want = q.q.toLowerCase()
  const list = WORDS.filter((w) => !skip.has(w.id) && (want ? w.text.toLowerCase().includes(want) || live[w.id]?.toLowerCase().includes(want) : !live[w.id] && !own[w.id] && !waits.has(w.id)))
  res.json({ lead, left: list.length, cards: list.slice(0, 10).map((w) => ({ word: w.id, text: w.text, careful: w.careful, live: live[w.id] ?? null, mine: own[w.id]?.text ?? null, state: own[w.id]?.state ?? null })) })
})

// Is the text good enough to be on the website? One live text for each place.
async function settle(id, trx) {
  const t = await trx('translations as t').join('languages as l', 'l.code', 't.lang').where('t.id', id).first('t.*', 'l.on')
  const votes = await trx('translation_votes').where({ translation_id: id })
  const leads = (await trx('language_leads').where({ lang: t.lang }).pluck('user_id')).map(String)
  const staff = (await trx('user_roles').where({ role: 'ADMIN' }).pluck('user_id')).map(String)
  const counts = (x) => leads.includes(String(x)) || staff.includes(String(x))
  const good = votes.filter((v) => v.good).length
  const no = votes.length - good
  const boss = votes.filter((v) => counts(v.user_id)).at(-1)
  let state = 'WAIT'
  if (boss) state = boss.good ? 'LIVE' : 'NO'
  else if (no >= 2 && no > good) state = 'NO'
  else if (counts(t.user_id)) state = 'LIVE'
  else if (!WORD.get(t.word)?.careful && good >= (t.on ? AGREE.on : AGREE.new) && good > no) state = 'LIVE'
  if (state === t.state) return state
  if (state === 'LIVE') await trx('translations').where({ lang: t.lang, word: t.word, state: 'LIVE' }).update({ state: 'OLD', changed_at: now() })
  await trx('translations').where({ id }).update({ state, changed_at: now() })
  // The last good one comes back when the new one turns out to be wrong
  if (t.state === 'LIVE' && state !== 'LIVE') await lastGood(t, trx)
  return state
}
async function lastGood(t, trx) {
  const old = await trx('translations').where({ lang: t.lang, word: t.word, state: 'OLD' }).orderBy('changed_at', 'desc').first('id')
  if (old) await trx('translations').where({ id: old.id }).update({ state: 'LIVE', changed_at: now() })
}

r.post('/languages/:code/texts', requireAuth, requireActive, limiter(900, 60), async (req, res) => {
  const b = parse(z.object({ word: z.string().max(12), text: z.string().trim().min(1, 'Write the text').max(3000) }), req.body)
  const l = await language(req.params.code)
  const word = WORD.get(b.word)
  if (!word) throw notFound('This text')
  const text = b.text.normalize('NFC')
  const wrong = wrongWith(word, text) ?? (hasContactDetails(text) && !hasContactDetails(word.text) ? 'Please leave out phone numbers, emails and links.' : null)
  if (wrong) throw bad(wrong, { fields: { text: wrong } })
  const state = await db.transaction(async (trx) => {
    const old = await trx('translations').where({ lang: l.code, word: word.id, user_id: req.user.id }).forUpdate().first()
    if (old?.text === text) return old.state
    // A changed text starts again: nobody has checked these words yet
    if (old) { await trx('translation_votes').where({ translation_id: old.id }).del(); await trx('translations').where({ id: old.id }).update({ text, state: 'WAIT', changed_at: now() }); if (old.state === 'LIVE') await lastGood(old, trx) }
    const id = old?.id ?? (await trx('translations').insert({ lang: l.code, word: word.id, text, user_id: req.user.id }))[0]
    return settle(id, trx)
  })
  res.status(201).json({ state })
})
r.post('/languages/texts/:id/vote', requireAuth, requireActive, requireVerified, limiter(900, 60), async (req, res) => {
  const { id, good } = parse(z.object({ id: z.coerce.number().int().positive(), good: z.boolean() }), { ...req.body, id: req.params.id })
  const state = await db.transaction(async (trx) => {
    const t = await trx('translations').where({ id }).whereIn('state', ['WAIT', 'LIVE']).forUpdate().first()
    if (!t) throw notFound('This text')
    if (same(t.user_id, req.user.id)) throw conflict('Another person must check your text.')
    await trx('translation_votes').insert({ translation_id: id, user_id: req.user.id, good }).onConflict(['translation_id', 'user_id']).merge()
    return settle(id, trx)
  })
  res.json({ state })
})
r.get('/languages/:code/people', async (req, res) => {
  const l = await language(req.params.code)
  const rows = await db('translations as t').join('users as u', 'u.id', 't.user_id').where({ 't.lang': l.code, 't.state': 'LIVE', 'u.status': 'ACTIVE' }).groupBy('u.id', 'u.full_name').orderBy('n', 'desc').limit(12).select('u.full_name').count({ n: '*' })
  res.json({ people: rows.map((x) => ({ name: x.full_name.split(' ')[0], n: Number(x.n) })) })
})

/* The team ----------------------------------------------------------------- */
export const adminLanguages = Router()
const team = requirePermission('SUPPORT')
const leadsOf = async (code) => (await db('language_leads as l').join('users as u', 'u.id', 'l.user_id').where('l.lang', code).select('u.id', 'u.full_name')).map((u) => ({ id: u.id, name: u.full_name }))
adminLanguages.get('/languages', team, async (_req, res) => {
  const list = await db('languages').orderBy('name_en')
  res.json({ leads: Object.fromEntries(await Promise.all(list.map(async (l) => [l.code, await leadsOf(l.code)]))) })
})
adminLanguages.put('/languages/:code', team, async (req, res) => {
  const b = parse(z.object({ on: z.boolean() }), req.body)
  const l = await language(req.params.code)
  if (l.built_in && !b.on) throw conflict('This language belongs to the website and stays on.')
  await db('languages').where({ code: l.code }).update({ on: b.on })
  await audit({ ...auditFrom(req), action: b.on ? 'LANGUAGE_ON' : 'LANGUAGE_OFF', targetType: 'LANGUAGE', targetId: l.code })
  if (b.on && !l.on) await notify(await db('translations').where({ lang: l.code }).whereNot({ state: 'NO' }).distinct('user_id').pluck('user_id'), { type: 'LANGUAGE', title: `${l.name} is now on Yaluwo`, body: 'Thank you for your work.', link: '/translate' })
  res.json({ on: b.on })
})
adminLanguages.post('/languages/:code/leads', team, async (req, res) => {
  const { email } = parse(z.object({ email: z.string().trim().toLowerCase().email('Enter a valid email address') }), req.body)
  const l = await language(req.params.code)
  const u = await db('users').where({ email, status: 'ACTIVE' }).first()
  if (!u?.id_verified_at) throw bad('There is no account with this email and a checked ID.', { fields: { email: 'No checked account' } })
  await db('language_leads').insert({ lang: l.code, user_id: u.id }).onConflict(['lang', 'user_id']).ignore()
  await audit({ ...auditFrom(req), action: 'LANGUAGE_LEAD_ADDED', targetType: 'USER', targetId: u.id, details: { lang: l.code } })
  await notify(u.id, { type: 'LANGUAGE', title: `You are now trusted for ${l.name_en}`, body: 'You can decide about safety and money texts.', link: `/translate/${l.code}` })
  res.status(201).json({ leads: await leadsOf(l.code) })
})
adminLanguages.delete('/languages/:code/leads/:id', team, async (req, res) => {
  const { id } = parse(z.object({ id: z.coerce.number().int().positive() }), { id: req.params.id })
  await db('language_leads').where({ lang: req.params.code, user_id: id }).del()
  await audit({ ...auditFrom(req), action: 'LANGUAGE_LEAD_REMOVED', targetType: 'USER', targetId: id, details: { lang: req.params.code } })
  res.json({ leads: await leadsOf(req.params.code) })
})
// A language that is only a joke: everything in it goes
adminLanguages.delete('/languages/:code', team, async (req, res) => {
  const l = await language(req.params.code)
  if (l.built_in || l.on) throw conflict('Switch the language off first.')
  await db('languages').where({ code: l.code }).del()
  await audit({ ...auditFrom(req), action: 'LANGUAGE_REMOVED', targetType: 'LANGUAGE', targetId: l.code, details: { name: l.name_en } })
  res.json({ ok: true })
})
export default r
