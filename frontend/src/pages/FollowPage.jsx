import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Car, Check, Moon } from 'lucide-react'
import { get } from '../api/client'
import { DayList } from '../components/DayPlan'
import { PageLoader } from '../components/form'
import { buildDays } from '../lib/dayplan'
import { dateRange } from '../lib/format'
import RouteMap from '../maps/RouteMap'

const when = (d) => new Date(d).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Colombo' })

// What family sees from the link: read-only, no login (workflow section 16)
export default function FollowPage() {
  const { token } = useParams()
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const robots = Object.assign(document.createElement('meta'), { name: 'robots', content: 'noindex' })
    document.head.append(robots)
    const load = () => get(`/follow/${token}`).then(setD).catch((e) => setError(e.status === 404 ? 'This link has ended. The trip is over, or the person made a new link.' : e.message))
    load()
    const t = setInterval(load, 60000)
    return () => { clearInterval(t); robots.remove() }
  }, [token])
  const days = useMemo(() => (d ? buildDays({ stops: d.stops, legs: d.legs, plan: d.dayPlan }) : []), [d])
  if (error && !d) return <div className="mx-auto max-w-xl px-5 pb-20 pt-32"><h1 className="text-3xl">Nothing to show</h1><p className="mt-3 text-lg text-muted">{error}</p></div>
  if (!d) return <PageLoader />
  const last = d.arrived[0]
  return (
    <div className="wrap max-w-5xl pb-20 pt-28">
      <h1 className="text-[clamp(2rem,4.6vw,3.2rem)]">{d.person} is on {d.title}</h1>
      <p className="mt-3 text-lg text-muted">{dateRange(d.startDate, d.stops)}, {d.stops.map((s) => s.name).join(', ')}</p>
      <ul className="mt-6 flex flex-wrap gap-3" aria-live="polite">
        {last ? <li className="inline-flex items-center gap-2.5 rounded-2xl bg-[color-mix(in_oklab,var(--success)_14%,var(--surface))] px-4 py-3 font-semibold text-success"><Moon className="h-5 w-5" /> Arrived safely, {when(last.at)}</li> : d.checkedInAt ? <li className="inline-flex items-center gap-2.5 rounded-2xl bg-[color-mix(in_oklab,var(--success)_14%,var(--surface))] px-4 py-3 font-semibold text-success"><Check className="h-5 w-5" /> Joined the group, {when(d.checkedInAt)}</li> : <li className="rounded-2xl bg-surface-2 px-4 py-3 font-semibold">{d.status === 'ONGOING' ? 'On the way. No check-in yet.' : 'The trip has not started yet.'}</li>}
        {d.vehicle && <li className="inline-flex items-center gap-2.5 rounded-2xl bg-surface-2 px-4 py-3"><Car className="h-5 w-5" /><span><b>{d.vehicle.plate}</b>, {d.vehicle.name}, driver {d.vehicle.driver}</span></li>}
      </ul>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1.1fr_1fr]">
        <div><h2 className="mb-5 text-2xl">The plan</h2><DayList days={days} startDate={d.startDate} /></div>
        <div className="lg:sticky lg:top-24 lg:self-start"><RouteMap stops={d.stops} className="h-[340px] rounded-3xl ring-1 ring-line" /><p className="mt-3 text-sm text-muted">This page updates by itself. In an emergency in Sri Lanka call Police 119 or ambulance 1990.</p></div>
      </div>
    </div>
  )
}
