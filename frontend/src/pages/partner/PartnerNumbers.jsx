import { useEffect, useState } from 'react'
import { Star } from 'lucide-react'
import { get } from '../../api/client'
import { rs } from '../../lib/format'
import { formatDate } from '../../i18n/dates.js'
import { tr } from '../../i18n/runtime.js'

const monthName = (m, month = 'short') => formatDate(new Date(`${m}-15T12:00:00`), { month, ...(month === 'long' && { year: 'numeric' }) })

// One colour, one scale: what the partner keeps from each month's trips
function Bars({ months }) {
  const [at, setAt] = useState(months.length - 1)
  const top = Math.max(...months.map((m) => m.net))
  const m = months[at]
  return (
    <figure>
      <figcaption aria-live="polite"><span className="text-sm text-muted">{monthName(m.month, 'long')}</span><b className="block text-3xl tracking-tight">{rs(m.net)}</b><span className="text-sm text-muted">{m.trips === 1 ? '1 trip' : `${m.trips} trips`}</span></figcaption>
      <div className="mt-5 flex h-36 items-end gap-2 border-b border-line">{months.map((x, i) => (
        <button key={x.month} type="button" aria-pressed={i === at} aria-label={`${monthName(x.month, 'long')}: ${rs(x.net)}, ${tr(x.trips === 1 ? '1 trip' : `${x.trips} trips`)}`} onClick={() => setAt(i)} onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} className="group flex h-full flex-1 items-end justify-center">
          <span className={`w-full max-w-10 rounded-t ${i === at ? 'bg-brand' : 'bg-brand/45 group-hover:bg-brand/70'}`} style={{ height: x.net ? `${Math.max(3, (x.net / top) * 100)}%` : 0 }} />
        </button>
      ))}</div>
      <div className="mt-2 flex gap-2" aria-hidden>{months.map((x, i) => <span key={x.month} className={`flex-1 text-center text-xs ${i === at ? 'font-bold' : 'text-muted'}`}>{monthName(x.month)}</span>)}</div>
    </figure>
  )
}

export default function PartnerNumbers() {
  const [s, setS] = useState(null)
  useEffect(() => { get('/partner/stats').then(setS).catch(() => null) }, [])
  if (!s) return null
  const any = s.months.some((m) => m.trips) || s.answered > 0 || s.offers || s.rating != null
  return (
    <section className="mt-8 rounded-3xl bg-surface p-6 ring-1 ring-line">
      <h2 className="text-lg font-bold">Your last 6 months</h2>
      {!any ? <p className="mt-3 text-sm text-muted">Your numbers start with your first request.</p> : (
        <div className="mt-5 grid gap-8 md:grid-cols-[1.4fr_1fr]">
          {s.months.some((m) => m.net) ? <div><p className="mb-3 text-sm">What you keep, by the month the trip starts</p><Bars months={s.months} /></div> : <p className="text-sm text-muted">No trips in these months yet.</p>}
          <dl className="space-y-5">
            {s.rating != null && <div><dt className="text-sm text-muted">Your rating</dt><dd className="flex items-center gap-1.5 text-2xl font-bold"><Star className="h-5 w-5 fill-current text-brand" aria-hidden /> <span>{s.rating.toFixed(1)}</span></dd><dd className="text-sm text-muted">{s.reviews === 1 ? 'from 1 review' : `from ${s.reviews} reviews`}</dd></div>}
            {s.accepted != null && <div><dt className="text-sm text-muted">Requests you accepted</dt><dd className="text-2xl font-bold">{s.accepted}%</dd><dd className="text-sm text-muted">{s.accepted < 70 ? 'Mark the days you can not work in your calendar, and you get fewer requests to decline.' : `of ${s.answered} requests`}</dd></div>}
            {s.offers && <div><dt className="text-sm text-muted">Offers groups chose</dt><dd className="text-2xl font-bold">{s.offers.won} of {s.offers.sent}</dd></div>}
          </dl>
        </div>
      )}
    </section>
  )
}
