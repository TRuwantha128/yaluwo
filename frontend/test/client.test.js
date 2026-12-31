import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const refused = () => new Response('Too Many Requests', { status: 429, headers: { 'content-type': 'text/plain' } })
const calls = (path) => fetch.mock.calls.filter(([url]) => String(url).includes(path)).length

let asleep
let answer
beforeEach(() => {
  vi.useFakeTimers()
  vi.resetModules()
  vi.stubGlobal('window', { location: { origin: 'https://yaluwo.test' } })
  vi.stubGlobal('navigator', { onLine: true })
  asleep = false
  answer = () => json({ trips: [] })
  vi.stubGlobal('fetch', vi.fn(async (url) => {
    if (asleep) {
      if (String(url).includes('/health')) return refused()
      throw new TypeError('Failed to fetch')
    }
    if (String(url).includes('/health')) return json({ ok: true })
    if (String(url).includes('/auth/refresh')) return json({ accessToken: 'abc', user: { id: 1 } })
    return answer()
  }))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('a visitor who arrives while the server sleeps stays logged in and gets the page', async () => {
  asleep = true
  const { get, restoreSession, onWaking } = await import('../src/api/client')
  const shown = []
  onWaking((on) => shown.push(on))
  const page = get('/trips')
  await vi.advanceTimersByTimeAsync(20000)
  asleep = false
  await vi.advanceTimersByTimeAsync(10000)
  expect(await page).toEqual({ trips: [] })
  expect((await restoreSession()).user).toEqual({ id: 1 })
  expect(shown).toEqual([true, false])
})

test('a change is sent once only, even when it gets no answer', async () => {
  const { post, restoreSession } = await import('../src/api/client')
  await restoreSession()
  answer = () => { throw new TypeError('Failed to fetch') }
  await expect(post('/trips', {})).rejects.toMatchObject({ code: 'NETWORK' })
  expect(calls('/trips')).toBe(1)
})

test('after a quiet time the server is woken before a change is sent', async () => {
  const { post, restoreSession } = await import('../src/api/client')
  await restoreSession()
  await vi.advanceTimersByTimeAsync(20 * 60000)
  await post('/trips', {})
  expect(calls('/health')).toBe(1)
  expect(calls('/trips')).toBe(1)
})

test("Yaluwo's own limit is shown at once, without waiting", async () => {
  const { get, restoreSession } = await import('../src/api/client')
  await restoreSession()
  answer = () => json({ error: { code: 'TOO_MANY', message: 'Too many requests.' } }, 429)
  await expect(get('/trips')).rejects.toMatchObject({ code: 'TOO_MANY' })
  expect(calls('/health')).toBe(0)
})

test('without internet the answer comes at once', async () => {
  asleep = true
  navigator.onLine = false
  const { get } = await import('../src/api/client')
  await expect(get('/trips')).rejects.toMatchObject({ code: 'NETWORK' })
})
