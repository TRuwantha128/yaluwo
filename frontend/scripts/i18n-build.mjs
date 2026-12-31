// Makes src/i18n/si.json and ta.json from scripts/words/*.txt: node scripts/i18n-build.mjs
// Each line is: English | Sinhala | Tamil. A line that ends in "…" may give only the first words.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { found } from './i18n-extract.mjs'

const dir = new URL('./words/', import.meta.url)
const { DEST_PLACES, DISTRICTS } = await import('../src/data/destinations.js')
const si = {}
const ta = {}
const problems = []
const holes = (s) => (s.match(/\{\d+\}/g) ?? []).sort().join()
const keys = [...found.keys()]
for (const f of readdirSync(dir).filter((f) => /^\d.*\.txt$/.test(f)).sort()) {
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
table('places.txt', DEST_PLACES, 'about')
table('districts.txt', DISTRICTS, 'blurb')
writeFileSync(new URL('../src/i18n/si.json', import.meta.url), `${JSON.stringify(si, null, 1)}\n`)
writeFileSync(new URL('../src/i18n/ta.json', import.meta.url), `${JSON.stringify(ta, null, 1)}\n`)
console.log(Object.keys(si).length, 'translations;', problems.length, 'problems')
problems.forEach((p) => console.log(' ', p))
