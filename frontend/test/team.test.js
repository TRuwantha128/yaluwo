import { expect, test } from 'vitest'
globalThis.window ??= { location: { origin: 'https://demo.test' } }
globalThis.sessionStorage = { getItem: () => 'team', setItem() {}, removeItem() {} }
const { answer } = await import('../src/demo/server.js')
const { DEMO_USER } = await import('../src/demo/flag.js')

test('the staff demo: approving clears the work, and everything stays in the browser', async () => {
  expect(DEMO_USER.isOwner).toBe(true)
  const before = await answer('GET', '/admin/today')
  await answer('POST', '/admin/verifications/1/decide', { decision: 'APPROVE' })
  await answer('POST', '/admin/trips/DEMO-0012/decide', { decision: 'APPROVE' })
  await answer('POST', '/admin/slips/1/approve')
  await answer('POST', '/admin/payouts/release', { ids: [1, 2] })
  expect((await answer('GET', '/admin/today')).total).toBe(before.total - 3)
  expect((await answer('GET', '/admin/payouts', {}, { status: 'READY' })).payouts).toHaveLength(1)
  expect((await answer('GET', '/admin/users', {}, { q: 'sanduni' })).users[0].verified).toBe(true)
  expect((await answer('GET', '/admin/audit-log')).entries.length).toBeGreaterThan(6)
  await expect(answer('PUT', '/admin/settings', {})).rejects.toThrow()
}, 20000)
test('documents in the demo are drawings that say so', async () => {
  const { verification } = await answer('GET', '/admin/verifications/2')
  expect(decodeURIComponent(verification.files.front)).toContain('SAMPLE CARD, NOT A REAL ID')
  expect(verification.files.selfie.startsWith('data:image/svg+xml,')).toBe(true)
})
