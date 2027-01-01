import { EVENTS, HOLIDAYS } from '../data/holidays'
import { distanceKm, PLACE_BY_ID } from './places'

const weekday = (d) => new Date(`${d}T00:00:00Z`).getUTCDay()
const step = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10)
const off = (d) => [0, 6].includes(weekday(d)) || HOLIDAYS.some(([x]) => x === d)

// Three or more free days in a row around a holiday
export function longWeekend(date) {
  let from = date
  let to = date
  while (off(step(from, -1))) from = step(from, -1)
  while (off(step(to, 1))) to = step(to, 1)
  const days = Math.round((Date.parse(to) - Date.parse(from)) / 864e5) + 1
  return days >= 3 ? { from, to, days } : null
}

// What the dates of a trip run into, and which events are close to its stops
export function onTheseDays(from, to, stops = []) {
  const holidays = HOLIDAYS.filter(([d]) => d >= from && d <= to).map(([date, name, kind]) => ({ date, name, kind }))
  const near = (e) => !e.places || e.places.some((id) => PLACE_BY_ID[id] && stops.some((s) => distanceKm(s, PLACE_BY_ID[id]) < 15))
  const events = EVENTS.filter((e) => e.from <= to && e.to >= from && near(e))
  const long = holidays.map((h) => longWeekend(h.date)).find(Boolean) ?? null
  return { holidays, events, long }
}

