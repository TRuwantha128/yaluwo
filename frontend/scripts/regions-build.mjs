// Regions (states, provinces) of every country, and the airports with their time zones.
//   npm i --no-save world-countries@5 polygon-clipping
//   node scripts/regions-build.mjs <folder with the three files below>
// Free sources: github.com/nvkelso/natural-earth-vector (geojson/ne_10m_admin_1_states_provinces, ne_10m_airports)
// and github.com/mwgg/Airports (airports.json).
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
const need = createRequire(import.meta.url)
const { union } = need('polygon-clipping')
const codes = Object.fromEntries(need('world-countries').map((c) => [c.cca3, c.cca2]))
Object.assign(codes, { KOS: 'XK', PSX: 'PS', SDS: 'SS', SOL: 'SO', CYN: 'CY' })
const dir = process.argv[2]
const read = (f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'))
const at = (f) => new URL(f, import.meta.url)
const ours = new Set(JSON.parse(readFileSync(at('../src/data/world.json'), 'utf8')).map((c) => c.cc))
const MANY = 36 // more parts than this: use the larger regions when the map has them
const KEEP = ['US', 'JP', 'TR', 'TH', 'RU', 'DZ', 'NG', 'RO']
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const by = {}
for (const f of read('ne_10m_admin_1_states_provinces.geojson').features) {
  const cc = codes[f.properties.adm0_a3]
  if (!ours.has(cc) || !f.geometry) continue
  ;(by[cc] ??= []).push(f)
}
const area = (r) => Math.abs(r.reduce((n, [x, y], i) => { const [a, b] = r[(i + 1) % r.length]; return n + x * b - a * y }, 0) / 2)
function thin(ring, step) {
  const out = [ring[0]]
  for (const p of ring.slice(1)) { const q = out.at(-1); if (Math.hypot(p[0] - q[0], p[1] - q[1]) >= step) out.push(p) }
  return (out.length > 3 ? out : ring).map(([x, y]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000])
}
const out = at('../public/regions/')
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true })
let bytes = 0
const count = {}
// About 20 files and not 196: small enough to load, few enough to handle
const packs = [{}]
let full = 0
const where = {}
for (const [cc, list] of Object.entries(by).sort(([a], [b]) => a.localeCompare(b))) {
  const grouped = list.length > MANY && !KEEP.includes(cc) && list.filter((f) => f.properties.region).length > list.length * 0.9
  const groups = {}
  for (const f of list) {
    const p = f.properties
    const name = (grouped ? p.region : p.name_en || p.name || p.gn_name)?.replace(/ (Province|Prefecture|Region|Governorate|County|Department|Oblast|District|Canton|Voivodeship|Parish)$/i, '').trim()
    if (!name) continue
    ;(groups[name] ??= []).push(...(f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates))
  }
  const all = Object.values(groups).flat().flatMap((p) => p[0])
  const size = Math.max(...[0, 1].map((i) => { const v = all.map((p) => p[i]).sort((a, b) => a - b); return v[Math.floor(v.length * 0.97)] - v[Math.floor(v.length * 0.03)] }))
  const step = Math.max(0.002, size / 260)
  const seen = new Set()
  const rows = Object.entries(groups).sort(([a], [b]) => a.localeCompare(b)).map(([name, polys]) => {
    const whole = grouped ? union(...polys.map((p) => [p])) : polys
    const rings = whole.map((p) => p[0]).sort((a, b) => area(b) - area(a))
    const big = rings.filter((r, i) => i === 0 || area(r) > step * step * 12).slice(0, 40).map((r) => thin(r, step))
    let id = slug(name) || 'region'
    while (seen.has(id)) id += '-2'
    seen.add(id)
    return { id, name, rings: big.map((r) => r.flat()) }
  })
  const text = JSON.stringify(rows)
  bytes += text.length; count[cc] = rows.length
  if (full && full + text.length > 260000) { packs.push({}); full = 0 }
  packs.at(-1)[cc] = rows; full += text.length; where[cc] = packs.length
}
packs.forEach((p, i) => writeFileSync(new URL(`${i + 1}.json`, out), JSON.stringify(p)))
writeFileSync(at('../src/data/regionFiles.json'), JSON.stringify(where))
console.log(packs.length, 'files')
console.log(Object.keys(count).length, 'countries with regions,', Math.round(bytes / 1024), 'KB; missing:', [...ours].filter((c) => !count[c]).join(' '))
console.log('many:', Object.entries(count).filter(([, n]) => n > 36).map((x) => x.join(':')).join(' '))

// Airports: the big ones first, so "London" finds Heathrow and not a field with grass
const rank = Object.fromEntries(read('ap.geojson').features.map((f) => [f.properties.iata_code, f.properties.scalerank]))
const air = Object.values(read('airports.json')).filter((a) => /^[A-Z]{3}$/.test(a.iata ?? '') && a.tz && a.name && a.lat)
const seen = new Map()
for (const a of air) if (!seen.has(a.iata)) seen.set(a.iata, [a.iata, a.city || a.name.replace(/ (International|Intl).*$/, ''), a.name, a.country, Math.round(a.lat * 1e4) / 1e4, Math.round(a.lon * 1e4) / 1e4, a.tz, rank[a.iata] ?? 99])
const rows = [...seen.values()].filter((a) => a[7] < 99 || /airport|intl|international/i.test(a[2])).sort((a, b) => a[7] - b[7] || a[0].localeCompare(b[0]))
writeFileSync(at('../../backend/src/data/airports.json'), JSON.stringify(rows))
console.log(rows.length, 'airports', Math.round(JSON.stringify(rows).length / 1024), 'KB', rows.filter((a) => a[3] === 'LK').map((a) => a.slice(0, 3).join(' ')).join('; '))
