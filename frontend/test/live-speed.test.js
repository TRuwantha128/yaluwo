import { expect, test } from 'vitest'
globalThis.window ??= { location: { origin: 'https://demo.test' } }
const { speedOf } = await import('../src/lib/live.js')
const at = (lat, t, extra = {}) => ({ timestamp: t, coords: { latitude: lat, longitude: 80, accuracy: 10, speed: null, ...extra } })

test('the speed comes from the phone, or from two good places', () => {
  expect(speedOf(at(7, 0, { speed: 25 }), null)).toBe(90)
  const last = { lat: 7, lng: 80, t: 0, accuracy: 10 }
  expect(speedOf(at(7.0045, 18000), last)).toBe(100) // 500 m in 18 seconds
  expect(speedOf(at(7.0045, 3000), last)).toBe(null) // too soon to say
  expect(speedOf(at(7.0045, 18000, { accuracy: 80 }), last)).toBe(null) // bad signal
  expect(speedOf(at(7.5, 400000), last)).toBe(null) // no signal for minutes
})
