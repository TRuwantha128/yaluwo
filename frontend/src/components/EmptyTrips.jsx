import { Link, useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { btn } from './ui'
import { PLACE_BY_ID } from '../lib/places'
import { tripPicks } from '../hooks/useTripPicks'

// Ready-made routes: one click fills the trip planner with these stops
const ROUTES = [
  { title: 'Hill country by train', stops: ['kandy', 'nuwara', 'ella'], photo: 'nine-arch', days: '4 to 5 days' },
  { title: 'South coast beaches', stops: ['galle', 'unawatuna', 'mirissa', 'tangalle'], photo: 'mirissa', days: '4 to 6 days' },
  { title: 'Ancient cities', stops: ['dambulla', 'sigiriya', 'polonnaruwa'], photo: 'sigiriya', days: '3 to 4 days' },
]

export function StarterRoutes({ className = '' }) {
  const navigate = useNavigate()
  const start = (r) => {
    tripPicks.set(r.stops.map((id) => PLACE_BY_ID[id]).filter(Boolean))
    navigate('/trips/new?from=picks')
  }
  return (
    <div className={`grid gap-5 md:grid-cols-3 ${className}`}>
      {ROUTES.map((r) => {
        const img = PLACE_BY_ID[r.photo]?.photos?.[0]
        const names = r.stops.map((id) => PLACE_BY_ID[id]?.name).filter(Boolean)
        return (
          <button key={r.title} onClick={() => start(r)} className="group text-left">
            <span className="block aspect-[4/3] overflow-hidden rounded-3xl bg-surface-2" style={{ backgroundColor: img?.c }}>{img && <img src={img.sm} alt="" loading="lazy" className="h-full w-full object-cover" />}</span>
            <span className="mt-3.5 block text-lg font-bold group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">{r.title}</span>
            <span className="mt-0.5 block text-muted">{names.join(', ')}</span>
            <span className="block text-muted">{r.days}</span>
          </button>
        )
      })}
    </div>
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
      <StarterRoutes className="mt-8" />
    </div>
  )
}
