import { distanceKm } from './places'

export const KINDS = [['FLOOD', 'Flood'], ['LANDSLIDE', 'Landslide'], ['CLOSED', 'Road closed'], ['TREE', 'Fallen tree'], ['ACCIDENT', 'Accident'], ['OTHER', 'Other problem']]
export const kindName = (k) => KINDS.find(([id]) => id === k)?.[1] ?? k
const NEAR_KM = 10

// How far a report is from the way between the stops (the same sum as backend/src/routes/road.js)
export function kmFromRoute(p, stops) {
  if (stops.length < 2) return stops.length ? distanceKm(p, stops[0]) : Infinity
  const k = Math.cos((p.lat * Math.PI) / 180)
  return Math.min(...stops.slice(1).map((b, i) => {
    const a = stops[i]
    const [dx, dy, px, py] = [(b.lng - a.lng) * k, b.lat - a.lat, (p.lng - a.lng) * k, p.lat - a.lat]
    const len = dx * dx + dy * dy
    const t = len ? Math.max(0, Math.min(1, (px * dx + py * dy) / len)) : 0
    return distanceKm(p, { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t })
  }))
}
export const nearRoute = (reports, stops) => reports.filter((r) => kmFromRoute(r, stops) <= NEAR_KM)
// The shape the map draws
export const asPins = (reports) => reports.map((r) => ({ id: `road-${r.id}`, name: kindName(r.kind), lat: r.lat, lng: r.lng, warn: true }))
