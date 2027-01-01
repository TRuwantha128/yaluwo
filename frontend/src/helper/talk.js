import { toEnglish } from './local'
import { understand } from './understand'
import { planRoute } from './planner'

// "3 days in Ella with 4 friends, Rs 40,000, next weekend" becomes a route, a group, a date and a budget.
// It runs on the phone: no AI key, no cost, and nothing that is said is kept.
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const ymd = (d) => d.toISOString().slice(0, 10)
const plus = (d, n) => new Date(d.getTime() + n * 864e5)

export function budgetIn(text) {
  const t = text.toLowerCase().replace(/(\d)[, ](?=\d{3}\b)/g, '$1')
  const m = t.match(/(?:\brs\.?|\blkr|\brupees?)\s*(\d+(?:\.\d+)?)\s*(k\b|thousand|lakhs?)?/) ?? t.match(/(\d+(?:\.\d+)?)\s*(k\b|thousand|lakhs?)?\s*(?:rupees?|lkr|rs\b)/) ?? t.match(/(\d+(?:\.\d+)?)\s*(k\b|thousand|lakhs?)/) ?? t.match(/\b(\d{4,7})\b(?!\s*(?:people|friends))/)
  if (!m) return null
  const amount = Number(m[1]) * (/^lakh/.test(m[2] ?? '') ? 1e5 : m[2] ? 1000 : 1)
  // A year is not a budget
  if (amount < 1000 || (!m[2] && m[0] === m[1] && amount >= 2020 && amount <= 2040)) return null
  return { amount, each: /\b(each|per person|per head|a person|everyone pays)\b/.test(t) }
}

// The first day, when one was said. Trips start some days ahead, so nothing earlier is offered.
export function dateIn(text, { earliest, today = new Date() }) {
  const t = ` ${text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ')} `
  const first = new Date(`${earliest}T00:00:00Z`)
  const now = new Date(`${ymd(today)}T00:00:00Z`)
  const onward = (weekday, from) => plus(from, (weekday - from.getUTCDay() + 7) % 7)
  const named = MONTHS.map((m, i) => [m, i]).map(([m, i]) => [t.match(new RegExp(` (\\d{1,2})(?:st|nd|rd|th)?(?: of)? (?:${m}|${m.slice(0, 3)}) `)) ?? t.match(new RegExp(` (?:${m}|${m.slice(0, 3)}) (\\d{1,2})(?:st|nd|rd|th)? (?!days|people|friends|nights)`)), i]).find(([hit]) => hit && hit[1] >= 1 && hit[1] <= 31)
  if (named) {
    let d = new Date(Date.UTC(first.getUTCFullYear(), named[1], Number(named[0][1])))
    if (d < now) d = new Date(Date.UTC(first.getUTCFullYear() + 1, named[1], Number(named[0][1])))
    return d < first || d.getUTCMonth() !== named[1] ? null : ymd(d)
  }
  const weekday = DAYS.findIndex((d) => t.includes(` ${d} `))
  if (weekday >= 0) return ymd(onward(weekday, / next /.test(t) && plus(now, 7) > first ? plus(now, 7) : first))
  if (/ next month /.test(t)) { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)); return ymd(onward(5, d < first ? first : d)) }
  if (/ weekend /.test(t)) return ymd(onward(5, first))
  if (/ next week /.test(t)) { const d = plus(now, 7); return ymd(d < first ? first : d) }
  const month = MONTHS.findIndex((m) => new RegExp(` (?:in|for|during|early|late|next|this) ${m} `).test(t))
  if (month >= 0) {
    let d = new Date(Date.UTC(first.getUTCFullYear(), month, 1))
    if (new Date(Date.UTC(d.getUTCFullYear(), month + 1, 0)) < first) d = new Date(Date.UTC(d.getUTCFullYear() + 1, month, 1))
    return ymd(onward(5, d < first ? first : d))
  }
  return null
}

export function planFromTalk(said, { earliest, today } = {}) {
  const u = understand(said)
  const english = toEnglish(said)
  const t = ` ${english.toLowerCase()} `
  if (!u.places.length && !u.interests.length && !u.coast && !u.days && !u.districts.length) return null
  // "with 4 friends" is five people; "for 4 people" and "we are 4" are four
  const friends = t.match(/\b(?:with|and) (?:my )?(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten) (?:friends|others)\b/)
  const weAre = t.match(/\bwe are (\d{1,2})\b/)
  const people = friends && u.people ? u.people + 1 : u.people ?? (weAre ? Number(weAre[1]) : null)
  const plan = planRoute({ ...u, days: u.days })
  return {
    days: plan.days, saidDays: Boolean(u.days), people, budget: budgetIn(english), startDate: earliest ? dateIn(english, { earliest, today }) : null,
    womenOnly: /\b(women|ladies|girls|female)( only)?\b/.test(t), children: /\b(kids|children|child|baby)\b/.test(t), interests: u.interests,
    stops: plan.stops.map(({ place: p, nights, see }) => ({ name: p.name, lat: p.lat, lng: p.lng, placeId: null, placeRef: p.id, kind: p.kind, nights, see: see.map((x) => x.name) })),
  }
}
