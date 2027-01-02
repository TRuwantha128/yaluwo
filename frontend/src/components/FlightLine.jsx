import { Plane } from 'lucide-react'
import { formatDate } from '../i18n/dates.js'
import { dayGap, splitLocal } from '../lib/abroad'

export const flightDay = (ymd) => formatDate(new Date(`${ymd}T00:00:00`), { weekday: 'short', day: 'numeric', month: 'short' })
export const tookText = (minutes) => `${Math.floor(minutes / 60)} h ${minutes % 60} min`

// Two times, two airports, one line between them
export default function FlightLine({ f }) {
  const out = splitLocal(f.leaves)
  const inn = splitLocal(f.newLands ?? f.lands)
  const gap = dayGap(out.date, inn.date)
  return (
    <>
      <div className="mt-3 grid grid-cols-[auto_1fr_auto] items-center gap-3">
        <div><b className="block text-2xl tabular-nums" translate="no">{out.time}</b><span className="text-sm text-muted"><span translate="no">{f.from.code}</span>, {flightDay(out.date)}</span></div>
        <div className="min-w-6 text-center text-sm text-muted"><span className="max-sm:hidden">{tookText(f.minutes)}</span><span aria-hidden="true" className="relative mt-1 block h-0.5 bg-line"><Plane className="absolute -top-2 left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 bg-inherit text-brand" /></span></div>
        <div className="text-right">
          {f.newLands && <s className="mr-2 text-sm text-muted"><span className="sr-only">Old time:</span> <span translate="no">{splitLocal(f.lands).time}</span></s>}
          <b className={`inline-block text-2xl tabular-nums ${f.newLands ? 'text-danger' : ''}`} translate="no">{inn.time}{gap !== 0 && <sup className="ml-1 text-sm font-semibold text-brand">{gap > 0 ? `+${gap}` : gap}</sup>}</b><span className="block text-sm text-muted"><span translate="no">{f.to.code}</span>, {flightDay(inn.date)}</span>
        </div>
      </div>
      <p className="mt-1 text-sm text-muted"><span translate="no">{f.from.city}, {f.to.city}</span></p>
      <p className="text-sm text-muted sm:hidden">{tookText(f.minutes)}</p>
    </>
  )
}
