import { test } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { env } from '../src/config/env.js'

const app = createApp()
const ask = (body) => request(app).post('/api/v1/assistant/chat').send(body)
const places = [{ id: 'ella', name: 'Ella', about: 'A small hill town.', season: 'January to April' }]
const question = { messages: [{ role: 'user', text: 'Is Ella good for my grandmother?' }], places }

test('without a key the open-question helper says it is off', async () => {
  const keys = [env.canAsk, env.aiKey, env.geminiKey]
  Object.assign(env, { canAsk: false, aiKey: '', geminiKey: '' })
  assert.equal((await ask(question)).status, 503)
  Object.assign(env, { canAsk: keys[0], aiKey: keys[1], geminiKey: keys[2] })
})

test('with a Gemini key it answers, and made-up places are dropped', async () => {
  const before = { fetch: globalThis.fetch, canAsk: env.canAsk, aiKey: env.aiKey, geminiKey: env.geminiKey }
  let sent
  Object.assign(env, { canAsk: true, aiKey: '', geminiKey: 'test-key' })
  globalThis.fetch = async (url, init) => {
    sent = { url: String(url), headers: init.headers, body: JSON.parse(init.body) }
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"text":"Yes, stay in town.","places":["ella","atlantis"]}' }] } }] }))
  }
  try {
    const r = await ask(question)
    assert.equal(r.status, 200)
    assert.deepEqual(r.body, { text: 'Yes, stay in town.', places: ['ella'] })
    assert.ok(!sent.url.includes('test-key'), 'the key is never in the address')
    assert.equal(sent.headers['x-goog-api-key'], 'test-key')
    assert.equal(sent.body.contents[0].role, 'user')
    globalThis.fetch = async () => new Response('limit', { status: 429 })
    assert.equal((await ask(question)).status, 503)
  } finally {
    globalThis.fetch = before.fetch
    Object.assign(env, { canAsk: before.canAsk, aiKey: before.aiKey, geminiKey: before.geminiKey })
  }
})

test('the last message must be a question from the person', async () => {
  assert.equal((await ask({ messages: [{ role: 'assistant', text: 'hi' }], places })).status, 400)
})
