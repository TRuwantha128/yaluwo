import { useEffect, useState } from 'react'
import { lang } from '../i18n/runtime.js'

// Photos and short texts for the world pages. They come straight from Wikipedia, which allows this
// without a key; each photo is shown with its photographer and its licence, as the licence asks.
const memory = new Map()
const api = async (host, params) => {
  const url = `https://${host}/w/api.php?${new URLSearchParams({ format: 'json', formatversion: '2', origin: '*', ...params })}`
  if (memory.has(url)) return memory.get(url)
  const work = fetch(url, { signal: AbortSignal.timeout(15000) }).then((r) => { if (!r.ok) throw new Error(`Wikipedia ${r.status}`); return r.json() })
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
  if (!i || p.imagerepository !== 'shared' || !m.LicenseShortName) return null
  return { file: bare(p.title), url: safe(i.thumburl ?? i.url), w: i.thumbwidth ?? i.width, h: i.thumbheight ?? i.height, by: text(m.Artist?.value).slice(0, 80) || 'Wikimedia Commons', licence: text(m.LicenseShortName.value), licenceUrl: safe(m.LicenseUrl?.value), page: safe(i.descriptionurl) }
}
const INFO = { prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl', iiurlwidth: '960' }
async function photosOf(files) {
  const out = {}
  for (let i = 0; i < files.length; i += 40) {
    const { query } = await api('en.wikipedia.org', { action: 'query', ...INFO, titles: files.slice(i, i + 40).map((f) => `File:${f}`).join('|') })
    for (const p of query?.pages ?? []) { const x = readPhoto(p); if (x) out[x.file] = x }
  }
  return out
}
// A place whose first picture is a map: take a photo from further down the article
async function firstPhoto(title) {
  const { query } = await api('en.wikipedia.org', { action: 'query', generator: 'images', gimlimit: '40', redirects: '1', titles: title, ...INFO })
  return (query?.pages ?? []).filter((p) => isPhoto(p.title) && !/map|logo|flag|locat|montage/i.test(p.title)).map(readPhoto).find((x) => x && x.w / x.h > 1.15 && x.w >= 800) ?? null
}

// [{ title, file }] -> { title: { photo, text, name, lat, lng, url } }
export async function readPlaces(list) {
  const out = {}
  for (let i = 0; i < list.length; i += 20) {
    const part = list.slice(i, i + 20)
    const { query } = await api('en.wikipedia.org', { action: 'query', redirects: '1', titles: part.map((p) => p.title).join('|'), prop: 'pageimages|extracts|coordinates|langlinks|info', inprop: 'url', piprop: 'name', pilimit: '20', exintro: '1', explaintext: '1', exsentences: '3', exlimit: '20', colimit: '20', lllang: lang === 'en' ? 'si' : lang, lllimit: '20' })
    const to = backTo(query)
    const pages = Object.fromEntries(query.pages.map((p) => [p.title, p]))
    const own = {}
    const local = lang === 'en' ? [] : query.pages.flatMap((p) => (p.langlinks?.[0] ? [p.langlinks[0].title] : []))
    if (local.length) {
      const r = await api(`${lang}.wikipedia.org`, { action: 'query', titles: local.join('|'), prop: 'extracts', exintro: '1', explaintext: '1', exsentences: '3', exlimit: '20' }).catch(() => null)
      for (const p of r?.query?.pages ?? []) if ((p.extract ?? '').length > 60) own[p.title] = p.extract
    }
    for (const x of part) {
      const p = pages[to(x.title)]
      if (!p || p.missing) continue
      const there = lang === 'en' ? null : p.langlinks?.[0]?.title
      out[x.title] = { file: x.file ?? (isPhoto(p.pageimage) ? bare(p.pageimage) : null), text: (own[there] ?? p.extract ?? '').trim(), own: Boolean(own[there]), name: there?.replace(/ \(.*?\)$/, '') ?? null, lat: p.coordinates?.[0]?.lat ?? null, lng: p.coordinates?.[0]?.lon ?? null, url: safe(own[there] ? `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(there)}` : p.fullurl) }
    }
  }
  const photos = await photosOf([...new Set(Object.values(out).map((x) => x.file).filter(Boolean))])
  await Promise.all(Object.entries(out).map(async ([title, x]) => { x.photo = photos[x.file] ?? (await firstPhoto(title).catch(() => null)) }))
  return out
}
// More photos of one place, in the order of its article
export async function gallery(title, first, most = 9) {
  const [all, order] = await Promise.all([
    api('en.wikipedia.org', { action: 'query', generator: 'images', gimlimit: '50', redirects: '1', titles: title, ...INFO }),
    fetch(`https://en.wikipedia.org/api/rest_v1/page/media-list/${encodeURIComponent(title.replace(/ /g, '_'))}`, { signal: AbortSignal.timeout(15000) }).then((r) => r.json()).catch(() => null),
  ])
  const have = Object.fromEntries((all.query?.pages ?? []).map(readPhoto).filter(Boolean).map((x) => [x.file, x]))
  const listed = (order?.items ?? []).filter((x) => x.type === 'image' && x.showInGallery !== false).map((x) => ({ file: bare(x.title), caption: text(x.caption?.text).slice(0, 160) }))
  const rows = (listed.length ? listed : Object.keys(have).map((file) => ({ file, caption: '' }))).filter((x) => have[x.file] && isPhoto(x.file) && have[x.file].w >= 500 && !/map|logo|flag|locat|coat.of|montage|portrait|diagram|plan of/i.test(x.file))
  const out = [...(first ? [{ ...first, caption: listed.find((x) => x.file === first.file)?.caption ?? '' }] : []), ...rows.filter((x) => x.file !== first?.file).map((x) => ({ ...have[x.file], caption: x.caption }))]
  return [...new Map(out.map((x) => [x.file, x])).values()].slice(0, most)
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
