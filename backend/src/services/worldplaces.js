import { db } from '../db/knex.js'
import { env } from '../config/env.js'
import { now } from '../lib/time.js'

// Many more places for every country, from Wikidata (free, CC0). Loaded when somebody first looks at a country,
// then kept for four months. Only places with an English Wikipedia article, so there is a text and mostly a photo.
const KEEP_DAYS = 120
// feeling: [what it is in Wikidata, how many]
const KINDS = {
  mountain: [['Q8502', 'Q8072', 'Q46831', 'Q150784'], 12],
  falls: [['Q34038'], 8],
  lake: [['Q23397', 'Q131681', 'Q187223'], 9],
  beach: [['Q40080', 'Q39594'], 9],
  island: [['Q23442', 'Q33837', 'Q42523'], 10],
  wildlife: [['Q46169', 'Q179049', 'Q1377575', 'Q43501'], 14],
  forest: [['Q4421', 'Q9444'], 5],
  cave: [['Q35509'], 6],
  ruins: [['Q839954', 'Q109607', 'Q15661340'], 12],
  fort: [['Q23413', 'Q57821', 'Q1785071', 'Q91122'], 12],
  palace: [['Q16560'], 8],
  temple: [['Q44539', 'Q5393308', 'Q842402', 'Q32815', 'Q2977', 'Q163687', 'Q16970', 'Q199451', 'Q180987'], 14],
  garden: [['Q167346', 'Q22698'], 8],
  city: [['Q33506', 'Q570116', 'Q174782', 'Q12280', 'Q11303', 'Q39715'], 14],
  town: [['Q515', 'Q1549591', 'Q3957', 'Q1637706'], 16],
}
const QID = { LK: 'Q854', XK: 'Q1246', TW: 'Q865', PS: 'Q219060', VA: 'Q237' }
const clean = (s) => String(s ?? '').slice(0, 120)

async function ask(params) {
  const res = await fetch(`${env.wikidataUrl}?${new URLSearchParams({ format: 'json', formatversion: '2', action: 'query', ...params })}`, { headers: { 'User-Agent': `Yaluwo/1.0 (${env.appUrl})` }, signal: AbortSignal.timeout(25000) })
  if (!res.ok) throw new Error(`Wikidata ${res.status}`)
  const d = await res.json()
  if (d.error) throw new Error(`Wikidata: ${d.error.info}`)
  return d
}
async function countryItem(cc) {
  if (QID[cc]) return QID[cc]
  const d = await ask({ list: 'search', srsearch: `haswbstatement:P297=${cc} -haswbstatement:P576`, srlimit: '3' })
  const id = d.query?.search?.[0]?.title
  if (!id) throw new Error(`no country ${cc}`)
  return (QID[cc] = id)
}
// pages of Wikidata -> our rows. Dead things (P576) were left out by the search.
export function readItems(pages, theme, most) {
  return pages.map((p) => ({ q: p.title, name: clean(p.entityterms?.label?.[0] ?? p.terms?.label?.[0]), about: clean(p.entityterms?.description?.[0] ?? p.terms?.description?.[0]), theme, known: Number(p.pageprops?.['wb-sitelinks'] ?? 0), lat: p.coordinates?.[0]?.lat, lng: p.coordinates?.[0]?.lon }))
    .filter((x) => /^Q\d+$/.test(x.q) && x.name && Number.isFinite(x.lat) && Number.isFinite(x.lng) && x.known >= 2)
    .sort((a, b) => b.known - a.known).slice(0, most)
}
async function load(cc) {
  const country = await countryItem(cc)
  const factor = cc === 'LK' ? 3 : 1 // our own country: as many as there are
  const found = new Map()
  const groups = Object.entries(KINDS)
  const one = async ([theme, [types, most]]) => {
    const d = await ask({ generator: 'search', gsrnamespace: '0', gsrlimit: '50', gsrsort: 'incoming_links_desc', gsrsearch: `haswbstatement:P17=${country} haswbstatement:P625 -haswbstatement:P576 haswbstatement:${types.map((t) => `P31=${t}`).join('|')}`, prop: 'coordinates|pageprops|entityterms', ppprop: 'wb-sitelinks', wbetterms: 'label|description', wbetlanguage: 'en', colimit: 'max' })
    for (const x of readItems(d.query?.pages ?? [], theme, Math.ceil(most * 1.5 * factor))) if (!found.has(x.q)) found.set(x.q, x)
  }
  for (let i = 0; i < groups.length; i += 3) await Promise.all(groups.slice(i, i + 3).map(one))
  // The name of the article, which the pages need for the photo and the text
  const ids = [...found.keys()]
  for (let i = 0; i < ids.length; i += 50) {
    const d = await ask({ action: 'wbgetentities', ids: ids.slice(i, i + 50).join('|'), props: 'sitelinks', sitefilter: 'enwiki' })
    for (const [q, e] of Object.entries(d.entities ?? {})) { const x = found.get(q); if (x) x.title = e.sitelinks?.enwiki?.title ?? null }
  }
  const left = {}
  return [...found.values()].filter((x) => x.title && !/^(List of|History of)/.test(x.title)).sort((a, b) => b.known - a.known)
    .filter((x) => (left[x.theme] = (left[x.theme] ?? KINDS[x.theme][1] * factor) - 1) >= 0)
    .map(({ q, name, about, theme, lat, lng, title }) => [q, name, theme, Math.round(lat * 1e4) / 1e4, Math.round(lng * 1e4) / 1e4, title === name ? 0 : title, about])
}

const busy = new Map()
const failed = new Map() // after an error the next try waits a few minutes
export async function placesOf(cc) {
  const row = await db('world_places').where({ country: cc }).first()
  const rows = row && (typeof row.places === 'string' ? JSON.parse(row.places) : row.places)
  const old = !row || new Date(row.loaded_at) < new Date(now().getTime() - KEEP_DAYS * 864e5)
  if (!old) return rows
  if (!env.wikidataUrl || failed.get(cc) > Date.now()) return rows ?? null
  if (!busy.has(cc)) {
    busy.set(cc, load(cc).then(async (places) => {
      if (!places.length) throw new Error('nothing found')
      await db('world_places').insert({ country: cc, places: JSON.stringify(places), loaded_at: now() }).onConflict('country').merge()
      return places
    }).catch((e) => { console.warn(`Places of ${cc} could not be loaded:`, e.message); failed.set(cc, Date.now() + 5 * 60000); return rows ?? null }).finally(() => busy.delete(cc)))
  }
  return rows ?? busy.get(cc) // an old list is better than waiting
}
