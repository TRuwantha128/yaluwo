import { db } from '../db/knex.js'
import { computeLegs } from './routes.js'
import { WAY_KINDS, loadHelp } from './help.js'

// Toilets, fuel and tea close to the road of a trip, in the order you reach them
const KM = 111.2
const OFF_KM = 0.3 // farther from the road is no quick stop
const GAP = { TOILET: 2, FUEL: 8, CAFE: 6 } // one of each kind for this many kilometres

export function readLine(text) {
  const out = []
  let i = 0
  const at = [0, 0]
  while (i < text.length) {
    for (const k of [0, 1]) {
      let shift = 0, n = 0, b
      do { b = text.charCodeAt(i++) - 63; n |= (b & 31) << shift; shift += 5 } while (b >= 32)
      at[k] += n & 1 ? ~(n >> 1) : n >> 1
    }
    out.push([at[0] / 1e5, at[1] / 1e5])
  }
  return out
}

// line: [[lat, lng], ...]. Gives each place its kilometre on the road and its distance from it.
export function alongRoad(line, places, offKm = OFF_KM) {
  const flat = ([lat, lng]) => [lng * KM * Math.cos((7.5 * Math.PI) / 180), lat * KM]
  const pts = line.map(flat)
  const parts = []
  let sum = 0
  const cells = new Map()
  const cell = (x, y) => `${Math.floor(x)}:${Math.floor(y)}`
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    parts.push({ a, b, len, from: sum })
    sum += len
    // Every square kilometre the road touches, with its neighbours: then only a few pieces are measured
    for (let s = 0, n = Math.max(1, Math.ceil(len)); s <= n; s++) {
      const x = a[0] + ((b[0] - a[0]) * s) / n, y = a[1] + ((b[1] - a[1]) * s) / n
      for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) { const k = cell(x + dx, y + dy); if (!cells.has(k)) cells.set(k, new Set()); cells.get(k).add(i - 1) }
    }
  }
  const found = []
  for (const p of places) {
    const [x, y] = flat([p.lat, p.lng])
    let best = null
    for (const i of cells.get(cell(x, y)) ?? []) {
      const { a, b, len, from } = parts[i]
      const t = len ? Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / (len * len))) : 0
      const off = Math.hypot(x - a[0] - t * (b[0] - a[0]), y - a[1] - t * (b[1] - a[1]))
      if (off <= offKm && (!best || off < best.off)) best = { off, km: from + t * len }
    }
    if (best) found.push({ ...p, ...best })
  }
  return { length: sum, places: found.sort((m, n) => m.km - n.km) }
}

export function spread(places) {
  const last = {}
  return places.filter((p) => {
    if (last[p.kind] !== undefined && p.km - last[p.kind] < GAP[p.kind]) return false
    last[p.kind] = p.km
    return true
  })
}

export async function wayStops(stops) {
  const good = await db('help_loads').where({ ok: true }).where('version', '>=', 2).orderBy('id', 'desc').first('created_at')
  if (!good) {
    // The free server sleeps a lot: somebody who asks is the best moment to load the list
    await loadHelp()
    const last = await db('help_loads').where({ ok: false }).orderBy('id', 'desc').first('note')
    return { ready: false, road: false, legs: [], from: null, note: last?.note ?? null }
  }
  const route = await computeLegs(stops)
  const lines = route.polyline ? [route.polyline] : route.legs.map((l) => l.polyline)
  // Without the real road we would send people to the wrong places
  if (lines.some((l) => !l)) return { ready: true, road: false, legs: [], from: good.created_at }
  const line = lines.flatMap(readLine)
  const box = (k) => [Math.min(...line.map((p) => p[k])) - 0.01, Math.max(...line.map((p) => p[k])) + 0.01]
  const rows = await db('help_places').whereIn('kind', WAY_KINDS).whereBetween('lat', box(0)).whereBetween('lng', box(1))
  const { length, places } = alongRoad(line, rows)
  const scale = length ? route.totalKm / length : 1
  let start = 0
  const all = spread(places.map((p) => ({ ...p, km: p.km * scale })))
  const legs = route.legs.map((l, i) => {
    const from = start
    start += l.km
    const list = all.filter((p) => p.km >= from && (p.km < start || i === route.legs.length - 1))
    return { from: stops[i].name, to: stops[i + 1].name, km: l.km, places: list.map((p) => ({ id: p.id, kind: p.kind, name: p.name, nameSi: p.name_si, nameTa: p.name_ta, always: Boolean(p.always), lat: p.lat, lng: p.lng, km: Math.max(0, Math.round(p.km - from)), minutes: Math.round(((p.km - from) / Math.max(l.km, 1)) * l.minutes) })) }
  })
  return { ready: true, road: true, legs, from: good.created_at }
}
