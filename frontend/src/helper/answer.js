import { get, post } from '../api/client'
import { tr } from '../i18n/runtime.js'
import { listTrips } from '../api/trips'
import { DISTRICT_BY_ID, KIND_LABELS, PLACES, distanceKm, nearestPlaces } from '../lib/places'
import { rs } from '../lib/format'
import { understand } from './understand'
import { inCoast, planRoute, tagsOf } from './planner'
import { MONTHS, goodMonths, inSeason, seasonText } from './season'

// Every answer is { text, places?, route?, trips?, article?, links?, chips?, tel? }.
// Facts come from Yaluwo's own places, trips, prices and help pages, so nothing is made up.
// A language model (if the server has a key) only answers what this file cannot.

const hm = (min) => (min < 60 ? `${min} min` : min % 60 ? `${Math.floor(min / 60)} h ${`${min % 60} min`}` : `${min / 60} h`)
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`)
const LIKES = { Relaxed: 'a slow day', Hills: 'cool hills', Beach: 'the beach', Surf: 'surfing', Food: 'eating well', Culture: 'history and temples', 'Train ride': 'train rides' }
const STATUS = { DRAFT: 'still a draft', UNDER_REVIEW: 'being checked by Yaluwo', OPEN: 'open for people to join', FULL: 'full', BOOKING: 'booking transport', PAYMENT_DUE: 'waiting for payments', CONFIRMED: 'confirmed', ONGOING: 'happening now', COMPLETED: 'finished', CLOSED: 'closed', CANCELLED: 'cancelled' }

const COMMON = new Set('where what which when best good nice place places some near nearby around want like love show find tell about with from have this that these there them they your sri lanka visit going days people great most much things could would should world small large long very time town only open next year january february march april june july august september october november december'.split(' '))

export function findPlaces(u, limit = 12) {
  // Words that are in a place's own description count most: "elephants", "lighthouse", "whale"
  const keys = [...new Set(u.words.trim().split(/\s+/).filter((w) => w.length > 3 && !COMMON.has(w)).map((w) => w.replace(/s$/, '')))]
  const said = (p) => keys.filter((k) => new RegExp(`\\b${k}`).test(`${p.name} ${p.about}`.toLowerCase())).length
  const strict = u.kinds.length || u.interests.length || PLACES.some(said)
  return PLACES.map((p) => {
    let s = 0
    const tags = tagsOf(p).filter((t) => u.interests.includes(t)).length
    s += tags * 3 + (u.kinds.includes(p.kind) ? 3 : 0) + said(p) * 4
    if (strict && s === 0) return [0, p]
    if (u.districts.length && !u.districts.includes(p.district)) return [0, p]
    if (u.coast && !inCoast(p, u.coast)) return [0, p]
    if (u.places.length && !u.districts.length) {
      const km = Math.min(...u.places.map((x) => distanceKm(x, p)))
      if (km > 60 || km === 0) return [0, p]
      s += 4 - km / 15
    }
    if (u.month && !inSeason(p, u.month)) return [0, p]
    if (!strict && !u.districts.length && !u.coast && !u.month && !u.places.length) return [0, p]
    return [s + 1 + (p.photos.length ? Math.min(p.photos.length, 4) * 0.35 : -2), p]
  }).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]).slice(0, limit).map(([, p]) => p)
}

async function weather(places) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${places.map((p) => p.lat).join(',')}&longitude=${places.map((p) => p.lng).join(',')}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=4&timezone=Asia%2FColombo`
  const json = await fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(new Error('weather'))))
  return (Array.isArray(json) ? json : [json]).map((r, i) => ({ place: places[i], days: r.daily.time.map((date, n) => ({ date, max: Math.round(r.daily.temperature_2m_max[n]), min: Math.round(r.daily.temperature_2m_min[n]), rain: r.daily.precipitation_probability_max[n] })) }))
}

let helpCache
const help = () => (helpCache ??= get('/help').then((r) => r.articles).catch(() => { helpCache = null; return [] }))
const STOP = new Set('the a an is are my i to do does how what when can and or of for in on it you your with if me we be get not about was will from yaluwo please tell'.split(' '))
const stem = (w) => w.replace(/(ing|ed|es|s)$/, '')
async function helpFor(words) {
  const q = [...new Set(words.split(' ').filter((w) => w.length > 1 && !STOP.has(w)).map(stem))]
  const rows = (await help()).map((a) => {
    const title = a.title.toLowerCase().split(/\W+/).map(stem)
    const body = a.body.toLowerCase().split(/\W+/).map(stem)
    return [q.reduce((s, w) => s + (title.includes(w) ? 3 : 0) + (body.includes(w) ? 1 : 0), 0), a]
  }).sort((a, b) => b[0] - a[0])
  return rows[0]?.[0] >= 2 ? rows[0][1] : null
}

const routeAnswer = (plan, text) => ({ text, route: plan.stops, chips: ['How much will it cost for 4 people?', 'Make it one day longer'] })

async function price(stops, seats) {
  const r = await post('/routes/compute', { stops: stops.map((s) => ({ name: s.place.name, lat: s.place.lat, lng: s.place.lng, nights: s.nights })), seats })
  return { r, best: r.prices?.[0] }
}

async function mine(u, user) {
  if (!user) return { text: 'Log in first, then I can look at your own trips, ID check and payments.', links: [['Log in', '/login'], ['Create an account', '/signup']] }
  if (/\b(id|nic|verif\w*|approv\w*|selfie|face)\b/.test(u.words)) {
    if (user.verified) return { text: 'Your ID is approved. You can join and host trips.', links: [['Find trips', '/trips'], ['Create a trip', '/trips/new']] }
    return { text: 'Your ID is not approved yet. The page below shows whether we are still checking it or need something from you.', links: [['See my ID check', '/verify']] }
  }
  if (/\b(pay\w*|paid|refund\w*|receipt\w*|money)\b/.test(u.words)) return { text: 'Your receipts, bank slips and refunds are all on one page.', links: [['Open my payments', '/me/payments']] }
  const { trips } = await get('/me/trips')
  const active = trips.filter((t) => !['COMPLETED', 'CLOSED', 'CANCELLED'].includes(t.status))
  if (!active.length) return { text: 'You have no trips coming up.', links: [['Find a trip to join', '/trips'], ['Create one', '/trips/new']] }
  return {
    text: active.slice(0, 4).map((t) => `${t.title} is ${STATUS[t.status] ?? t.status.toLowerCase()}${t.startDate ? `, starting ${t.startDate}` : ''}.${t.next ? ` Next: ${t.next.text}` : ''}`).join('\n'),
    links: active.slice(0, 3).map((t) => [t.title, `/trips/${t.code}`]),
  }
}

export async function answer(text, { user = null, last = null, config = null, history = [] } = {}) {
  const u = understand(text)
  const w = u.words
  const has = (re) => re.test(w)
  const place = u.places[0]

  if (has(/\b(accident|emergency|ambulance|police|sos|robbed|injured|hurt|attack\w*|unsafe|danger|drowning|help me now)\b/))
    return { text: 'If someone is in danger, call now. On a trip, the SOS button on your trip page also sends your location to the Yaluwo team.', tel: [['Police', '119'], ['Suwa Seriya ambulance', '1990']], links: [['Help near me', '/help-near'], ['My trips', '/me'], ['Write to the team', '/help']] }

  if (has(/\b(hospital\w*|doctor\w*|clinic|pharmac\w*|medicine|sick|fever|police station)\b/))
    return { text: 'This page shows the nearest hospital, police station and pharmacy, with phone numbers and the way there.', tel: [['Suwa Seriya ambulance', '1990']], links: [['Help near me', '/help-near']] }

  if (has(/\b(human|real person|talk to someone|contact|agent|complain\w*|support team|customer service)\b/))
    return { text: 'You can write to the Yaluwo team. Each message gets a ticket number and a person answers it.', links: [['Write to the team', '/help']] }

  if (!place && has(/^ (hi|hello|hey|ayubowan|good (morning|afternoon|evening)|thanks?|thank you|ok|okay)\b/) && w.trim().split(' ').length <= 4)
    return has(/thank/) ? { text: 'You are welcome. Anything else about your trip?' } : { text: `Hello${user ? ` ${user.firstName}` : ''}. Ask me about a place, a route, a price or how Yaluwo works.`, chips: STARTERS }

  // Follow-ups on the route just shown
  if (last?.route && !u.places.length) {
    const longer = w.match(/\b(longer|more days?|extra day|add a day)\b/)
    const shorter = w.match(/\b(shorter|fewer days?|less days?)\b/)
    if (longer || shorter) {
      const stops = last.route.map((s) => ({ ...s }))
      const i = longer ? stops.length - 1 : stops.findLastIndex((s) => s.nights > 1)
      if (i > 0) {
        stops[i].nights += longer ? 1 : -1
        return { text: `Done: ${stops[i].nights} ${stops[i].nights === 1 ? 'night' : 'nights'} in ${stops[i].place.name} now.`, route: stops, chips: ['How much will it cost for 4 people?'] }
      }
      return { text: 'Each stop already has one night. Take a stop out on the map to make it shorter.', route: stops }
    }
  }

  const askPrice = has(/\b(how much|cost\w*|price\w*|fare|budget|cheap\w*|rs|rupees)\b/)
  const askWay = has(/\b(how far|distance|how long|drive|driving|km|kilomet\w+|travel time)\b/)
  if ((askPrice || askWay) && (u.places.length >= 2 || (last?.route && !u.places.length))) {
    const stops = u.places.length >= 2 ? u.places.map((p, i) => ({ place: p, nights: i === 0 ? 0 : askPrice ? 1 : 0, see: [] })) : last.route
    const seats = Math.max(1, Math.min(60, u.people ?? 4))
    const { r, best } = await price(stops, seats)
    const way = `${list(stops.map((s) => s.place.name))}: about ${Math.round(r.totalKm)} km and ${hm(r.totalMinutes)} of driving${r.source === 'ESTIMATE' ? ' (a straight-line estimate)' : ''}.`
    const cost = best ? ` For ${seats} people in one ${best.name.toLowerCase()}, transport is about ${rs(Math.round(best.perPersonWithFee))} each, booking fee included. Drivers send their own offers near that price. Rooms and food are extra.` : ` No vehicle on our price list takes ${seats} people.`
    return { text: way + (askPrice ? cost : ''), route: stops, chips: askPrice ? [] : [`How much for ${seats} people?`] }
  }

  if (has(/\b(my|am i|have i|did i)\b/) && has(/\b(trips?|id|nic|verif\w*|approved|payments?|refunds?|bookings?|account|selfie|receipts?)\b/) && !has(/\b(how|cancel|change|delete|forgot|why)\b/)) return mine(u, user)

  if (has(/\b(weather|rain\w*|forecast|temperature|hot|cold)\b/) && place && !has(/\bbest time\b/)) {
    try {
      const rows = await weather(u.places.slice(0, 3))
      return { text: `The next days in ${list(rows.map((x) => x.place.name))}. Usually at its best: ${rows.map((x) => `${rows.length > 1 ? `${x.place.name}, ` : ''}${seasonText(x.place)}`).join('; ')}.`, weather: rows, places: u.places.slice(0, 3) }
    } catch {
      return { text: `The weather service did not answer. ${place.name} is usually at its best: ${seasonText(place)}.`, places: [place] }
    }
  }

  if (place && has(/\b(best time|best month|season|when (should|to|can|is)|which month|good time)\b/)) {
    const m = u.month
    return { text: `${tr(place.name)}: ${goodMonths(place).length === 12 ? 'good all year' : `usually best from ${seasonText(place)}`}.${m ? ` ${MONTHS[m - 1]} is ${inSeason(place, m) ? 'inside' : 'outside'} that season.` : ''} ${tr(place.about)}`, places: [place], season: place }
  }

  // Just two places: "Kandy to Ella"
  if (u.places.length >= 2 && !u.interests.length && !u.days && !has(/\b(plan|trip|itinerary|near|nearby|around|visit)\b/)) return answer(`how far ${text}`, { user, last, config, history })

  const askTrips = has(/\b(open trips?|find (me )?a? ?trips?|join|groups?|trips? (to|in|near|for)|any trips?|which trips?|seats?)\b/) && !has(/\b(plan|itinerary|create|make|how)\b/)
  if (askTrips) {
    const trips = await listTrips({ place: place?.name, month: undefined })
    const hits = trips.filter((t) => !u.month || Number(t.startDate?.slice(5, 7)) === u.month).slice(0, 4)
    const where = `${place ? ` through ${place.name}` : ''}${u.month ? ` in ${MONTHS[u.month - 1]}` : ''}`
    if (hits.length) return { text: `${hits.length === 1 ? 'One open trip' : `${hits.length} open trips`}${where}.`, trips: hits, links: [['See all trips', '/trips']] }
    return { text: `No open trips${where} right now. You can start one and let others join.`, links: [['Create a trip', place ? `/trips/new?place=${place.id}` : '/trips/new'], ['See all trips', '/trips']] }
  }

  const askPlan = has(/\b(plan|itinerary|route|trip|tour|holiday|vacation|visit)\b/) && (u.days || u.interests.length || u.places.length || u.coast || u.month)
  if ((askPlan || (u.days && w.trim().split(' ').length <= 3) || (u.days && (u.interests.length || u.places.length || u.coast))) && !has(/\b(refund|cancel\w*|pay\w*)\b/)) {
    const plan = planRoute(u)
    const where = plan.stops.slice(1).map((s) => s.place.name)
    const off = u.month ? plan.stops.slice(1).filter((s) => !inSeason(s.place, u.month)).map((s) => s.place.name) : []
    return routeAnswer(plan, `${plan.days} days from ${plan.stops[0].place.name}: ${list(where)}.${off.length ? ` ${list(off)} can be wet in ${MONTHS[u.month - 1]}.` : ''}${u.days ? '' : ' Tell me how many days you have and I will change it.'}`)
  }

  const helpish = has(/\b(refund\w*|cancel\w*|pay\w*|verif\w*|id|nic|passport|selfie|code|otp|password|account|login|log in|sign up|register|driver|commission|fee|fees|safe|safety|deposit|dispute|receipt|delete|privacy|yaluwo|how does|how do i|bank|slip|partner|guide)\b/)
  if (helpish && !place && !u.kinds.length) {
    const a = await helpFor(w)
    if (a) return { article: a, text: '', links: [['Open the help page', '/help']] }
  }

  // One named place: everything we know about it
  if (place && u.places.length === 1 && !u.interests.length && !has(/\b(near|nearby|around|close to)\b/)) {
    const near = nearestPlaces(place, 3)
    return { text: `${place.about} It is in ${DISTRICT_BY_ID[place.district].name} District. Best time: ${seasonText(place).toLowerCase() === 'good all year' ? 'all year' : seasonText(place)}.`, places: [place], season: place, near, chips: [`Weather in ${place.name}`, `Open trips to ${place.name}`, `Plan 4 days with ${place.name}`] }
  }

  const found = findPlaces(u, 6)
  if (found.length) {
    const what = u.kinds.length ? u.kinds.map((k) => KIND_LABELS[k].toLowerCase()).join(' and ') : u.interests.length ? `places for ${list(u.interests.map((x) => LIKES[x] ?? x.toLowerCase()))}` : 'places'
    const What = what[0].toUpperCase() + what.slice(1)
    const where = place && !u.districts.length ? ` near ${list(u.places.map((p) => p.name))}` : u.districts.length ? ` in ${list(u.districts.map((d) => DISTRICT_BY_ID[d].name))}` : u.coast ? ` in the ${u.coast}` : ''
    return { text: `${tr(What)}${where}${u.month ? ` that are usually good in ${MONTHS[u.month - 1]}` : ''}:`, places: found, chips: [`Plan 5 days with ${found[0].name}`] }
  }

  // Not something Yaluwo's own data can answer: ask the language model, if there is one
  if (config?.assistant) {
    try {
      const facts = [...u.places, ...PLACES.filter((p) => p.photos.length)].slice(0, 60)
      const r = await post('/assistant/chat', { messages: [...history.slice(-6).slice(Math.max(0, history.slice(-6).findIndex((m) => m.role === 'user'))), { role: 'user', text: text.slice(0, 600) }], places: facts.map((p) => ({ id: p.id, name: p.name, about: p.about, season: seasonText(p) })) })
      return { text: r.text, places: r.places.map((id) => PLACES.find((p) => p.id === id)).filter(Boolean), ai: true }
    } catch {
      /* fall through to the plain answer */
    }
  }
  const a = await helpFor(w)
  if (a) return { article: a, text: '', links: [['Open the help page', '/help']] }
  return { text: 'I did not understand that one. Name a place, say what you like and how many days you have, or write to the team.', chips: STARTERS, links: [['Write to the team', '/help']] }
}

export const STARTERS = ['5 days, hills and one beach', 'Where can I see elephants?', 'How far is Kandy from Ella?', 'How do refunds work?']
