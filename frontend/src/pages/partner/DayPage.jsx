import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronLeft, ChevronRight, MapPin, MessageCircle, Navigation, Phone } from 'lucide-react'
import { get, post } from '../../api/client'
import { demoOn } from '../../demo/flag'
import { useLive } from '../../auth/AuthProvider'
import { Notice, PageLoader, useAction } from '../../components/form'
import { btn } from '../../components/ui'
import { formatDate } from '../../i18n/dates.js'
import { tr } from '../../i18n/runtime.js'
import { rs } from '../../lib/format'
import { roadUrl, waLink } from '../../lib/whatsapp'
import PartnerShell from './PartnerShell'

const noon = (d) => new Date(`${d}T12:00:00Z`)
const move = (d, n) => new Date(noon(d).getTime() + n * 864e5).toISOString().slice(0, 10)
const long = (d) => formatDate(noon(d), { weekday: 'long', day: 'numeric', month: 'long' })
const round = 'grid h-12 w-12 shrink-0 place-items-center rounded-full ring-1 ring-inset ring-line hover:bg-surface-2'
const hours = (m) => `${Math.floor(m / 60)} h ${String(Math.round(m % 60)).padStart(2, '0')} min`

// The van at each stop: who gets in, and one big button for each person
function Person({ p, job, tick, busy }) {
  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <span className="min-w-0 flex-1 text-lg font-semibold" translate="no">{p.name}</span>
      {p.phone && <><a href={`tel:${p.phone}`} aria-label={tr(`Call ${p.name}`)} className={round}><Phone className="h-5 w-5" /></a><a href={waLink('', p.phone)} target="_blank" rel="noreferrer" aria-label={tr(`Write to ${p.name} on WhatsApp`)} className={round}><MessageCircle className="h-5 w-5" /></a></>}
      {p.in ? <span className="inline-flex h-12 items-center gap-2 px-3 font-bold text-success"><Check className="h-5 w-5" /> <span>Is in</span></span>
        : job.mayTick && <button disabled={busy} onClick={() => tick(p)} aria-label={tr(`${p.name} got in`)} className={`${btn.primary} h-12`}>Got in</button>}
    </li>
  )
}

function Job({ j, reload }) {
  const a = useAction()
  const tick = (p) => a.run(async () => { await post(`/partner/day/${j.id}/in/${p.id}`); await reload() })
  const atMeeting = j.people.filter((p) => p.atMeeting)
  const ups = j.pickups.map((u) => ({ ...u, person: j.people.find((p) => String(p.id) === String(u.member)) }))
  const here = j.people.filter((p) => p.in).length
  return (
    <article className="rounded-3xl bg-surface p-5 ring-1 ring-line sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0"><h2 className="text-2xl font-bold tracking-tight" translate="no">{j.title}</h2><p className="text-muted"><span>{`Day ${j.day} of ${j.days}`}</span>{j.vehicle && <>, <span translate="no">{j.vehicle} {j.plate}</span></>}</p></div>
        <p className="sm:text-right"><span className="block text-sm text-muted">You keep for this trip</span><b className="text-2xl tracking-tight">{rs(j.net)}</b></p>
      </div>
      {j.lead && <div className="mt-4 flex items-center gap-3 rounded-2xl bg-surface-2 px-4 py-3"><p className="min-w-0 flex-1"><span className="block text-sm text-muted">Organiser</span><b translate="no">{j.lead.name}</b></p><a href={`tel:${j.lead.phone}`} aria-label={tr(`Call ${j.lead.name}`)} className={`${round} bg-surface`}><Phone className="h-5 w-5" /></a><a href={waLink('', j.lead.phone)} target="_blank" rel="noreferrer" aria-label={tr(`Write to ${j.lead.name} on WhatsApp`)} className={`${round} bg-surface`}><MessageCircle className="h-5 w-5" /></a></div>}
      {j.meet && (
        <ol className="mt-6 space-y-5">
          <li>
            <h3 className="flex flex-wrap items-baseline gap-x-3 text-xl font-bold">{j.meet.time && <span>{j.meet.time}</span>}{j.meet.place ? <span translate="no">{j.meet.place}</span> : <span>The organiser has not said where you meet</span>}</h3>
            <ul className="divide-y divide-line">{atMeeting.map((p) => <Person key={p.id} p={p} job={j} tick={tick} busy={a.busy} />)}</ul>
          </li>
          {ups.map((u) => (
            <li key={u.id}>
              <h3 className="flex flex-wrap items-center gap-x-3 text-xl font-bold">{u.at && <span>{u.at}</span>}<span translate="no">{u.name}</span><a href={roadUrl([u])} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-base font-semibold text-brand hover:underline"><MapPin className="h-4 w-4" /> <span>Map</span></a></h3>
              {u.person && <ul><Person p={u.person} job={j} tick={tick} busy={a.busy} /></ul>}
            </li>
          ))}
        </ol>
      )}
      {j.meet && <p className="mt-3 font-semibold" aria-live="polite">{`${here} of ${j.people.length} are in`}</p>}
      <div className="mt-6 border-t border-line pt-5">
        <h3 className="text-sm font-semibold text-muted">The road of this day</h3>
        {j.road.stops.length > 1 ? (
          <><p className="mt-1 text-lg font-bold" translate="no">{j.road.stops.map((s) => s.name).join(' – ')}</p><p className="text-muted">{j.road.km} km, <span>{hours(j.road.minutes)}</span></p></>
        ) : <p className="mt-1 text-lg font-bold"><span>{`The group stays in ${j.road.stops[0]?.name ?? ''} on this day`}</span></p>}
        <div className="mt-4 flex flex-wrap gap-2">{j.road.stops.length > 0 && <a href={roadUrl(j.road.stops)} target="_blank" rel="noreferrer" className={btn.primary}><Navigation className="h-4 w-4" /> <span>Open in Google Maps</span></a>}{!demoOn() && <Link to={`/trips/${j.code}`} className={btn.ghost}>Trip page, chat and SOS</Link>}</div>
      </div>
      {a.error && <Notice tone="danger" className="mt-4">{a.error}</Notice>}
    </article>
  )
}

// One simple screen for the morning: who, where, which road, how much
export default function DayPage() {
  const [date, setDate] = useState(null)
  const [d, setD] = useState(null)
  const [error, setError] = useState(false)
  const load = useCallback(() => get('/partner/day', date ? { date } : {}).then((x) => { setD(x); setError(false) }).catch(() => setError(true)), [date])
  useEffect(() => { load() }, [load])
  useLive((type) => ['notification', 'trip'].includes(type) && load())
  if (!d) return error ? <PartnerShell title="My day"><Notice tone="warning">No internet, or the server is waking up. Try again in a minute.</Notice></PartnerShell> : <PageLoader />
  return (
    <PartnerShell title={d.date === d.today ? 'Today' : long(d.date)} text={d.date === d.today ? long(d.date) : undefined}
      action={<div className="flex items-center gap-2"><button aria-label="The day before" onClick={() => setDate(move(d.date, -1))} className={round}><ChevronLeft className="h-5 w-5" /></button>{d.date !== d.today && <button onClick={() => setDate(null)} className={btn.ghost}>Today</button>}<button aria-label="The next day" onClick={() => setDate(move(d.date, 1))} className={round}><ChevronRight className="h-5 w-5" /></button></div>}>
      {error && <Notice tone="warning" className="mb-5">No internet. This is what was here before.</Notice>}
      <div className="grid items-start gap-6 lg:grid-cols-[1.7fr_1fr]">
        <div className="space-y-6">{d.jobs.length ? d.jobs.map((j) => <Job key={j.id} j={j} reload={load} />) : <div className="rounded-3xl bg-surface-2 p-6 sm:p-8"><p className="text-xl font-bold">No trip on this day</p><p className="mt-1 text-muted">A good day to find the next one.</p><Link to="/partner/offers" className={`${btn.primary} mt-5`}>Find trips near you</Link></div>}</div>
        <div className="space-y-6">
          <div className="rounded-3xl bg-brand-soft p-6"><dl className="grid grid-cols-2 gap-4"><div><dt className="text-sm">This week</dt><dd className="text-2xl font-bold tracking-tight">{rs(d.money.week)}</dd></div><div><dt className="text-sm">This month</dt><dd className="text-2xl font-bold tracking-tight">{rs(d.money.month)}</dd></div></dl><p className="mt-4 text-sm">What you keep from trips that end in this time, after the Yaluwo fee.</p></div>
          {d.next.length > 0 && <section className="rounded-3xl bg-surface p-6 ring-1 ring-line"><h2 className="text-lg font-bold">Coming next</h2><ul className="mt-2 divide-y divide-line">{d.next.map((n) => <li key={n.date + n.title}><button onClick={() => setDate(n.date)} className="w-full py-3 text-left hover:text-brand"><b className="block" translate="no">{n.title}</b><span className="text-sm text-muted"><span>{long(n.date)}</span>{n.time && <> {n.time}</>}</span></button></li>)}</ul></section>}
        </div>
      </div>
    </PartnerShell>
  )
}
