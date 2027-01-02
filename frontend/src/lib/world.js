import WORLD from '../data/world.json'
import { LOCALE, lang } from '../i18n/runtime.js'

// Every country except Sri Lanka, which has its own pages
export const COUNTRIES = WORLD.map((c) => ({ ...c, places: c.places.map(([id, name, theme, title, file]) => ({ id, name, theme, title, file, cc: c.cc })) }))
export const COUNTRY = Object.fromEntries(COUNTRIES.map((c) => [c.cc, c]))
export const SIDES = [['AS', 'Asia'], ['EU', 'Europe'], ['AF', 'Africa'], ['NA', 'North America'], ['SA', 'South America'], ['OC', 'Oceania']]
// Names in other languages come from the browser
const names = (() => { try { return ['en', 'si', 'ta'].includes(lang) ? null : new Intl.DisplayNames([LOCALE], { type: 'region', fallback: 'none' }) } catch { return null } })()
export const nameOf = (c) => (lang === 'si' ? c.si : lang === 'ta' ? c.ta : names?.of(c.cc)) ?? c.name
export const countryUrl = (cc) => (cc === 'LK' ? '/places' : `/world/${cc.toLowerCase()}`)
export const worldPlaceUrl = (p) => `/world/${p.cc.toLowerCase()}/${p.id}`
export const placeKey = (p) => `${p.cc}.${p.id}`
export function byKey(key) {
  const [cc, id] = String(key).split('.')
  return COUNTRY[cc]?.places.find((p) => p.id === id) ?? null
}
const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export function searchWorld(q, most = 8) {
  const w = plain(q.trim())
  if (w.length < 2) return []
  const rank = (names) => Math.min(...names.map((n) => { const x = plain(n ?? ''); return x.startsWith(w) ? 0 : x.split(/[\s-]/).some((y) => y.startsWith(w)) ? 1 : x.includes(w) ? 2 : 9 }))
  return [...COUNTRIES.map((c) => ({ c, r: rank([c.name, c.si, c.ta, c.capital]) })), ...COUNTRIES.flatMap((c) => c.places.map((p) => ({ c, p, r: rank([p.name, p.title]) + 0.5 })))]
    .filter((x) => x.r < 9).sort((a, b) => a.r - b.r).slice(0, most)
}

// The same drawing rule as the map (Natural Earth), to put a pin on it
export function pinAt({ scale, move }, lat, lng) {
  const l = (lng * Math.PI) / 180
  const f = (lat * Math.PI) / 180
  const a = f * f
  const b = a * a
  return [move[0] + scale * l * (0.8707 - 0.131979 * a + b * (-0.013791 + b * (0.003971 * a - 0.001529 * b))), move[1] - scale * f * (1.007226 + a * (0.015085 + b * (-0.044475 + 0.028874 * a - 0.005916 * b)))]
}
export const timeThere = (tz, now = new Date()) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(now)
// Hours ahead of Sri Lanka (minus: behind)
export function hoursFrom(tz, now = new Date()) {
  const at = (z) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(now).map((x) => [x.type, Number(x.value)])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) }
  return (at(tz) - at('Asia/Colombo')) / 36e5
}
// As the plane flies
export function kmFromColombo([lat, lng]) {
  const r = Math.PI / 180
  const [a, b] = [6.93 * r, lat * r]
  return Math.round((6371 * Math.acos(Math.min(1, Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos((lng - 79.86) * r)))) / 50) * 50
}
