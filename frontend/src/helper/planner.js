import { PLACES, PLACE_BY_ID, distanceKm } from '../lib/places'
import { inSeason } from './season'

// Towns and bays where a group can sleep, and how much people like them (3 = most)
const BASES = {
  sigiriya: 3, kandy: 3, ella: 3, mirissa: 3, galle: 3, nuwara: 2, trincomalee: 2, arugam: 2, anuradhapura: 2, polonnaruwa: 2, unawatuna: 2, yala: 2, udawalawe: 2, jaffna: 2, haputale: 2, hiriketiya: 2, weligama: 2,
  hikkaduwa: 1.5, bentota: 1.5, tangalle: 2, pasikudah: 1.5, kitulgala: 1.5, negombo: 1, batticaloa: 1, belihuloya: 1.5, meemure: 1.5, kalpitiya: 1.5, wilpattu: 1.5, mannar: 1, colombo: 1,
}
// Bases that count as hill country
const HILLS = new Set(['kandy', 'nuwara', 'ella', 'haputale', 'belihuloya', 'kitulgala', 'meemure'])
export const tagsOf = (p) => (p.kind === 'hills' || HILLS.has(p.id) ? [...p.tags, 'Hills'] : p.tags)
const COAST = { south: ['galle', 'matara', 'hambantota', 'kalutara'], east: ['ampara', 'batticaloa', 'trincomalee', 'mullaitivu'], north: ['jaffna', 'kilinochchi', 'mannar', 'vavuniya', 'mullaitivu'] }
export const inCoast = (p, coast) => !coast || COAST[coast].includes(p.district)

const permutations = (a) => (a.length <= 1 ? [a] : a.flatMap((x, i) => permutations([...a.slice(0, i), ...a.slice(i + 1)]).map((r) => [x, ...r])))
const length = (list) => list.slice(1).reduce((sum, p, i) => sum + distanceKm(list[i], p), 0)

// Things to see within a short drive of a stop, best match first
export function aroundStop(base, interests = [], limit = 2) {
  return PLACES.filter((p) => p.id !== base.id && distanceKm(base, p) < 28 && p.photos.length)
    .map((p) => [tagsOf(p).filter((t) => interests.includes(t)).length * 20 - distanceKm(base, p), p])
    .sort((a, b) => b[0] - a[0]).slice(0, limit).map(([, p]) => p)
}

// A route from Yaluwo's own places: matches what they like, the season and the days they have
export function planRoute({ days, interests = [], places = [], start = null, month = null, coast = null }) {
  const named = places.filter((p) => p.id !== start?.id)
  const len = Math.min(14, Math.max(2, days ?? Math.max(4, named.length + 2)))
  const nights = len - 1
  const origin = start ?? PLACE_BY_ID.colombo
  const want = Math.max(named.length, Math.min(5, Math.max(1, Math.round(nights / 1.7))))

  const near = Object.fromEntries(Object.keys(BASES).map((id) => [id, new Set([PLACE_BY_ID[id], ...PLACES.filter((p) => distanceKm(PLACE_BY_ID[id], p) < 28)].flatMap((p) => p.tags).concat(tagsOf(PLACE_BY_ID[id])))]))
  const chosen = [...named].slice(0, 7)
  const covered = new Set(chosen.flatMap(tagsOf))
  while (chosen.length < want) {
    const best = Object.keys(BASES)
      .map((id) => PLACE_BY_ID[id])
      .filter((p) => p.id !== origin.id && inCoast(p, coast) && !chosen.some((c) => distanceKm(c, p) < 16) && distanceKm(origin, p) > 16)
      .map((p) => {
        const hits = interests.filter((t) => near[p.id].has(t))
        const fresh = hits.filter((t) => !covered.has(t)).length
        const own = interests.filter((t) => tagsOf(p).includes(t)).length
        const hop = chosen.length ? Math.min(...chosen.map((c) => distanceKm(c, p))) : distanceKm(origin, p) * 0.45
        const reach = distanceKm(origin, p) > nights * 75 ? 5 : 0
        return [BASES[p.id] * 1.2 + fresh * 3 + own * 1.5 + hits.length * 0.5 + (month ? (inSeason(p, month) ? 2 : -3.5) : 0) - hop / 35 - reach, p]
      })
      .sort((a, b) => b[0] - a[0])[0]?.[1]
    if (!best) break
    chosen.push(best)
    tagsOf(best).forEach((t) => covered.add(t))
  }
  // Shortest order from the start (few enough stops to try them all)
  const ordered = chosen.length <= 7 ? permutations(chosen).map((o) => [length([origin, ...o]), o]).sort((a, b) => a[0] - b[0])[0][1] : chosen
  const stops = ordered.slice(0, Math.max(1, nights))
  const base = Math.floor(nights / stops.length)
  let extra = nights - base * stops.length
  return {
    days: len,
    stops: [{ place: origin, nights: 0, see: [] }, ...stops.map((place) => ({ place, nights: base + (extra-- > 0 ? 1 : 0), see: aroundStop(place, interests) }))],
    missed: interests.filter((t) => !covered.has(t)),
  }
}
