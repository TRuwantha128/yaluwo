import { describe, expect, it } from 'vitest'
import { flight, hoursBetween, kmBetween, meetIn, readFrom } from '../src/lib/meet.js'

describe('where can we meet', () => {
  it('measures the way', () => {
    expect(kmBetween([51.5, -0.1], [40.7, -74])).toBeGreaterThan(5500)
    expect(kmBetween([51.5, -0.1], [40.7, -74])).toBeLessThan(5620)
    expect(hoursBetween('JP', 'JP')).toBe(0)
  })
  it('finds a place between two friends, not far from both', () => {
    const list = meetIn(['GB', 'IN'])
    expect(list).toHaveLength(5)
    expect(list[0].longest).toBeLessThan(hoursBetween('GB', 'IN'))
    expect(list[0].hours).toHaveLength(2)
  })
  it('keeps to the wish and leaves out countries with travel warnings', () => {
    const list = meetIn(['DE', 'AE'], 'beach')
    expect(list.every((x) => x.c.places.some((p) => p.theme === 'beach'))).toBe(true)
    for (const from of [['PK', 'TR'], ['RO', 'KZ'], ['EG', 'KE']]) expect(meetIn(from).some((x) => ['AF', 'IR', 'IQ', 'SY', 'UA', 'RU', 'SD', 'YE'].includes(x.c.cc))).toBe(false)
  })
  it('needs two friends', () => expect(meetIn(['DE'])).toEqual([]))
  it('reads only real countries from a link', () => expect(readFrom('br,DE,xx,DE,<b>,LK')).toEqual(['BR', 'DE', 'LK']))
  it('cuts the line where the map ends', () => expect(flight('JP', 'US', (a, b) => [b, a]).match(/M/g)).toHaveLength(2))
})
