import { useEffect, useState } from 'react'
import { lang } from '../i18n/runtime.js'

// Photos and short texts for the world pages. They come straight from Wikipedia, which allows this
// without a key; each photo is shown with its photographer and its licence, as the licence asks.
const memory = new Map()
// Kept in the browser for a week, so a second look needs no internet, and a room full of people on one wifi
// does not ask Wikipedia too much. When it says "too many", we wait a moment and ask once more.
const WEEK = 7 * 864e5
const shelf = () => (globalThis.caches ? caches.open('yaluwo-wiki').catch(() => null) : Promise.resolve(null))
const ask = (url) => fetch(url, { signal: AbortSignal.timeout(15000) })
async function kept(url) {
  const box = await shelf()
  const old = await box?.match(url).catch(() => null)
  if (old && Date.now() - Number(old.headers.get('x-kept')) < WEEK) return old.json()
  try {
    let r = await ask(url)
    if (r.status === 429 || r.status >= 500) {
      await new Promise((done) => setTimeout(done, Math.min(10, Number(r.headers.get('retry-after')) || 3) * 1000))
      r = await ask(url)
    }
    if (!r.ok) throw new Error(`Wikipedia ${r.status}`)
    const d = await r.json()
    if (d.query) box?.put(url, new Response(JSON.stringify(d), { headers: { 'x-kept': String(Date.now()) } })).catch(() => null)
    return d
  } catch (e) {
    if (old) return old.json()
    throw e
  }
}
const api = async (host, params) => {
  const url = `https://${host}/w/api.php?${new URLSearchParams({ format: 'json', formatversion: '2', origin: '*', ...params })}`
  if (memory.has(url)) return memory.get(url)
  const work = kept(url)
  memory.set(url, work)
  work.catch(() => memory.delete(url))
  return work
}
const bare = (f) => String(f ?? '').replace(/^[^:]+:/, '').replace(/_/g, ' ')
const isPhoto = (f) => /\.(jpe?g|webp)$/i.test(f ?? '')
const text = (html) => new DOMParser().parseFromString(String(html ?? ''), 'text/html').body.textContent.replace(/\s+/g, ' ').trim()
const safe = (u) => (/^https?:\/\//.test(u ?? '') ? u : /^\/\//.test(u ?? '') ? `https:${u}` : null)
// The names people asked for, whatever Wikipedia calls the article
const backTo = (q) => { const from = {}; for (const x of [...(q.normalized ?? []), ...(q.redirects ?? [])]) from[x.from] = x.to; return (t) => { let x = t; for (let i = 0; i < 4 && from[x]; i++) x = from[x]; return x } }

export function readPhoto(p) {
  const i = p.imageinfo?.[0]
  const m = i?.extmetadata ?? {}
  if (!i || !(p.imagerepository === 'shared' || i.descriptionurl?.startsWith('https://commons.wikimedia.org/')) || !m.LicenseShortName) return null
  return { file: bare(p.title), url: safe(i.thumburl ?? i.url), full: i.width ?? 0, w: i.thumbwidth ?? i.width, h: i.thumbheight ?? i.height, by: text(m.Artist?.value).slice(0, 80) || 'Wikimedia Commons', licence: text(m.LicenseShortName.value), year: Number(/\b(1[5-9]|20)\d\d\b/.exec(text(m.DateTimeOriginal?.value))?.[0]) || null, licenceUrl: safe(m.LicenseUrl?.value), page: safe(i.descriptionurl) }
}
const INFO = { prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl|DateTimeOriginal', iiurlwidth: '960' }
async function photosOf(files) {
  const out = {}
  for (let i = 0; i < files.length; i += 40) {
    const { query } = await api('en.wikipedia.org', { action: 'query', ...INFO, titles: files.slice(i, i + 40).map((f) => `File:${f}`).join('|') })
    for (const p of query?.pages ?? []) { const x = readPhoto(p); if (x) out[x.file] = x }
  }
  return out
}
// A place whose first picture is a map: take a photo from further down the article
async function firstPhoto(title, item) {
  const wide = (list) => list.find((x) => x.w / x.h > 1.15 && x.w >= 800) ?? list[0]
  const { query } = await api('en.wikipedia.org', { action: 'query', generator: 'images', gimlimit: '40', redirects: '1', titles: title, ...INFO })
  const own = (query?.pages ?? []).map(readPhoto).filter((x) => x && forTravellers(x))
  return wide(own) ?? (item ? wide(await commons(`haswbstatement:P180=${item} filetype:bitmap filew:>1000`)) : null) ?? null
}

// "The Eiffel Tower ( EYE-fəl; French: [tuʁ ɛfɛl] ) is" -> "The Eiffel Tower is": how to say it is not easy reading
export const easy = (t) => t.replace(/\s*\((?:[^()]|\([^()]*\))*?(?:[[;ˈəɪʊɔɛʁɑː]|pronounced|romani[sz]ed|lit\.)(?:[^()]|\([^()]*\))*\)/g, '').replace(/\s+([,.])/g, '$1').trim()

// [{ title, file }] -> { title: { photo, text, name, lat, lng, url } }
export async function readPlaces(list) {
  const out = {}
  for (let i = 0; i < list.length; i += 20) {
    const part = list.slice(i, i + 20)
    const { query } = await api('en.wikipedia.org', { action: 'query', redirects: '1', titles: part.map((p) => p.title).join('|'), prop: 'pageimages|extracts|coordinates|langlinks|info|pageprops', ppprop: 'wikibase_item', inprop: 'url', piprop: 'name', pilimit: '20', exintro: '1', explaintext: '1', exsentences: '3', exlimit: '20', colimit: '20', lllang: lang === 'en' ? 'si' : lang, lllimit: '20' })
    const to = backTo(query)
    const pages = Object.fromEntries(query.pages.map((p) => [p.title, p]))
    const own = {}
    const local = lang === 'en' || lang.startsWith('x-') ? [] : query.pages.flatMap((p) => (p.langlinks?.[0] ? [p.langlinks[0].title] : []))
    if (local.length) {
      const r = await api(`${lang}.wikipedia.org`, { action: 'query', titles: local.join('|'), prop: 'extracts', exintro: '1', explaintext: '1', exsentences: '3', exlimit: '20' }).catch(() => null)
      for (const p of r?.query?.pages ?? []) if ((p.extract ?? '').length > 60) own[p.title] = p.extract
    }
    for (const x of part) {
      const p = pages[to(x.title)]
      if (!p || p.missing) continue
      const there = lang === 'en' ? null : p.langlinks?.[0]?.title
      out[x.title] = { file: x.file ?? (isPhoto(p.pageimage) ? bare(p.pageimage) : null), text: easy(own[there] ?? p.extract ?? ''), own: Boolean(own[there]), name: there?.replace(/ \(.*?\)$/, '') ?? null, item: p.pageprops?.wikibase_item ?? null, lat: p.coordinates?.[0]?.lat ?? null, lng: p.coordinates?.[0]?.lon ?? null, url: safe(own[there] ? `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(there)}` : p.fullurl) }
    }
  }
  const photos = await photosOf([...new Set(Object.values(out).map((x) => x.file).filter(Boolean))])
  await Promise.all(Object.entries(out).map(async ([title, x]) => { x.photo = photos[x.file] ?? (await firstPhoto(title, x.item).catch(() => null)) }))
  return out
}
// Not what a traveller wants to see: maps, papers, old pictures, people on a stage, army planes
const NOT = /map|logo|flag|locat|coat.of|montage|portrait|diagram|plan of|signature|stamp|postcard|satellite|landsat|sentinel|festival|premiere|championship|president|minister|poster|painting|navy|\bCVW|\bVAW|B-17|skipper|genealogi|hokusai|drawing|preparing to|priest|telecom|meteorolog|supermarket|Guimet|Свјетлопис|Анжела/i
export const forTravellers = (x) => isPhoto(x.file) && !NOT.test(x.file) && x.w >= 500 && (x.year ? x.year >= 1990 : !/public domain|^pd/i.test(x.licence))
async function commons(search, most = 12) {
  const { query } = await api('commons.wikimedia.org', { action: 'query', generator: 'search', gsrnamespace: '6', gsrlimit: String(most), gsrsearch: search, ...INFO })
  return [...(query?.pages ?? [])].sort((a, b) => a.index - b.index).map(readPhoto).filter((x) => x && forTravellers(x))
}
// More photos of one place. First the ones that Commons marks as good pictures (P6731) and that show this place
// (P180) or carry its name and were taken there; then other photos of it; then the photos of its article.
export async function gallery({ title, item, lat, lng, photo }, most = 9) {
  const quiet = (p) => p.catch(() => [])
  const name = title.replace(/ \(.*?\)$|,.*$/g, '').replace(/"/g, '')
  const [shows, named] = await Promise.all([
    item ? quiet(commons(`haswbstatement:P180=${item} haswbstatement:P6731 filetype:bitmap`)) : [],
    lat != null ? quiet(commons(`intitle:"${name}" nearcoord:40km,${lat},${lng} haswbstatement:P6731 filetype:bitmap`)) : [],
  ])
  const out = new Map((photo ? [photo] : []).map((x) => [x.file, x]))
  const add = (list) => list.forEach((x) => out.has(x.file) || out.set(x.file, x))
  const both = new Set(named.map((x) => x.file))
  add(shows.filter((x) => both.has(x.file) || x.file.includes(name))); add(named); add(shows)
  if (out.size < most && item) add(await quiet(commons(`haswbstatement:P180=${item} filetype:bitmap filew:>1600`, 20)))
  if (out.size < most) {
    const { query } = await api('en.wikipedia.org', { action: 'query', generator: 'images', gimlimit: '50', redirects: '1', titles: title, ...INFO }).catch(() => ({}))
    add((query?.pages ?? []).map(readPhoto).filter((x) => x && forTravellers(x)))
  }
  return [...out.values()].slice(0, most)
}

export function useWiki(list) {
  const key = list.map((x) => x.title).join('|')
  const [state, setState] = useState({ key: '', data: null, error: false })
  const [again, setAgain] = useState(0)
  useEffect(() => {
    if (!key) return
    let alive = true
    setState({ key, data: null, error: false })
    readPlaces(list).then((data) => alive && setState({ key, data, error: false })).catch(() => alive && setState({ key, data: null, error: true }))
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, again])
  return { data: state.key === key ? state.data : null, error: state.key === key && state.error, retry: () => setAgain((n) => n + 1) }
}
// Nothing is asked for a photo that nobody scrolls to
export function useSeen(margin = '400px') {
  const [el, ref] = useState(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    if (!el || seen) return
    const o = new IntersectionObserver(([x]) => x.isIntersecting && setSeen(true), { rootMargin: margin })
    o.observe(el)
    return () => o.disconnect()
  }, [el, seen, margin])
  return [ref, seen]
}
