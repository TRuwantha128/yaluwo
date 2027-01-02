// Translate Yaluwo: who may write, who decides, and what may never reach the website
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { call, createOwner, db, ok, register, resetDb, verifyNic } from './helpers.js'
import { WORDS, wrongWith } from '../src/services/words.js'

const p = []
let admin
const plain = WORDS.filter((w) => !w.careful && !/[{\d]/.test(w.text) && w.text.length > 8)
const careful = WORDS.find((w) => w.careful && /SOS/.test(w.text) && !/[{\d]/.test(w.text))
const write = (who, code, word, text) => call('post', `/languages/${code}/texts`, who.token).send({ word: word.id, text })
const vote = (who, id, good = true) => call('post', `/languages/texts/${id}/vote`, who.token).send({ good })
const words = async (code) => ok(await call('get', `/languages/${code}/words`)).words
const idOf = async (code, word, who) => (await db('translations').where({ lang: code, word: word.id, user_id: who.user.id }).first()).id
before(async () => {
  await resetDb()
  admin = await createOwner()
  for (const [i, n] of ['Anna Petit', 'Bruno Petit', 'Carla Petit', 'Dora Petit'].entries()) {
    p.push(await register({ name: n, email: `t${i}@example.lk`, phone: `071700060${i}` }))
    if (i < 3) await verifyNic(p[i], `1995569${String(i + 1).padStart(5, '0')}`, admin)
  }
})
after(() => db.destroy())

test('the rules for one text', () => {
  const w = { text: 'Call {0} on 119 and pay Rs 100,000 to {1}' }
  assert.match(wrongWith(w, 'Appelle {0} au 119'), /Keep \{0\} \{1\}/)
  assert.match(wrongWith(w, '{1} {0} 911 100,000'), /numbers/)
  assert.equal(wrongWith(w, '{1}: appelez {0} au 119, 100.000 Rs'), null)
  assert.match(wrongWith({ text: 'Hello' }, 'Salut {0}'), /leave out/)
  assert.match(wrongWith({ text: 'Hello' }, 'www.bad.example'), /links/)
  assert.equal(new Set(WORDS.map((x) => x.id)).size, WORDS.length, 'every id is used once')
})
test('a new language: only by people with a checked ID, and each one once', async () => {
  const fr = { code: 'fr', name: 'Français', nameEn: 'French', rtl: false }
  assert.equal((await call('post', '/languages', p[3].token).send(fr)).status, 403)
  ok(await call('post', '/languages', p[0].token).send(fr), 201)
  assert.equal((await call('post', '/languages', p[1].token).send(fr)).status, 409)
  assert.equal((await call('post', '/languages', p[1].token).send({ ...fr, code: 'x-french', name: 'x1' })).status, 400)
  ok(await call('post', '/languages', p[1].token).send({ code: 'x-vedda', name: 'Vedda', nameEn: 'Vedda' }), 201)
  const list = ok(await call('get', '/languages')).languages
  assert.deepEqual(list.filter((l) => !l.builtIn).map((l) => [l.code, l.on, l.done]), [['fr', false, 0], ['x-vedda', false, 0]])
})
test('one person writes, another says good; nobody can say good to himself', async () => {
  const [a, b] = plain
  assert.equal(ok(await write(p[3], 'fr', a, 'Texte un'), 201).state, 'WAIT')
  const id = await idOf('fr', a, p[3])
  assert.equal((await vote(p[3], id)).status, 403, 'no checked ID')
  ok(await write(p[0], 'fr', b, 'Texte deux'), 201)
  assert.equal((await vote(p[0], await idOf('fr', b, p[0]))).status, 409)
  const cards = ok(await call('get', '/languages/fr/cards?kind=check', p[0].token))
  assert.deepEqual(cards.cards.map((c) => c.answer), ['Texte un'])
  assert.equal(ok(await vote(p[0], id)).state, 'LIVE')
  assert.deepEqual(await words('fr'), { [a.text]: 'Texte un' })
  const left = ok(await call('get', `/languages/fr/cards?kind=write`, p[1].token))
  assert.ok(!left.cards.some((c) => [a.id, b.id].includes(c.word)))
  // Changed words must be checked again
  assert.equal(ok(await write(p[3], 'fr', a, 'Autre chose'), 201).state, 'WAIT')
  assert.deepEqual(await words('fr'), {})
})
test('safety and money: only a trusted person lets it through', async () => {
  ok(await write(p[0], 'fr', careful, 'Bouton SOS'), 201)
  const id = await idOf('fr', careful, p[0])
  for (const x of [p[1], p[2]]) assert.equal(ok(await vote(x, id)).state, 'WAIT')
  assert.equal((await call('post', '/admin/languages/fr/leads', p[1].token).send({ email: 't1@example.lk' })).status, 403)
  assert.equal((await call('post', '/admin/languages/fr/leads', admin.token).send({ email: 't3@example.lk' })).status, 400, 'no checked ID')
  ok(await call('post', '/admin/languages/fr/leads', admin.token).send({ email: 't1@example.lk' }), 201)
  assert.equal(ok(await vote(p[1], id)).state, 'LIVE')
  assert.equal((await words('fr'))[careful.text], 'Bouton SOS')
})
test('two people say wrong: it goes, and the last good one comes back', async () => {
  await db('language_leads').del()
  const w = plain[5]
  ok(await write(p[0], 'fr', w, 'Bon'), 201)
  ok(await vote(p[1], await idOf('fr', w, p[0])))
  ok(await write(p[3], 'fr', w, 'Mauvais'), 201)
  const id = await idOf('fr', w, p[3])
  assert.equal(ok(await vote(p[2], id)).state, 'LIVE')
  assert.equal((await words('fr'))[w.text], 'Mauvais')
  ok(await vote(p[2], id, false))
  assert.equal(ok(await vote(p[1], id, false)).state, 'NO')
  assert.equal((await words('fr'))[w.text], 'Bon')
})
test('the team switches a language on; then two people must agree; German can be made better', async () => {
  assert.equal((await call('put', '/admin/languages/fr', p[0].token).send({ on: true })).status, 403)
  ok(await call('put', '/admin/languages/fr', admin.token).send({ on: true }))
  assert.ok((await db('notifications').where({ user_id: p[0].user.id, type: 'LANGUAGE' })).some((n) => n.title === 'Français is now on Yaluwo'))
  assert.equal((await call('put', '/admin/languages/de', admin.token).send({ on: false })).status, 409)
  const w = plain[9]
  ok(await write(p[0], 'de', w, 'Besser'), 201)
  const id = await idOf('de', w, p[0])
  assert.equal(ok(await vote(p[1], id)).state, 'WAIT')
  assert.equal(ok(await vote(p[2], id)).state, 'LIVE')
  assert.deepEqual(await words('de'), { [w.text]: 'Besser' })
  ok(await call('delete', '/admin/languages/x-vedda', admin.token))
  assert.equal((await call('delete', '/admin/languages/fr', admin.token)).status, 409)
})
test('when somebody changes a text that is on the website, the last good one comes back', async () => {
  const w = plain[7]
  ok(await call('post', '/languages', p[0].token).send({ code: 'nl', name: 'Nederlands', nameEn: 'Dutch' }), 201)
  ok(await write(p[0], 'nl', w, 'Eins'), 201)
  ok(await vote(p[1], await idOf('nl', w, p[0])))
  ok(await write(p[1], 'nl', w, 'Zwei'), 201)
  ok(await vote(p[0], await idOf('nl', w, p[1])))
  assert.equal((await words('nl'))[w.text], 'Zwei')
  assert.equal(ok(await write(p[1], 'nl', w, 'Drei'), 201).state, 'WAIT')
  assert.equal((await words('nl'))[w.text], 'Eins')
})
