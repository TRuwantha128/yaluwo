import { DISTRICT_BY_ID } from '../lib/places'

// When each place is usually at its best (months 1 to 12). Sri Lanka has two monsoons,
// so the south-west and the east take turns. These are general patterns, not a forecast.
const span = (a, b) => {
  const out = []
  for (let m = a; ; m = (m % 12) + 1) {
    out.push(m)
    if (m === b) return out
  }
}
const REGION = {
  southwest: [['colombo', 'gampaha', 'kalutara', 'galle', 'matara', 'hambantota', 'ratnapura', 'kegalle'], span(12, 4)],
  hills: [['kandy', 'nuwara-eliya', 'badulla'], span(1, 4)],
  east: [['ampara', 'batticaloa', 'trincomalee', 'mullaitivu', 'monaragala'], span(4, 9)],
  middle: [['matale', 'anuradhapura', 'polonnaruwa', 'kurunegala', 'puttalam'], span(1, 9)],
  north: [['jaffna', 'kilinochchi', 'mannar', 'vavuniya'], span(1, 9)],
}
// Places with a season of their own
const OWN = {
  arugam: span(5, 9), pasikudah: span(5, 10), 'pigeon-island': span(3, 10), mirissa: span(11, 4), adams: span(12, 5),
  minneriya: span(7, 10), bundala: span(11, 3), kalpitiya: span(5, 10), yala: span(2, 7), wilpattu: span(2, 10), udawalawe: span(1, 12),
}

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export function goodMonths(place) {
  if (OWN[place.id]) return OWN[place.id]
  return Object.values(REGION).find(([ids]) => ids.includes(place.district))?.[1] ?? span(1, 12)
}

export function seasonText(place) {
  const m = goodMonths(place)
  if (m.length === 12) return 'Good all year'
  return `${MONTHS[m[0] - 1]} to ${MONTHS[m.at(-1) - 1]}`
}

export const inSeason = (place, month) => goodMonths(place).includes(month)
export const districtName = (p) => DISTRICT_BY_ID[p.district].name
