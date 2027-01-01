import { INDOOR } from '../data/indoor'
import { distanceKm } from './places'

export const FORECAST_DAYS = 16
const OUTSIDE = ['hills', 'beach', 'wildlife']

// "2027-01-31" + 1 = "2027-02-01"
export const dayAfter = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10)

// Where the group sleeps each day; the last day is the last stop
export function dayPlaces(stops) {
  const out = []
  stops.forEach((s) => { for (let i = 0; i < (Number(s.nights) || 0); i++) out.push(s) })
  return [...out, stops[stops.length - 1]]
}

// dry | wet (a real chance of losing a few hours) | storm (not safe for hikes, falls or boats)
export function rainLevel({ code = 0, chance = 0, mm = 0 }) {
  if (mm >= 50 || (code >= 95 && chance >= 50)) return 'storm'
  return (chance >= 60 && mm >= 5) || (code >= 95 && mm >= 5) ? 'wet' : 'dry'
}

export function rainDays({ stops, startDate, days, forecast }) {
  const planned = new Set(days.flatMap((d) => d.items.map((x) => x.place?.id)).filter(Boolean))
  return dayPlaces(stops).flatMap((stop, i) => {
    const date = dayAfter(startDate, i)
    const f = forecast[i]?.[date]
    const level = f && rainLevel(f)
    if (!level || level === 'dry') return []
    const outside = (days[i]?.items ?? []).filter((x) => x.kind === 'visit' && OUTSIDE.includes(x.place?.kind)).map((x) => x.place)
    const ideas = INDOOR.filter((p) => !planned.has(p.placeId)).map((p) => ({ ...p, km: distanceKm(stop, p) })).filter((p) => p.km < 25).sort((a, b) => a.km - b.km).slice(0, 3)
    return [{ n: i + 1, date, stop, level, ...f, outside, ideas }]
  })
}

// One free request for every place of the trip: https://open-meteo.com (CC BY 4.0)
export async function getForecast(stops) {
  const places = dayPlaces(stops)
  const list = (k) => places.map((p) => Number(p[k]).toFixed(3)).join(',')
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${list('lat')}&longitude=${list('lng')}&daily=weather_code,precipitation_sum,precipitation_probability_max&timezone=Asia%2FColombo&forecast_days=${FORECAST_DAYS}`, { signal: AbortSignal.timeout(15000) })
  if (!r.ok) throw new Error('No forecast')
  const data = await r.json()
  return (Array.isArray(data) ? data : [data]).map(({ daily }) => Object.fromEntries(daily.time.map((t, i) => [t, { code: daily.weather_code[i] ?? 0, mm: daily.precipitation_sum[i] ?? 0, chance: daily.precipitation_probability_max[i] ?? 0 }])))
}
