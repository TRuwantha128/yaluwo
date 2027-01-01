import { CHECKED, STATIONS, TRAINS } from '../data/trains'
import { distanceKm } from './places'
import { dayAfter } from './rain'

const weekday = (date) => new Date(`${date}T00:00:00Z`).getUTCDay()
export const trainsOn = (date, to) => TRAINS.filter((t) => t.to === to && t.days.includes(weekday(date)))
// The notice on the page gets stronger when nobody has checked the times for a while
export const daysSinceCheck = (today) => Math.round((Date.parse(today) - Date.parse(CHECKED)) / 864e5)
export function minus(time, minutes) {
  const m = Number(time.slice(0, 2)) * 60 + Number(time.slice(3)) - minutes
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

const near = (stop, id, km) => distanceKm(stop, STATIONS[id]) < km
// The part of a trip where the group could take the train, and on which date
export function trainPart({ stops, startDate }) {
  let day = 0
  for (let i = 0; i < stops.length - 1; i++) {
    day += Number(stops[i].nights) || 0
    const [a, b] = [stops[i], stops[i + 1]]
    const hills = (s) => near(s, 'nanuoya', 22)
    const end = (s) => near(s, 'ella', 12) || near(s, 'badulla', 8)
    const to = (hills(a) || near(a, 'kandy', 12)) && end(b) ? 'badulla' : end(a) && (hills(b) || near(b, 'kandy', 12)) ? 'nanuoya' : null
    if (to) return { from: a, stop: b, to, viaKandy: near(a, 'kandy', 12) || near(b, 'kandy', 12), date: startDate ? dayAfter(startDate, day) : null }
  }
  return null
}
