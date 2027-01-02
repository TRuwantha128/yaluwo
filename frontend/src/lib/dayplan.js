import { INDOOR } from '../data/indoor'
import { isAway } from './abroad'
import { PLACES, PLACE_BY_ID, distanceKm, photoNear } from './places'

// The day planner (workflow section 11): from the route, its drive times and the nights, work out
// where the group is through each day, and suggest things to see where they already are.
// The organiser's changes are { start, meals, skip, notes, dry }; everything else is worked out here.
export const DEFAULT_PLAN = { start: '08:30', meals: { breakfast: true, lunch: true, dinner: true }, skip: [], notes: {}, dry: {} }

const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
export const clock = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m) % 60).padStart(2, '0')}`
const round = (m) => Math.round(m / 5) * 5
const STAY = { culture: 90, hills: 120, wildlife: 180, beach: 120, city: 90 }
const LATEST = 18 * 60 // no new visits after this

const nearestTo = (p, pool, max = 40) => {
  if (!pool.length) return null
  const best = pool.map((x) => [distanceKm(p, x), x]).sort((a, b) => a[0] - b[0])[0]
  return best[0] <= max ? best[1] : null
}
// Things to see around a stop, closest first; the stop itself counts if it is a sight
function sights(stop, used, indoors, pool) {
  return pool.map((p) => ({ p, km: distanceKm(stop, p) }))
    .filter(({ p, km }) => km < 28 && !used.has(p.id) && (!indoors || ['culture', 'city'].includes(p.kind)))
    .sort((a, b) => (a.km + (a.p.photos.length ? 0 : 6)) - (b.km + (b.p.photos.length ? 0 : 6)))
}

// pool: the places it may suggest. In another country these are the places of that country.
// flights: { lands: 'HH:MM' on the first day, by: 'HH:MM' at the airport on the last day }
export function buildDays({ stops, legs = [], plan, startTime = null, pool = isAway(stops) ? [] : PLACES, flights = null }) {
  const away = isAway(stops)
  const { start, meals, skip, notes, dry } = { ...DEFAULT_PLAN, ...plan, meals: { ...DEFAULT_PLAN.meals, ...plan?.meals } }
  // The place for a rainy day is kept for that day
  const indoor = Object.fromEntries(Object.entries(dry).map(([n, name]) => [n, INDOOR.find((p) => p.name === name)]))
  const used = new Set([...skip, ...Object.values(indoor).map((p) => p?.placeId).filter(Boolean)])
  const days = []
  let at = 0
  let nightsHere = Number(stops[0]?.nights) || 0
  const total = stops.reduce((n, s) => n + (Number(s.nights) || 0), 0) + 1

  const visit = (day, stop, from, until) => {
    // Fit sights between two times; returns when the group is free again
    let t = from
    while (t < until - 45) {
      const next = sights(stop, used, day.dry, pool)[0]
      if (!next) break
      const go = Math.max(10, round((next.km * 1.35 / 30) * 60))
      const stay = STAY[next.p.kind] ?? 90
      if (t + go + stay * 0.7 > until) break
      used.add(next.p.id)
      day.items.push({ time: t + (next.km < 1 ? 0 : go), kind: 'visit', title: next.p.name, place: next.p, text: next.p.about, km: next.km })
      t += go + stay
    }
    return t
  }

  for (let d = 0; d < total; d++) {
    const day = { n: d + 1, items: [], note: notes[d + 1] ?? '', dry: dry[d + 1] ?? '' }
    const here = stops[at]
    // The first day starts when the group meets
    const wake = mins(d === 0 && startTime ? startTime : start)
    if (d === 0 && flights?.lands) day.items.push({ time: mins(flights.lands), kind: 'fly', title: 'The last plane lands', text: 'Passport and bags take about an hour and a half.' })
    if (meals.breakfast && wake <= 10 * 60 + 30 && !(d === 0 && flights?.lands)) day.items.push({ time: wake - 45, kind: 'meal', title: 'Breakfast', text: here.name })
    let t = wake
    let lunch = !meals.lunch || wake >= 13 * 60

    const drives = nightsHere <= 0 && at < stops.length - 1
    if (drives) {
      do {
        const leg = legs[at]
        const road = leg?.minutes ?? round(distanceKm(stops[at], stops[at + 1]) * 1.35 / 35 * 60)
        // Far away in another country people take a train or a plane, not a van: with the way to the station or airport
        const far = away && leg?.km > 200
        const minutes = far ? Math.min(road, round(leg.km > 600 ? 210 + (leg.km / 750) * 60 : 90 + (leg.km / 170) * 60)) : road
        const to = stops[at + 1]
        day.items.push({ time: t, kind: 'drive', title: away ? `Go to ${to.name}` : `Drive to ${to.name}`, text: far ? `${Math.round(leg.km)} km. By train or plane often about ${Math.round(minutes / 60)} hours. Check the real time.` : `${leg ? `${Math.round(leg.km)} km, ` : ''}about ${Math.floor(minutes / 60) ? `${Math.floor(minutes / 60)} h ` : ''}${Math.round(minutes % 60)} min` })
        const noon = 12 * 60 + 30
        if (!lunch && t < noon - 30 && t + minutes > noon + 30) {
          // Where on the road is the group at 12:30?
          const f = (noon - t) / minutes
          const point = { lat: stops[at].lat + (to.lat - stops[at].lat) * f, lng: stops[at].lng + (to.lng - stops[at].lng) * f }
          const near = nearestTo(point, pool)
          day.items.push({ time: noon, kind: 'meal', title: 'Lunch on the way', text: near ? `Around ${near.name}` : 'Roughly halfway', place: near })
          lunch = true
          t += 60
        }
        t = round(t + minutes)
        at++
        nightsHere = Number(stops[at].nights) || 0
        if (nightsHere === 0 && at < stops.length - 1) t = visitQuick(day, stops[at], t, used, pool)
      } while (nightsHere === 0 && at < stops.length - 1)
      day.items.push({ time: t, kind: 'arrive', title: `Arrive in ${stops[at].name}`, text: '' })
      t += 30
    }
    const place = stops[at]
    const last = d === total - 1
    // A rainy day: the indoor place the group chose comes first, then only sights with a roof or a short walk
    let inside = indoor[d + 1]
    const goInside = () => {
      if (!inside) return
      const km = distanceKm(place, inside)
      const go = Math.max(10, round((km * 1.35 / 30) * 60))
      day.items.push({ time: t + go, kind: 'visit', title: inside.name, place: PLACE_BY_ID[inside.placeId], km })
      t += go + 90
      inside = null
    }
    if (!lunch) {
      if (t < 11 * 60) goInside()
      if (t < 12 * 60) t = visit(day, place, t, 12 * 60 + 45)
      const eat = Math.max(round(t), 12 * 60 + 30)
      if (eat < 15 * 60) {
        day.items.push({ time: eat, kind: 'meal', title: 'Lunch', text: place.name })
        t = eat + 60
      }
    }
    if (t < 16 * 60 + 30) goInside()
    // On the last day the first flight home decides when it is over
    const by = last && flights?.by ? mins(flights.by) : null
    t = visit(day, place, t, last ? Math.min(16 * 60, by ?? 16 * 60) : LATEST)
    if (by != null) { day.items = day.items.filter((x) => x.time < by); day.items.push({ time: by, kind: 'fly', title: 'Be at the airport', text: 'Three hours before the first flight home.' }) }
    else if (last) day.items.push({ time: Math.max(round(t), 16 * 60), kind: 'end', title: 'The trip ends', text: place.name })
    else {
      if (meals.dinner) day.items.push({ time: Math.max(19 * 60 + 15, round(t + 30)), kind: 'meal', title: 'Dinner', text: place.name })
      day.items.push({ time: Math.max(21 * 60 + 30, Math.min(23 * 60 + 45, Math.max(...day.items.map((x) => x.time)) + 45)), kind: 'sleep', title: `Night in ${place.name}`, text: '' })
      nightsHere--
    }
    day.items.sort((a, b) => a.time - b.time)
    day.place = place.name
    day.at = { lat: place.lat, lng: place.lng }
    day.photo = away ? null : (place.placeRef && PLACE_BY_ID[place.placeRef]?.photos[0]?.src) || photoNear(place)
    day.late = day.items.some((i) => i.kind === 'arrive' && i.time > 19 * 60)
    days.push(day)
  }
  return days
}
// A stop on the way with no night: one sight, then on
function visitQuick(day, stop, t, used, pool) {
  const own = sights(stop, used, day.dry, pool).find(({ km }) => km < 6)
  if (!own || t > 16 * 60) return t
  used.add(own.p.id)
  day.items.push({ time: t, kind: 'visit', title: own.p.name, place: own.p, text: own.p.about, km: own.km })
  return t + (STAY[own.p.kind] ?? 90)
}

// A calendar file that Google, Apple and Outlook calendars can open
// shift: hours that the clock of the trip is ahead of Sri Lanka
export function calendarFile({ title, startDate, days, url, shift = 0 }) {
  const esc = (s) => String(s).replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n')
  const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '')
  const utc = (day, m) => new Date(new Date(`${startDate}T00:00:00+05:30`).getTime() + (day * 1440 + m - shift * 60) * 60000).toISOString().replace(/[-:]|\.\d{3}/g, '')
  const length = { drive: 60, visit: 90, meal: 60 }
  const events = days.flatMap((d) => d.items.filter((i) => length[i.kind]).map((i, n) => ['BEGIN:VEVENT', `UID:${startDate}-${d.n}-${n}@yaluwo`, `DTSTAMP:${stamp}`, `DTSTART:${utc(d.n - 1, i.time)}`, `DTEND:${utc(d.n - 1, i.time + length[i.kind])}`, `SUMMARY:${esc(i.title)}`, `DESCRIPTION:${esc(`${title}. ${i.text ?? ''} ${url ?? ''}`)}`, `LOCATION:${esc(i.place?.name ?? d.place)}`, 'END:VEVENT']))
  // Lines longer than 75 characters must be folded
  const fold = (l) => l.match(/.{1,70}/gu)?.join('\r\n ') ?? l
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Yaluwo//Trip//EN', ...events.flat(), 'END:VCALENDAR'].map(fold).join('\r\n')
}
