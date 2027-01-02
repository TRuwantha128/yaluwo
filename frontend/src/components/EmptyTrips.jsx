import { Link } from 'react-router-dom'
import { ArrowRight, Plus } from 'lucide-react'
import { READY, daysOf } from '../data/readyTrips'
import { PLACE_BY_ID } from '../lib/places'
import { tr } from '../i18n/runtime.js'
import { btn } from './ui'

// Ready-made trips: one press opens a new trip with the places and nights filled in
export function ReadyTrips({ list = READY, className = '', as: H = 'h2' }) {
  return (
    <ul className={`grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3 ${className}`}>
      {list.map((r) => {
        const img = PLACE_BY_ID[r.cover]?.photos?.[0]
        return (
          <li key={r.id}>
            <Link to={`/trips/new?ready=${r.id}`} className="group block">
              <span className="block aspect-[4/3] overflow-hidden rounded-3xl bg-surface-2" style={{ backgroundColor: img?.c }}>{img && <img src={img.sm} alt="" loading="lazy" className="h-full w-full object-cover" />}</span>
              <H className="mt-3.5 text-lg font-bold group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">{r.title}</H>
              <p className="mt-0.5">{r.text}</p>
              <p className="mt-1 text-sm text-muted">{[...new Set(r.stops.slice(1).map(([id]) => tr(PLACE_BY_ID[id].name)))].join(', ')}</p>
              <p className="text-sm text-muted"><b>{`${daysOf(r)} days`}</b> · <span>{`Best: ${tr(r.months)}`}</span></p>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

export default function EmptyTrips({ title = 'No open trips yet', text = 'Be the first: start from one of these routes, or plan your own.', action = true }) {
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h3 className="text-2xl font-bold">{title}</h3>
          <p className="mt-1 text-muted">{text}</p>
        </div>
        {action && (
          <Link to="/trips/new" className={btn.primary}>
            <Plus className="h-4 w-4" /> Plan your own route
          </Link>
        )}
      </div>
      <ReadyTrips list={READY.slice(0, 3)} className="mt-8" as="h4" />
      <Link to="/ready" className="mt-7 inline-flex items-center gap-2 font-semibold text-brand hover:underline"><span>See all ready-made trips</span> <ArrowRight className="h-4 w-4" /></Link>
    </div>
  )
}
