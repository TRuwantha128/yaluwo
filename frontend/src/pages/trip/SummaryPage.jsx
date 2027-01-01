import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Printer, Route, Stamp } from 'lucide-react'
import { get } from '../../api/client'
import About from '../../components/About'
import Replay from '../../components/Replay'
import { Notice, PageLoader } from '../../components/form'
import { btn } from '../../components/ui'
import { dateRange, rs } from '../../lib/format'
import { carbonSaved } from '../../lib/green'
import { DISTRICT_SHAPES, MAP_VIEWBOX, project } from '../../lib/districtShapes'
import { DISTRICTS } from '../../lib/places'
import { stampsFrom } from '../../lib/stamps'

const KIND = { FOOD: 'Food', TICKETS: 'Tickets', FUEL: 'Fuel', STAY: 'Rooms', OTHER: 'Other' }

// Drawn from our own shapes, so it also prints and works without signal
function Drawing({ stops, been }) {
  const pts = stops.map((s) => project(s.lat, s.lng))
  return (
    <svg viewBox={MAP_VIEWBOX} role="img" aria-label="Map of the trip" className="mx-auto h-96 max-w-full">
      {DISTRICTS.map((d) => <path key={d.id} d={DISTRICT_SHAPES[d.id].d} fill={been[d.id] ? 'var(--brand-soft)' : 'var(--surface-2)'} stroke="var(--muted)" strokeWidth="0.6" strokeLinejoin="round" />)}
      <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="var(--accent)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="5" fill="var(--brand)" stroke="var(--surface)" strokeWidth="1.5" />)}
    </svg>
  )
}

export default function SummaryPage() {
  const { id } = useParams()
  const [s, setS] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { get(`/trips/${id}/summary`).then(setS).catch((e) => setError(e.message)) }, [id])
  if (error) return <div className="wrap max-w-3xl pt-32"><Notice>{error}</Notice><Link to={`/trips/${id}`} className={`${btn.ghost} mt-5`}>Back to the trip</Link></div>
  if (!s) return <PageLoader />
  const been = stampsFrom([{ code: s.code, title: s.title, date: s.startDate, stops: s.stops }])
  const green = carbonSaved({ km: s.km, people: s.people.length, vehicle: s.vehicle })
  const shared = Object.values(s.money.shared).reduce((a, b) => a + b, 0)
  const total = Math.round(s.money.yaluwo + shared)
  const facts = [[s.days, s.days === 1 ? 'day' : 'days'], [Math.round(s.km), 'kilometres'], [s.people.length, 'people'], [Object.keys(been).length, Object.keys(been).length === 1 ? 'district' : 'districts'], ...(green ? [[green.kg, 'kg of CO₂ saved']] : [])]
  return (
    <div className="wrap max-w-5xl pb-20 pt-28">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-lg text-muted">{dateRange(s.startDate, s.stops)}</p><h1 className="mt-1 text-[clamp(2.2rem,5vw,3.8rem)]" translate="no">{s.title}</h1></div>
        <button onClick={() => window.print()} className={`${btn.ghost} no-print`}><Printer className="h-4 w-4" /> <span>Print or save as PDF</span></button>
      </div>
      <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{facts.map(([n, label]) => <div key={label} className="flex flex-col-reverse justify-end rounded-3xl bg-surface-2 p-5"><dt className="text-muted">{label}</dt><dd className="text-4xl font-bold tabular-nums tracking-tight">{n}</dd></div>)}</dl>
      <h2 className="no-print mb-4 mt-12 text-2xl font-bold tracking-tight">Watch the trip again</h2>
      <div id="replay"><Replay stops={s.stops} startDate={s.startDate} photos={s.photos} /></div>
      <div className="mt-10 grid items-start gap-10 lg:grid-cols-[1fr_1.1fr]">
        <Drawing stops={s.stops} been={been} />
        <div className="space-y-8">
          <section><h2 className="text-2xl font-bold tracking-tight">The way</h2><p className="mt-2 flex items-start gap-2 text-lg"><Route className="mt-1 h-5 w-5 shrink-0 text-brand" /> <span translate="no">{s.stops.map((x) => x.name).join(', ')}</span></p></section>
          <section><h2 className="text-2xl font-bold tracking-tight">The group</h2><p className="mt-2 text-lg" translate="no">{s.people.join(', ')}</p></section>
          <section>
            <h2 className="text-2xl font-bold tracking-tight">What you spent</h2>
            <dl className="mt-3 divide-y divide-line">
              <div className="flex justify-between gap-4 py-2.5"><dt>Paid to Yaluwo</dt><dd className="font-semibold tabular-nums">{rs(s.money.yaluwo)}</dd></div>
              {Object.entries(s.money.shared).map(([k, n]) => <div key={k} className="flex justify-between gap-4 py-2.5"><dt>{KIND[k]}</dt><dd className="font-semibold tabular-nums">{rs(n)}</dd></div>)}
              <div className="flex justify-between gap-4 py-3 text-xl font-bold"><dt>Together</dt><dd className="text-right tabular-nums">{rs(total)}<About rs={total} className="block text-sm font-normal text-muted" /></dd></div>
            </dl>
            <p className="text-sm text-muted">Only you see your numbers. Shared expenses count with your own part.</p>
          </section>
        </div>
      </div>
      {s.photos.length > 0 && <section className="mt-12"><h2 className="text-2xl font-bold tracking-tight">Photos</h2><ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{s.photos.map((p) => <li key={p.id} className="print-keep"><img src={p.url} width={p.w} height={p.h} alt={p.caption ?? 'Photo of the trip'} className="aspect-square w-full rounded-2xl object-cover" /></li>)}</ul></section>}
      <div className="no-print mt-12 flex flex-wrap gap-2"><Link to={`/trips/${s.code}#again`} className={btn.primary}>Trip again</Link><Link to="/me/stamps" className={btn.ghost}><Stamp className="h-4 w-4" /> <span>My travel stamps</span></Link><Link to={`/trips/${s.code}`} className={btn.ghost}>Back to the trip</Link></div>
    </div>
  )
}
