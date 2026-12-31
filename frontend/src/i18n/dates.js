import { LOCALE, lang } from './runtime.js'

// Dates in the chosen language. Chrome has no Sinhala dates built in, so those names are here.
const MONTHS = ['ජනවාරි', 'පෙබරවාරි', 'මාර්තු', 'අප්‍රේල්', 'මැයි', 'ජූනි', 'ජූලි', 'අගෝස්තු', 'සැප්තැම්බර්', 'ඔක්තෝබර්', 'නොවැම්බර්', 'දෙසැම්බර්']
const SHORT = ['ජන', 'පෙබ', 'මාර්තු', 'අප්‍රේල්', 'මැයි', 'ජූනි', 'ජූලි', 'අගෝ', 'සැප්', 'ඔක්', 'නොවැ', 'දෙසැ']
const DAYS = ['ඉරිදා', 'සඳුදා', 'අඟහරු', 'බදාදා', 'බ්‍රහස්', 'සිකුරා', 'සෙනසු']

export function formatDate(date, options) {
  const d = new Date(date)
  if (lang !== 'si') return d.toLocaleDateString(LOCALE, options)
  const o = options.dateStyle ? { year: 'numeric', month: 'long', day: 'numeric' } : options
  const month = o.month && (o.month === 'long' ? MONTHS : SHORT)[d.getMonth()]
  const main = [o.year && d.getFullYear(), month, o.day && d.getDate()].filter(Boolean).join(' ')
  return [o.weekday && DAYS[d.getDay()], main].filter(Boolean).join(', ')
}

// "31 Dec, 14:05": always Sri Lanka time, the time the trip runs on
export function formatDateTime(date) {
  const clock = new Date(date).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Colombo' })
  const here = new Date(new Date(date).toLocaleString('en-US', { timeZone: 'Asia/Colombo' }))
  return `${formatDate(here, { weekday: 'short', day: 'numeric', month: 'short' })}, ${clock}`
}
