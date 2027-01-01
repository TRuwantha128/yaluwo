// Makes src/data/world.json and src/data/worldMap.json from scripts/world/places.txt and free country data.
//   npm i --no-save world-countries@5 world-atlas topojson-client d3-geo countries-and-timezones
//   node scripts/world-build.mjs
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
const need = createRequire(import.meta.url)
const all = need('world-countries')
const atlas = need('world-atlas/countries-50m.json')
const ct = need('countries-and-timezones')
const { feature } = await import('topojson-client')
const { geoNaturalEarth1, geoPath } = await import('d3-geo')
const at = (f) => new URL(f, import.meta.url)

const LEFT = new Set('GB IE CY MT IN PK BD LK NP BT MV TH MY SG ID BN TL JP AU NZ FJ PG SB TO WS TV KI NR ZA NA BW ZW ZM MW MZ TZ KE UG LS SZ MU SC JM BB BS TT GD LC VC AG DM KN GY SR'.split(' '))
// The time in the capital, for countries with more than one time
const TZ = { US: 'America/New_York', RU: 'Europe/Moscow', BR: 'America/Sao_Paulo', AU: 'Australia/Sydney', CA: 'America/Toronto', MX: 'America/Mexico_City', ID: 'Asia/Jakarta', MN: 'Asia/Ulaanbaatar', KZ: 'Asia/Almaty', CD: 'Africa/Kinshasa', CL: 'America/Santiago', EC: 'America/Guayaquil', ES: 'Europe/Madrid', PT: 'Europe/Lisbon', CN: 'Asia/Shanghai', NZ: 'Pacific/Auckland', FM: 'Pacific/Pohnpei', KI: 'Pacific/Tarawa', PG: 'Pacific/Port_Moresby', UA: 'Europe/Kyiv', AR: 'America/Argentina/Buenos_Aires', DE: 'Europe/Berlin', MY: 'Asia/Kuala_Lumpur', UZ: 'Asia/Tashkent', CY: 'Asia/Nicosia', MH: 'Pacific/Majuro', PS: 'Asia/Hebron', FR: 'Europe/Paris', GB: 'Europe/London', XK: 'Europe/Belgrade', NL: 'Europe/Amsterdam', DK: 'Europe/Copenhagen', NO: 'Europe/Oslo', VN: 'Asia/Ho_Chi_Minh' }
// The Wikipedia article, when it is not simply the name
const WIKI = { GE: 'Georgia (country)', IE: 'Republic of Ireland', FM: 'Federated States of Micronesia', CG: 'Republic of the Congo', CD: 'Democratic Republic of the Congo', GM: 'The Gambia', BS: 'The Bahamas', ST: 'São Tomé and Príncipe', CI: 'Ivory Coast', PS: 'Palestine', VA: 'Vatican City', CZ: 'Czech Republic', MM: 'Myanmar', TR: 'Turkey', CV: 'Cape Verde', SZ: 'Eswatini', TL: 'Timor-Leste' }
const NAME = { CG: 'Republic of the Congo', CD: 'DR Congo', TR: 'Türkiye', CZ: 'Czechia', CI: 'Ivory Coast', ST: 'São Tomé and Príncipe' }
const SIDE = { Africa: 'AF', Asia: 'AS', Europe: 'EU', Oceania: 'OC' }
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/đ/g, 'd').replace(/ł/g, 'l').replace(/þ/g, 'th').replace(/ħ/g, 'h').replace(/[ʻ'’]/g, '').replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const shown = (t) => t.replace(/ \(.*?\)$/, '').replace(/, (Azerbaijan|Algeria|Colombia|Cuba|Ecuador|Libya|Nepal|Nicaragua|Senegal|Tunisia|Venezuela|Barbados|Bahamas|Comoros|Grenada|Saint Lucia|Spain|Tobago|Chiriquí|Panama|Cape Verde|United Arab Emirates|New Zealand|Nova Scotia|Palawan|Penang|Mogadishu|Georgetown|Mazar-i-Sharif|Doha|Jeddah|Seville|Istanbul|Kyiv|Phnom Penh)$/, '')
const names = Object.fromEntries(['si', 'ta'].map((l) => [l, new Intl.DisplayNames([l], { type: 'region', fallback: 'none' })]))
// Emergency numbers, by hand and only where they are well known: one number for everything, or "police / ambulance".
// A wrong number is worse than none, so for the other countries the page says to ask on arrival.
const SOS = {
  112: 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS NO CH MC VA TR UA GE ME MK RU KZ IN ID KW GH NG TZ RW',
  911: 'US CA MX AR UY PY EC CR PA DO PH JO SV BZ BS', 999: 'GB BD MY QA BH KE MU UG', '000': 'AU', 111: 'NZ', 123: 'CO',
  '999 / 998': 'AE', '999 / 995': 'SG', '110 / 119': 'JP TW', '112 / 119': 'KR', '110 / 120': 'CN', '191 / 1669': 'TH', '113 / 115': 'VN', '100 / 102': 'NP', '190 / 192': 'BR', '133 / 131': 'CL', '10111 / 10177': 'ZA', '100 / 101': 'IL', '19 / 15': 'MA', '122 / 123': 'EG', '110 / 115': 'IR', '119 / 102': 'MV', '197 / 190': 'TN', '199 / 192': 'MM', '117 / 119': 'KH', '102 / 103': 'MN UZ', '112 / 140': 'LB',
}
const sosOf = (cc) => Object.entries(SOS).find(([, list]) => list.split(' ').includes(cc))?.[0] ?? null

const out = []
for (const line of readFileSync(at('world/places.txt'), 'utf8').split('\n')) {
  if (!line || line.startsWith('#')) continue
  const [cc, list] = line.split('|')
  const c = all.find((x) => x.cca2 === cc)
  const side = c.region === 'Americas' ? (c.subregion === 'South America' ? 'SA' : 'NA') : SIDE[c.region]
  const cur = Object.entries(c.currencies ?? {})[0]
  const used = new Set()
  out.push({
    cc, name: NAME[cc] ?? c.name.common, si: names.si.of(cc), ta: names.ta.of(cc), ...(WIKI[cc] && { wiki: WIKI[cc] }),
    capital: c.capital?.[0] ?? null, side, at: c.latlng, tz: TZ[cc] ?? ct.getCountry(cc)?.timezones[0], left: LEFT.has(cc),
    dial: cc === 'VA' ? '+39' : c.idd.root + (c.idd.suffixes.length === 1 ? c.idd.suffixes[0] : ''), money: cur ? [cur[0], cur[1].name] : ['USD', 'United States dollar'] /* Micronesia, not in the package */, speaks: Object.values(c.languages ?? {}).slice(0, 4), sos: sosOf(cc),
    places: list.split(';').map((p) => {
      const [title, theme, file] = p.split('~')
      const id = slug(title)
      if (!id || used.has(id)) throw new Error(`${cc}: ${title}`)
      used.add(id)
      return [id, shown(title), theme, title, ...(file ? [file] : [])]
    }),
  })
}
out.sort((a, b) => a.name.localeCompare(b.name))
writeFileSync(at('../src/data/world.json'), JSON.stringify(out))

// The map: one drawing for every country, 1000 wide
const W = 1000, H = 500
const shapes = feature(atlas, atlas.objects.countries).features.filter((f) => f.properties.name !== 'Antarctica')
const proj = geoNaturalEarth1().fitSize([W, H], { type: 'FeatureCollection', features: shapes })
const path = geoPath(proj).digits(1)
// Small steps of the coast are left out: nobody sees them, and the file stays small for a phone
const lighter = (d) => {
  const rings = d.split('M').filter(Boolean).map((r) => r.replace('Z', '').split('L').map((p) => p.split(',').map(Number)))
  const size = (r) => Math.abs(r.reduce((n, [x, y], i) => { const [a, b] = r[(i + 1) % r.length]; return n + x * b - a * y }, 0) / 2)
  const biggest = Math.max(...rings.map(size))
  return rings.filter((r) => size(r) > 0.12 || size(r) === biggest).map((r) => {
    const keep = [r[0]]
    for (const p of r.slice(1)) { const q = keep.at(-1); if (Math.hypot(p[0] - q[0], p[1] - q[1]) >= 0.55) keep.push(p) }
    return (keep.length > 2 ? keep : r).map((p) => p.join()).join('L')
  }).map((r) => `M${r}Z`).join('')
}
const byNum = Object.fromEntries(all.map((x) => [x.ccn3, x.cca2]))
const map = {}
const plain = []
for (const f of shapes) {
  // The list follows the United Nations; some parts have a shape of their own in the drawing
  const cc = { Kosovo: 'XK', Somaliland: 'SO', 'N. Cyprus': 'CY' }[f.properties.name] ?? byNum[f.id]
  const full = path(f)
  if (!full) continue
  const d = lighter(full)
  const b = path.bounds(f).flat().map((x) => Math.round(x * 10) / 10)
  const had = map[cc]
  const size = (x) => (x[2] - x[0]) * (x[3] - x[1])
  if (had) map[cc] = { d: had.d + d, b: size(had.b) > size(b) ? had.b : b }
  else if (cc === 'LK' || out.some((c) => c.cc === cc)) map[cc] = { d, b }
  else plain.push(d)
}
const dots = {}
for (const c of [...out, { cc: 'LK', at: [7.5, 80.7] }]) dots[c.cc] = proj([c.at[1], c.at[0]]).map((x) => Math.round(x * 10) / 10)
writeFileSync(at('../src/data/worldMap.json'), JSON.stringify({ scale: proj.scale(), move: proj.translate(), map, plain: plain.join(''), dots }))
console.log(out.length, 'countries', out.reduce((n, c) => n + c.places.length, 0), 'places; no map:', out.filter((c) => !map[c.cc]).map((c) => c.cc).join(' '), '; no sos:', out.filter((c) => !c.sos).length, '; no name:', out.filter((c) => !c.si || !c.ta).map((c) => c.cc).join(' '), '; no tz', out.filter((c) => !c.tz).map((c) => c.cc).join(' '))
