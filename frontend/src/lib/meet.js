import { COUNTRIES, COUNTRY } from './world'
import { LK, starCountries } from './globe'

// Where can friends from different countries meet? The shortest longest flight wins, so nobody pays for the others.
// Countries where many governments advise against all travel are not suggested. They still have their own pages.
const NOT_NOW = new Set(['AF', 'BF', 'BI', 'BY', 'CD', 'CF', 'HT', 'IL', 'IQ', 'IR', 'KP', 'LB', 'LY', 'ML', 'MM', 'NE', 'PS', 'RU', 'SD', 'SO', 'SS', 'SY', 'TD', 'UA', 'VE', 'YE'])
export const MOST = 6
const R = Math.PI / 180
const at = (cc) => (cc === 'LK' ? [7.5, 80.7] : COUNTRY[cc]?.at)

export function kmBetween([a, b], [c, d]) {
  return 6371 * Math.acos(Math.min(1, Math.sin(a * R) * Math.sin(c * R) + Math.cos(a * R) * Math.cos(c * R) * Math.cos((d - b) * R)))
}
// Hours in the air on a straight line, in half hours. At home it is 0.
export const hoursBetween = (a, b) => (a === b ? 0 : Math.max(1, Math.round((kmBetween(at(a), at(b)) / 830 + 0.5) * 2) / 2))

export function meetIn(from, theme = '', most = 5) {
  if (from.length < 2) return []
  const list = [...COUNTRIES, LK].filter((c) => !NOT_NOW.has(c.cc) && c.places.length >= 4 && (!theme || c.places.some((p) => p.theme === theme)))
    .map((c) => {
      const hours = from.map((f) => hoursBetween(f, c.cc))
      const longest = Math.max(...hours)
      const mean = hours.reduce((a, b) => a + b, 0) / hours.length
      return { c, hours, longest, score: longest + mean * 0.3 + (longest - Math.min(...hours)) * 0.15 - (starCountries.has(c.cc) ? 0.7 : 0) }
    }).sort((a, b) => a.score - b.score)
  // Five different corners are more use than five neighbours
  const out = []
  for (const x of list) {
    if (out.length === most) break
    if (out.every((y) => kmBetween(at(x.c.cc), at(y.c.cc)) > 800)) out.push(x)
  }
  return out
}
// The countries in a link: known ones, each once
export const readFrom = (s) => [...new Set(String(s ?? '').toUpperCase().split(',').filter((x) => x === 'LK' || COUNTRY[x]))].slice(0, MOST)

// The way of the plane as points for a map. It is cut where the map ends.
export function flight(a, b, pin, steps = 48) {
  const v = ([la, ln]) => [Math.cos(la * R) * Math.cos(ln * R), Math.cos(la * R) * Math.sin(ln * R), Math.sin(la * R)]
  const [p, q] = [v(at(a)), v(at(b))]
  const w = Math.acos(Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])) || 1e-6
  const parts = [[]]
  let last = null
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const [m, n] = [Math.sin((1 - t) * w) / Math.sin(w), Math.sin(t * w) / Math.sin(w)]
    const s = p.map((x, k) => x * m + q[k] * n)
    const ln = Math.atan2(s[1], s[0]) / R
    if (last !== null && Math.abs(ln - last) > 180) parts.push([])
    last = ln
    parts.at(-1).push(pin(Math.asin(Math.max(-1, Math.min(1, s[2]))) / R, ln))
  }
  return parts.filter((x) => x.length > 1).map((x) => x.map(([X, Y], i) => `${i ? 'L' : 'M'}${X.toFixed(1)} ${Y.toFixed(1)}`).join('')).join('')
}
export const spotOf = at
