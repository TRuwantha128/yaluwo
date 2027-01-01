import { db } from '../db/knex.js'
import { env } from '../config/env.js'
import { COUNTRIES } from '../lib/countries.js'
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
// Only for Sri Lanka: more kinds, and also places that only the English Wikipedia knows
const MORE = { mountain: ['Q54050'], lake: ['Q12323'], wildlife: ['Q759421'], temple: ['Q1370598', 'Q44613'], city: ['Q4989906', 'Q12518'] }
const QID = { LK: 'Q854', XK: 'Q1246', TW: 'Q865', PS: 'Q219060', VA: 'Q237' }
const clean = (s) => String(s ?? '').replace(/\s*\([^)]*[^\x00-\u024F][^)]*\)/g, '').slice(0, 120)
// Not places for a trip, or not there any more
const SKIP = /\b(prison|jail|highway museum)\b/i
const GONE = /\b(proposed|under construction|demolished|destroyed|planned)\b/i

// One question at a time. Wikidata says 429 when it has had enough: then we wait as long as it asks.
const pause = (ms) => new Promise((done) => setTimeout(done, ms))
async function ask(params, tries = 4) {
  const res = await fetch(`${env.wikidataUrl}?${new URLSearchParams({ format: 'json', formatversion: '2', action: 'query', ...params })}`, { headers: { 'User-Agent': `Yaluwo/1.0 (${env.appUrl})` }, signal: AbortSignal.timeout(25000) })
  if ((res.status === 429 || res.status >= 502) && tries > 0) {
    await pause(env.isTest ? 0 : Math.min(60, Number(res.headers.get('retry-after')) || 10) * 1000)
    return ask(params, tries - 1)
  }
  if (!res.ok) throw new Error(`Wikidata ${res.status}`)
  const d = await res.json()
  if (/too busy/i.test(d.error?.info ?? '') && tries > 1) {
    await pause(env.isTest ? 0 : 12000)
    return ask(params, tries - 2)
  }
  if (d.error) throw new Error(`Wikidata: ${d.error.info}`)
  await pause(env.isTest ? 0 : 250)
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
export function readItems(pages, theme, most, least = 2) {
  return pages.map((p) => ({ q: p.title, name: clean(p.entityterms?.label?.[0] ?? p.terms?.label?.[0]), about: clean(p.entityterms?.description?.[0] ?? p.terms?.description?.[0]), theme, known: Number(p.pageprops?.['wb-sitelinks'] ?? 0), lat: p.coordinates?.[0]?.lat, lng: p.coordinates?.[0]?.lon }))
    .filter((x) => /^Q\d+$/.test(x.q) && x.name && !SKIP.test(x.name) && !GONE.test(x.about) && Number.isFinite(x.lat) && Number.isFinite(x.lng) && x.known >= least)
    .sort((a, b) => b.known - a.known).slice(0, most)
}
// The best statements of Wikidata: the preferred ones if there are any, and none that has ended
export function isHere(claims, country) {
  if (!claims?.length) return true
  const best = claims.some((c) => c.rank === 'preferred') ? 'preferred' : 'normal'
  const list = claims.filter((c) => c.rank === best && !c.qualifiers?.P582).map((c) => c.mainsnak?.datavalue?.value?.id)
  return list.includes(country) && new Set(list).size <= 3
}
async function load(cc) {
  const country = await countryItem(cc)
  const factor = cc === 'LK' ? 6 : 1 // our own country: as many as there are
  const found = new Map()
  const groups = Object.entries(KINDS)
  const one = async ([theme, [types, most]]) => {
    const all = cc === 'LK' ? [...types, ...(MORE[theme] ?? [])] : types
    for (const offset of cc === 'LK' ? [0, 50] : [0]) {
      const d = await ask({ generator: 'search', gsrnamespace: '0', gsrlimit: '50', gsroffset: String(offset), gsrsort: 'incoming_links_desc', gsrsearch: `haswbstatement:P17=${country} haswbstatement:P625 -haswbstatement:P576 haswbstatement:${all.map((t) => `P31=${t}`).join('|')}`, prop: 'coordinates|pageprops|entityterms', ppprop: 'wb-sitelinks', wbetterms: 'label|description', wbetlanguage: 'en', colimit: 'max' })
      const pages = d.query?.pages ?? []
      for (const x of readItems(pages, theme, Math.ceil(most * 1.5 * factor), cc === 'LK' ? 1 : 2)) if (!found.has(x.q)) found.set(x.q, x)
      if (pages.length < 50) break
    }
  }
  // A big country can be too much for one search. Then we go on without that kind, and ask again tomorrow.
  let missed = 0
  for (const g of groups) await one(g).catch((e) => { if (!/too busy/i.test(e.message) || ++missed > 5) throw e })
  found.delete(country)
  // The name of the article, which the pages need for the photo and the text, and the country of today:
  // the search also finds places that were in this country long ago. A sea or a mountain range of many countries is left out too.
  const ids = [...found.keys()]
  for (let i = 0; i < ids.length; i += 20) {
    const d = await ask({ action: 'wbgetentities', ids: ids.slice(i, i + 20).join('|'), props: 'sitelinks|claims', sitefilter: 'enwiki' })
    for (const [q, e] of Object.entries(d.entities ?? {})) { const x = found.get(q); if (x) x.title = isHere(e.claims?.P17, country) ? e.sitelinks?.enwiki?.title ?? null : null }
  }
  const left = {}
  const places = [...found.values()].filter((x) => x.title && !/^(List of|History of)/.test(x.title)).sort((a, b) => b.known - a.known)
    .filter((x) => (left[x.theme] = (left[x.theme] ?? KINDS[x.theme][1] * factor) - 1) >= 0)
    .map(({ q, name, about, theme, lat, lng, title }) => [q, name, theme, Math.round(lat * 1e4) / 1e4, Math.round(lng * 1e4) / 1e4, title === name ? 0 : title, about])
  return { places, missed }
}

const WAIT = 12000 // a visitor waits this long; then the page asks again a little later
const busy = new Map()
const failed = new Map() // after an error the next try waits a few minutes
const why = new Map()
export const whyNot = (cc) => why.get(cc)
let line = Promise.resolve() // one country after the other
// The first lists, made in one hour with older rules, are made again
const firstLists = (t) => t > Date.parse('2027-01-01T16:00:00Z') && t < Date.parse('2027-01-01T17:08:00Z') && !env.isTest
const firstLk = (row, t) => row.country === 'LK' && t < Date.parse('2027-01-01T17:45:00Z') && t > Date.parse('2027-01-01T16:00:00Z') && !env.isTest
const isOld = (row) => { const t = row && new Date(row.loaded_at).getTime(); return !row || t < now().getTime() - KEEP_DAYS * 864e5 || firstLists(t) || firstLk(row, t) }
function start(cc) {
  if (!busy.has(cc)) {
    const job = line.then(() => load(cc)).then(async ({ places, missed }) => {
      if (!places.length) throw new Error('nothing found')
      await db('world_places').insert({ country: cc, places: JSON.stringify(places), loaded_at: missed ? new Date(now().getTime() - (KEEP_DAYS - 1) * 864e5) : now() }).onConflict('country').merge()
      return places
    }).catch((e) => { console.warn(`Places of ${cc} could not be loaded:`, e.message); failed.set(cc, Date.now() + 5 * 60000); why.set(cc, String(e.message).slice(0, 160)); return null }).finally(() => busy.delete(cc))
    busy.set(cc, job)
    line = job
  }
  return busy.get(cc)
}
export async function placesOf(cc) {
  const row = await db('world_places').where({ country: cc }).first()
  const rows = row && (typeof row.places === 'string' ? JSON.parse(row.places) : row.places)
  if (!isOld(row) || !env.wikidataUrl || failed.get(cc) > Date.now()) return rows ?? null
  const job = start(cc)
  return rows ?? Promise.race([job, new Promise((done) => setTimeout(() => done(null), WAIT).unref())]) // an old list is better than waiting
}
// Called every minute by the scheduler: one more country, if nobody is waiting. After some hours all countries are ready.
export async function fillPlaces() {
  if (!env.wikidataUrl || busy.size) return null
  const have = new Map((await db('world_places').select('country', 'loaded_at')).map((x) => [x.country, x]))
  const cc = ['LK', ...COUNTRIES.keys()].find((c) => isOld(have.get(c)) && !(failed.get(c) > Date.now()))
  return cc ? start(cc) : null
}
