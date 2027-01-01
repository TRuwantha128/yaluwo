import { db } from '../db/knex.js'
import { env } from '../config/env.js'
import { now } from '../lib/time.js'
import { haversineKm } from './pricing.js'

// Hospitals, police stations and pharmacies (and fuel, toilets and cafes for the road) of the whole island, from OpenStreetMap. The server
// loads the list once a month and keeps it, so a search is quick, still works when the map service
// is down, and nobody outside Yaluwo learns where a person is.
const KINDS = { hospital: 'HOSPITAL', police: 'POLICE', pharmacy: 'PHARMACY', fuel: 'FUEL', toilets: 'TOILET', cafe: 'CAFE' }
export const WAY_KINDS = ['TOILET', 'FUEL', 'CAFE']
const HELP_KINDS = ['HOSPITAL', 'POLICE', 'PHARMACY']
const VERSION = 2 // higher when new kinds are added: then the list is loaded again
// A box around the island is much quicker than its exact border. West of 79.5 is India.
const QUERY = `[out:json][timeout:90][bbox:5.85,79.5,9.95,82];nwr["amenity"~"^(hospital|police|pharmacy|fuel|toilets|cafe)$"];out center tags qt;`
const FRESH_DAYS = 30
const TRY_AGAIN_MIN = 5

// The first number that can be called, as +94... or a short number
export function phoneOf(tags) {
  const raw = [tags.phone, tags['contact:phone'], tags['phone:emergency'], tags['contact:mobile']].filter(Boolean).join(';')
  for (const part of raw.split(/[;,/]/)) {
    const n = part.replace(/[^\d+]/g, '')
    if (/^0\d{9}$/.test(n)) return `+94${n.slice(1)}`
    if (/^\+?94\d{9}$/.test(n)) return `+${n.replace('+', '')}`
    if (/^\+?940\d{9}$/.test(n)) return `+94${n.replace('+', '').slice(3)}`
    if (/^1\d{2,3}$/.test(n)) return n
  }
  return null
}
const cut = (s) => (s ? String(s).slice(0, 160) : null)
export function readPlaces(json) {
  return (json.elements ?? []).flatMap((e) => {
    const t = e.tags ?? {}
    const lat = e.lat ?? e.center?.lat
    const lng = e.lon ?? e.center?.lon
    const kind = KINDS[t.amenity]
    // A hospital without a name can be a small clinic or a mistake: do not send anyone there
    // A toilet behind a closed door is no help, and a cafe without a name cannot be found
    if (['private', 'no'].includes(t.access) || (kind === 'CAFE' && !(t.name ?? t['name:en']))) return []
    if (!kind || lat == null || (kind === 'HOSPITAL' && !(t.name ?? t['name:en'])) || t.disused === 'yes' || t.abandoned === 'yes') return []
    return [{ id: `${e.type[0]}${e.id}`, kind, name: cut(t['name:en'] ?? t.name), name_si: cut(t['name:si']), name_ta: cut(t['name:ta']), phone: phoneOf(t), always: t.opening_hours === '24/7' || t.emergency === 'yes', lat, lng }]
  })
}

async function ask() {
  const notes = []
  for (const url of env.overpassUrls) {
    try {
      const res = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: QUERY }), headers: { 'User-Agent': `Yaluwo/1.0 (${env.appUrl})` }, signal: AbortSignal.timeout(130000) })
      if (!res.ok) throw new Error(`answer ${res.status}`)
      const rows = readPlaces(JSON.parse(await res.text()))
      if (rows.length < env.helpEnough) throw new Error(`only ${rows.length} places`)
      return rows
    } catch (e) {
      notes.push(`${new URL(url).host}: ${e.message}`)
    }
  }
  throw new Error(notes.join('; '))
}

let busy = false
// Starts in the background: the other jobs of this minute do not wait for a slow map service
export async function loadHelp({ wait = false } = {}) {
  if (busy || !env.overpassUrls.length) return 'not now'
  const good = await db('help_loads').where({ ok: true }).where('version', '>=', VERSION).orderBy('id', 'desc').first()
  if (good && new Date(good.created_at) > new Date(now().getTime() - FRESH_DAYS * 864e5)) return 'fresh'
  const last = await db('help_loads').orderBy('id', 'desc').first()
  if (last && new Date(last.created_at) > new Date(now().getTime() - TRY_AGAIN_MIN * 60000)) return 'later'
  busy = true
  const work = (async () => {
    try {
      const rows = await ask()
      await db.transaction(async (trx) => {
        await trx('help_places').del()
        await trx.batchInsert('help_places', [...new Map(rows.map((r) => [r.id, r])).values()], 400)
        await trx('help_loads').insert({ ok: true, version: VERSION, places: rows.length, created_at: now() })
      })
    } catch (e) {
      console.warn('Help places could not be loaded:', e.message)
      await db('help_loads').insert({ ok: false, note: e.message.slice(0, 200), created_at: now() }).catch(() => null)
    } finally {
      busy = false
    }
  })()
  if (wait) await work
  return 'started'
}

export async function helpNear({ lat, lng }, limit = 5) {
  const list = {}
  for (const kind of HELP_KINDS) {
    let rows = []
    // A wider square until there are enough: about 15, 45 and 150 km
    for (const d of [0.14, 0.4, 1.35]) {
      rows = await db('help_places').where({ kind }).whereBetween('lat', [lat - d, lat + d]).whereBetween('lng', [lng - d, lng + d])
      if (rows.length >= limit) break
    }
    list[kind] = rows.map((p) => ({ id: p.id, name: p.name, nameSi: p.name_si, nameTa: p.name_ta, phone: p.phone, always: p.always, lat: p.lat, lng: p.lng, km: Math.round(haversineKm({ lat, lng }, p) * 10) / 10 })).sort((a, b) => a.km - b.km).slice(0, limit)
  }
  const good = await db('help_loads').where({ ok: true }).orderBy('id', 'desc').first('created_at')
  return { ready: Boolean(good), from: good?.created_at ?? null, ...list }
}
