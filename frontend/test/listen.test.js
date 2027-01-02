import { expect, test } from 'vitest'
import { inPieces, pickVoice } from '../src/lib/listen'
import { paidIn } from '../src/lib/currency'

test('a voice of the same language, the same country first', () => {
  const v = [{ lang: 'en_US', localService: true }, { lang: 'en-GB' }, { lang: 'ta-IN' }]
  expect(pickVoice(v, 'en-GB')).toBe(v[1])
  expect(pickVoice(v, 'ta-LK')).toBe(v[2])
  expect(pickVoice(v, 'si-LK')).toBe(null)
  expect(pickVoice([], 'en-GB')).toBe(null)
})
test('a long text is read in short pieces and no word is lost', () => {
  const t = `One. Two, ${'word '.repeat(90)}end! Last without a stop`
  const p = inPieces(t)
  expect(p.every((x) => x.length <= 181)).toBe(true)
  expect(p.join(' ').replace(/\s+/g, ' ')).toBe(t.replace(/\s+/g, ' '))
})
test('the real amount in other money', () => {
  expect(paidIn(3000, 'JPY')).toBe('¥3,000')
  expect(paidIn(12.5, 'EUR')).toBe('€12.50')
})
