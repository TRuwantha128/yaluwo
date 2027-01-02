// Makes src/i18n/si.json and ta.json from scripts/words/*.txt: node scripts/i18n-build.mjs
// Each line is: English | Sinhala | Tamil. A line that ends in "…" may give only the first words.
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { found } from './i18n-extract.mjs'

const dir = new URL('./words/', import.meta.url)
const { DEST_PLACES, DISTRICTS } = await import('../src/data/destinations.js')
const si = {}
const ta = {}
const problems = []
const holes = (s) => (s.match(/\{\d+\}/g) ?? []).sort().join()
const keys = [...found.keys()]
for (const f of readdirSync(dir).filter((f) => /^\d.*\.txt$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b))) { // the most used pages first
  for (const line of readFileSync(new URL(f, dir), 'utf8').split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue
    const [en, s, t] = line.split('|')
    let key = en
    if (en.endsWith('…') && !found.has(en)) {
      const hits = keys.filter((k) => k.startsWith(en.slice(0, -1)))
      if (hits.length !== 1) { problems.push(`${hits.length} matches: ${en}`); continue }
      key = hits[0]
    }
    if (holes(key) !== holes(s) || holes(key) !== holes(t)) { problems.push(`different {n}: ${key}`); continue }
    si[key] = s
    ta[key] = t
  }
}
const table = (name, rows, text) => {
  for (const line of readFileSync(new URL(name, dir), 'utf8').split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue
    const [id, s, t, sa, tb] = line.split('|')
    const p = rows.find((x) => x.id === id)
    if (!p) { problems.push(`no such id: ${id}`); continue }
    si[p.name] ??= s; ta[p.name] ??= t
    if (sa) { si[p[text]] = sa; ta[p[text]] = tb }
  }
}
// Phrases and the choices of the emergency card have their Sinhala and Tamil in their own files
const { PHRASES } = await import('../src/data/phrases.js')
const { ALLERGIES, ILLNESS } = await import('../src/data/medicalCard.js')
for (const [, en, s, , t] of PHRASES.flatMap((g) => g[1])) { si[en] ??= s; ta[en] ??= t }
for (const [, en, s, t] of [...ALLERGIES, ...ILLNESS]) { si[en] ??= s; ta[en] ??= t }
table('places.txt', DEST_PLACES, 'about')
table('districts.txt', DISTRICTS, 'blurb')
writeFileSync(new URL('../src/i18n/si.json', import.meta.url), `${JSON.stringify(si, null, 1)}\n`)
writeFileSync(new URL('../src/i18n/ta.json', import.meta.url), `${JSON.stringify(ta, null, 1)}\n`)
// The list for people who translate (backend/src/services/words.js). An id depends only on the English text.
// 1 at the end: safety, money or the law. Only a trusted person lets such a translation through.
const CAREFUL = /\b(SOS|emergenc\w*|police|ambulance|119|1990|hospital\w*|doctor\w*|medicine\w*|allerg\w*|blood|illness\w*|insurance|insured|danger\w*|unsafe|safety|injur\w*|refund\w*|cancel\w*|pay|pays|paid|payment\w*|payout\w*|fee|fees|commission|deposit\w*|bank|card|money|price\w*|password\w*|passport\w*|visa|licence\w*|law\w*|legal|terms|privacy|delete\w*|agree\w*|consent|strike\w*)\b/i
// People write the menu, the home page and the trip list first: these are the texts that everybody sees.
const src = new URL('../src/', import.meta.url)
const first = ['components/Navbar.jsx', 'components/BottomTabs.jsx', 'pages/Home.jsx', ...readdirSync(new URL('components/home/', src)).filter((f) => f.endsWith('.jsx')).map((f) => `components/home/${f}`), 'components/Footer.jsx', 'pages/TripsPage.jsx', 'components/TripCard.jsx', 'pages/trip/TripPage.jsx', 'pages/CreateTrip.jsx'].map((f) => readFileSync(new URL(f, src), 'utf8'))
const place = (k) => { const n = first.findIndex((s) => [`>${k}<`, `'${k}'`, `"${k}"`].some((x) => s.includes(x))); return n < 0 || !/^\p{Lu}/u.test(k) ? first.length : n }
const order = Object.keys(si).map((k) => [place(k), k]).sort((a, b) => a[0] - b[0]).map((x) => x[1])
const list = order.map((k) => [createHash('sha1').update(k).digest('hex').slice(0, 10), k, ...(CAREFUL.test(k) ? [1] : [])])
writeFileSync(new URL('../../backend/src/data/words.json', import.meta.url), `[\n${list.map((x) => JSON.stringify(x)).join(',\n')}\n]\n`)
// Languages with one file: src/i18n/de.json is the source itself. Say what is missing, and drop what is gone.
for (const code of ['de']) {
  const file = new URL(`../src/i18n/${code}.json`, import.meta.url)
  const own = JSON.parse(readFileSync(file, 'utf8'))
  for (const [k, v] of Object.entries(own)) if (holes(k) !== holes(v)) problems.push(`${code}, different {n}: ${k}`)
  const missing = Object.keys(si).filter((k) => !own[k])
  writeFileSync(file, `${JSON.stringify(Object.fromEntries(Object.keys(si).filter((k) => own[k]).map((k) => [k, own[k]])), null, 1)}\n`)
  console.log(code, 'misses', missing.length)
  if (process.argv[2] === code) missing.forEach((k) => console.log(JSON.stringify(k)))
}
console.log(Object.keys(si).length, 'translations;', problems.length, 'problems')
problems.forEach((p) => console.log(' ', p))
