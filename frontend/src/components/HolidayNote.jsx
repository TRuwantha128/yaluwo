import { Link } from 'react-router-dom'
import { CalendarHeart } from 'lucide-react'
import { formatDate } from '../i18n/dates.js'
import { tr } from '../i18n/runtime.js'
import { onTheseDays } from '../lib/holidays'

const nice = (d) => formatDate(new Date(`${d}T00:00:00`), { weekday: 'short', day: 'numeric', month: 'short' })

// On the trip and in the form: what the dates run into
export default function HolidayNote({ from, to, stops, className = '' }) {
  if (!from || !to) return null
  const { holidays, events, long } = onTheseDays(from, to, stops)
  if (!holidays.length && !events.length) return null
  const poya = holidays.some((h) => h.kind === 'poya')
  return (
    <div className={`rounded-3xl bg-accent-soft p-5 ${className}`}>
      <p className="flex items-center gap-2 font-bold"><CalendarHeart className="h-5 w-5" /> <span>Special days on these dates</span></p>
      <ul className="mt-2 space-y-1.5">
        {holidays.map((h) => <li key={h.date}><b>{nice(h.date)}</b>: <span>{h.name}</span></li>)}
        {events.map((e) => <li key={e.id}><b>{e.name}</b>{!e.sure && <> <span className="text-sm">(dates not announced yet)</span></>}. <span>{e.text}</span></li>)}
      </ul>
      {poya && <p className="mt-2">On a Poya day no alcohol is sold, many shops close and temples are full. Wear white or light clothes to a temple.</p>}
      {long && <p className="mt-2">{`It is a long weekend (${tr(`${long.days} days`)}). Book rooms and trains early, and leave before the traffic.`}</p>}
      <Link to="/calendar" className="mt-3 inline-block font-semibold text-brand underline underline-offset-4">See the whole year</Link>
    </div>
  )
}
