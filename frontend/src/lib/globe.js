import { PLACES, placeUrl } from './places'
import { COUNTRIES, COUNTRY, SIDES, countryUrl, nameOf, searchWorld, worldPlaceUrl } from './world'
import { THEMES } from '../data/worldThemes'
import { tr } from '../i18n/runtime.js'

// The whole world with Sri Lanka in it, as one country among the others.
// Sri Lanka has its own pages and photos, so its places come from lib/places.
export const LK = { cc: 'LK', name: 'Sri Lanka', side: 'AS', dial: '+94', tz: 'Asia/Colombo', capital: 'Colombo', places: PLACES }
export const countryOf = (cc) => (cc === 'LK' ? LK : COUNTRY[cc] ?? null)
export const countryName = (c) => (c.cc === 'LK' ? tr('Sri Lanka') : nameOf(c))
export const ccOf = (p) => p.cc ?? 'LK'
export const urlOf = (p) => (p.cc ? worldPlaceUrl(p) : placeUrl(p))
export const everyCountry = () => [...COUNTRIES, LK].sort((a, b) => countryName(a).localeCompare(countryName(b)))

const plain = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const rank = (w, names) => Math.min(...names.map((n) => { const x = plain(n); return x.startsWith(w) ? 0 : x.split(/[\s-]/).some((y) => y.startsWith(w)) ? 1 : x.includes(w) ? 2 : 9 }))
// Countries and places everywhere: [{ c, p?, to, name }]
export function searchGlobe(q, most = 8) {
  const w = plain(q.trim())
  if (w.length < 2) return []
  const here = [{ c: LK, r: rank(w, ['Sri Lanka', tr('Sri Lanka')]) }, ...PLACES.map((p) => ({ c: LK, p, r: rank(w, [p.name, tr(p.name)]) + 0.5 }))]
  const there = searchWorld(q, most).map((x) => ({ ...x, r: x.r }))
  return [...here, ...there].filter((x) => x.r < 9).sort((a, b) => a.r - b.r).slice(0, most)
    .map(({ c, p }) => ({ c, p, to: p ? urlOf(p) : countryUrl(c.cc), name: p ? (p.cc ? p.name : tr(p.name)) : countryName(c) }))
}

export const placeAt = (key) => { const [cc, id] = key.split('.'); return countryOf(cc)?.places.find((p) => p.id === id) }
const STARS = ['FR.eiffel-tower', 'JP.mount-fuji', 'LK.sigiriya', 'PE.machu-picchu', 'KE.maasai-mara', 'IN.taj-mahal', 'US.grand-canyon', 'EG.great-pyramid-of-giza', 'NO.geirangerfjord', 'AU.sydney-opera-house', 'JO.petra', 'GR.santorini', 'BR.christ-the-redeemer', 'KH.angkor-wat', 'NZ.milford-sound', 'TR.cappadocia', 'NP.mount-everest', 'DE.neuschwanstein-castle', 'ZA.table-mountain', 'CN.great-wall-of-china', 'IT.venice', 'ID.borobudur', 'TH.phi-phi-islands', 'ES.alhambra'].map(placeAt).filter(Boolean)
export const starCountries = new Set(STARS.map(ccOf))
const day = () => Math.floor(Date.now() / 864e5)
const turnAround = (list, start, n) => Array.from({ length: Math.min(n, list.length) }, (_, i) => list[(start + i) % list.length])
// One place from each country. Another country is first every day, so no country is always first.
export function around(theme, n = 10) {
  if (!theme) return turnAround(STARS, day() % STARS.length, n)
  const seen = new Set()
  const list = COUNTRIES.flatMap((c) => c.places).filter((p) => p.theme === theme && !seen.has(p.cc) && seen.add(p.cc))
  const some = turnAround(list, (day() * 3) % list.length, n - 1)
  const ours = PLACES.find((p) => p.id === THEMES[theme].like[0])
  if (ours) some.splice((day() % 4) + 1, 0, ours)
  return some
}

// The country of a person: what they chose, else the one of their mobile number. We never ask for a location.
const KEY = 'yaluwo.country'
const ALSO = { '+1': 'US', '+7': 'RU', '+39': 'IT' }
export function countryOfPhone(phone, zone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const n = String(phone ?? '').replace(/[\s-]/g, '')
  if (!n) return null
  if (!n.startsWith('+')) return 'LK'
  const hits = [...COUNTRIES, LK].filter((c) => n.startsWith(c.dial))
  const most = Math.max(0, ...hits.map((c) => c.dial.length))
  const best = hits.filter((c) => c.dial.length === most)
  if (best.length < 2) return best[0]?.cc ?? null
  return best.find((c) => c.tz === zone)?.cc ?? ALSO[best[0].dial] ?? best[0].cc
}
export const chosenCountry = () => { try { const x = localStorage.getItem(KEY); return countryOf(x) ? x : null } catch { return null } }
const CHANGED = 'yaluwo:country'
export const keepCountry = (cc) => { try { localStorage.setItem(KEY, cc) } catch { /* only for this visit */ } window.dispatchEvent(new Event(CHANGED)) }
export const onCountry = (f) => { window.addEventListener(CHANGED, f); return () => window.removeEventListener(CHANGED, f) }
export { SIDES }
