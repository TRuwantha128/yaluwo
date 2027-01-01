import { useEffect, useMemo, useState } from 'react'
import { get } from '../api/client'
import FILES from '../data/regionFiles.json'

// Regions of a country: shapes from Natural Earth, in about 20 files that hold several countries each
const files = new Map()
const loadFile = (n) => {
  if (!files.has(n)) files.set(n, fetch(`/regions/${n}.json`).then((r) => { if (!r.ok) throw new Error(`regions ${r.status}`); return r.json() }).catch((e) => { files.delete(n); throw e }))
  return files.get(n)
}
const pairs = (flat) => { const out = []; for (let i = 0; i < flat.length; i += 2) out.push([flat[i], flat[i + 1]]); return out }
export const loadRegions = async (cc) => ((await loadFile(FILES[cc]))[cc] ?? []).map((r) => ({ id: r.id, name: r.name, rings: r.rings.map(pairs) }))

const inside = (ring, x, y) => { let hit = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i]; const [xj, yj] = ring[j]; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit } return hit }
const near = (ring, x, y) => Math.min(...ring.map(([a, b]) => (a - x) ** 2 + (b - y) ** 2))
// The region of a place. The shapes are simple, so a beach can lie a little outside: then the nearest region, if it is close.
export function regionAt(regions, lat, lng) {
  const hit = regions.find((r) => r.rings.some((ring) => inside(ring, lng, lat)))
  if (hit) return hit.id
  const [d, r] = regions.map((x) => [Math.min(...x.rings.map((ring) => near(ring, lng, lat))), x]).sort((a, b) => a[0] - b[0])[0] ?? []
  return r && d < 0.16 ? r.id : null
}
export function useRegions(cc) {
  const [s, set] = useState({ cc: null, list: [] })
  useEffect(() => { let on = true; if (cc && FILES[cc]) loadRegions(cc).then((list) => on && set({ cc, list })).catch(() => null); return () => { on = false } }, [cc])
  return s.cc === cc ? s.list : []
}

// More places of a country, from our server (Wikidata). The first visitor of a country waits some seconds.
const kept = new Map()
const KIND = { mountain: 'hills', falls: 'hills', lake: 'hills', forest: 'wildlife', wildlife: 'wildlife', beach: 'beach', island: 'beach', ruins: 'culture', fort: 'culture', palace: 'culture', temple: 'culture', cave: 'culture', garden: 'hills', tea: 'hills', desert: 'wildlife', river: 'hills', train: 'city', park: 'hills' }
export const kindOfTheme = (t) => KIND[t] ?? 'city'
const unpack = (cc, rows) => rows.map(([q, name, theme, lat, lng, title, about]) => ({ id: q, name, theme, lat, lng, title: title || name, about: about ? about[0].toUpperCase() + about.slice(1) : '', cc, kind: KIND[theme] ?? 'city', photos: [], more: true }))
export function useMore(cc) {
  const [s, set] = useState({ cc: null, list: null, over: false })
  useEffect(() => {
    if (!cc) return
    if (kept.has(cc)) { set({ cc, list: kept.get(cc), over: true }); return }
    let on = true
    let tries = 0
    let t
    const ask = () => get(`/world/places/${cc}`).then(({ places }) => {
      if (places) kept.set(cc, unpack(cc, places))
      if (!on) return
      if (places) set({ cc, list: kept.get(cc), over: true })
      else if (++tries < 4) t = setTimeout(ask, 5000)
      else set({ cc, list: null, over: true })
    }).catch(() => on && set({ cc, list: null, over: true }))
    ask()
    return () => { on = false; clearTimeout(t) }
  }, [cc])
  return s.cc === cc ? s : { list: null, over: false }
}
const key = (t) => String(t).toLowerCase().replace(/ \(.*\)$/, '')
// Our own choice first, with the coordinates of the long list; then the rest of it
export function allPlaces(c, more) {
  const by = new Map((more ?? []).map((p) => [key(p.title), p]))
  const mine = c.places.map((p) => { const m = by.get(key(p.title)) ?? by.get(key(p.name)); return { ...p, kind: kindOfTheme(p.theme), photos: [], about: m?.about ?? '', lat: m?.lat ?? null, lng: m?.lng ?? null, q: m?.id } })
  const had = new Set(mine.map((p) => p.q).filter(Boolean))
  const names = new Set(mine.flatMap((p) => [key(p.title), key(p.name)]))
  return [...mine, ...(more ?? []).filter((p) => !had.has(p.id) && !names.has(key(p.title)) && key(p.name) !== key(c.name))]
}
export function useCountryPlaces(c) {
  const more = useMore(c?.cc)
  const list = useMemo(() => (c ? allPlaces(c, more.list) : []), [c, more.list])
  return { list, loading: Boolean(c) && !more.over, full: Boolean(more.list) }
}
