import { DISTRICT_SHAPES, project } from './districtShapes.js'
import { PLACE_BY_ID } from './places.js'

const corners = (d) => d.split('M').filter(Boolean).map((part) => part.replace(/Z/gi, '').split('L').map((p) => p.split(',').map(Number)).filter((p) => p.length === 2 && p.every(Number.isFinite)))
const SHAPES = Object.entries(DISTRICT_SHAPES).map(([id, s]) => [id, corners(s.d)])
const inside = ([x, y], ring) => ring.reduce((on, [x1, y1], i) => {
  const [x2, y2] = ring[(i + ring.length - 1) % ring.length]
  return (y1 > y) !== (y2 > y) && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1 ? !on : on
}, false)

// The district of a stop: from our own list of places, else from the map. A beach can lie just outside
// the drawn line, so then the nearest border counts.
export function districtOf(stop) {
  const known = PLACE_BY_ID[stop.placeRef]?.district
  if (known) return known
  const p = project(stop.lat, stop.lng)
  const hit = SHAPES.find(([, rings]) => rings.some((r) => inside(p, r)))
  if (hit) return hit[0]
  let best = [null, 8] // about 7 km: farther away is the sea
  for (const [id, rings] of SHAPES) for (const [x, y] of rings.flat()) { const far = Math.hypot(x - p[0], y - p[1]); if (far < best[1]) best = [id, far] }
  return best[0]
}
// { districtId: the first trip there }
export function stampsFrom(trips) {
  const out = {}
  for (const t of trips) for (const s of t.stops) { const d = districtOf(s); if (d) out[d] ??= { code: t.code, title: t.title, date: t.date } }
  return out
}
// The part of the island map around one district
export function frameOf(id) {
  const pts = SHAPES.find(([x]) => x === id)[1].flat()
  const [xs, ys] = [pts.map((p) => p[0]), pts.map((p) => p[1])]
  const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * 1.1
  const [cx, cy] = [(Math.max(...xs) + Math.min(...xs)) / 2, (Math.max(...ys) + Math.min(...ys)) / 2]
  return [cx - size / 2, cy - size / 2, size, size].map((n) => n.toFixed(1)).join(' ')
}
