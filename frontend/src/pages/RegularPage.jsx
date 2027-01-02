import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, BellRing, CalendarSync, CarFront } from 'lucide-react'
import { del, get, post } from '../api/client'
import { useAuth } from '../auth/AuthProvider'
import About from '../components/About'
import { Notice, PageLoader, useAction } from '../components/form'
import { btn } from '../components/ui'
import { formatDate } from '../i18n/dates.js'
import { rs } from '../lib/format'

const EVERY = { WEEK: 'Every week', TWO_WEEKS: 'Every two weeks', MONTH: 'Every month' }
const noon = (d) => new Date(`${d}T12:00:00`)
const day = (d) => formatDate(noon(d), { weekday: 'short', day: 'numeric', month: 'short' })
const every = (x) => (x.every === 'WEEK' ? `Every ${formatDate(noon(x.dates[0].date ?? x.dates[0]), { weekday: 'long' })}` : EVERY[x.every])
const box = 'rounded-2xl px-4 py-2.5 text-center'

function Trip({ x, onFan }) {
  const { user } = useAuth()
  const a = useAction()
  return (
    <li className="rounded-3xl bg-surface p-5 ring-1 ring-line sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-2 font-bold text-brand"><CalendarSync className="h-4 w-4" /> <span>{every(x)}</span>{x.startTime && <span>{x.startTime}</span>}</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight" translate="no">{x.title}</h2>
          <p className="mt-1 text-muted"><span translate="no">{x.stops.map((s) => s.name).join(', ')}</span></p>
          <p className="mt-1 text-sm text-muted">{x.womenOnly && <b className="mr-2 text-ink">Women only</b>}<span>Organiser</span>: {x.organiser.id ? <Link to={`/people/${x.organiser.id}`} className="font-semibold text-ink hover:underline" translate="no">{x.organiser.firstName}</Link> : <b>{x.organiser.firstName}</b>}</p>
        </div>
        {x.price != null && <p className="sm:text-right"><b className="text-2xl tracking-tight">{`about ${rs(Math.round(x.price))}`}</b><span className="block text-sm text-muted">each, when the group is full</span><About rs={x.price} /></p>}
      </div>
      <ul className="mt-5 flex flex-wrap gap-2">
        {x.dates.map((d) => <li key={d.code}><Link to={`/trips/${d.code}`} className={`${box} block bg-brand-soft ring-1 ring-inset ring-brand/20 transition hover:ring-brand`}><b className="block">{day(d.date)}</b><span className="text-sm">{d.seatsLeft === 0 ? 'Full' : d.seatsLeft === 1 ? '1 seat left' : `${d.seatsLeft} seats left`}</span></Link></li>)}
        {x.later.map((d) => <li key={d} className={`${box} bg-surface-2`}><b className="block">{day(d)}</b><span className="text-sm text-muted">Opens later</span></li>)}
      </ul>
      {!x.mine && <div className="mt-5">{!user ? <Link to="/login?next=/regular" className={btn.ghost}><Bell className="h-4 w-4" /> <span>Log in to hear about new dates</span></Link>
        : <button disabled={a.busy} aria-pressed={x.fan} onClick={() => a.run(async () => onFan((await (x.fan ? del : post)(`/regular/${x.id}/follow`)).fan))} className={btn.ghost}>{x.fan ? <BellRing className="h-4 w-4 text-brand" /> : <Bell className="h-4 w-4" />} <span>{x.fan ? 'You get a message for each new date' : 'Tell me about new dates'}</span></button>}</div>}
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
    </li>
  )
}

// Trips and vans that go again and again
export default function RegularPage() {
  const { user } = useAuth()
  const [d, setD] = useState(null)
  useEffect(() => { get('/regular').then(setD).catch(() => setD({ failed: true, trips: [], vans: [] })) }, [])
  const driver = user?.roles?.some((r) => ['DRIVER', 'FLEET'].includes(r))
  const fan = (id) => (on) => setD((o) => ({ ...o, trips: o.trips.map((t) => (t.id === id ? { ...t, fan: on } : t)) }))
  return (
    <div className="wrap max-w-5xl pb-20 pt-28">
      <h1 className="text-[clamp(2.2rem,5vw,3.6rem)]">Regular trips</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">The same trip, again and again. Choose the date that fits you, or wait for the next one.</p>
      {!d ? <PageLoader /> : (
        <>
          {d.failed && <Notice tone="warning" className="mt-10">The list cannot be loaded now. Try again in a minute.</Notice>}
          {d.trips.length > 0 && <ul className="mt-10 space-y-5">{d.trips.map((x) => <Trip key={x.id} x={x} onFan={fan(x.id)} />)}</ul>}
          {d.vans.length > 0 && (
            <section className="mt-12">
              <h2 className="text-2xl font-bold tracking-tight">Vans on the same road every week</h2>
              <p className="mt-1 text-muted">Take one date with your group. You book the whole van.</p>
              <ul className="mt-5 grid gap-5 md:grid-cols-2">{d.vans.map((v) => (
                <li key={v.id} className="rounded-3xl bg-surface p-5 ring-1 ring-line sm:p-6">
                  <p className="inline-flex items-center gap-2 font-bold text-brand"><CarFront className="h-4 w-4" /> <span>{every({ every: 'WEEK', dates: v.dates })}</span><span>{v.time}</span></p>
                  <h3 className="mt-1 text-xl font-bold" translate="no">{v.from} – {v.to}</h3>
                  <p className="mt-1 text-muted"><span>{v.type}</span>, <span>{`${v.seats} seats`}</span>, <span>{`Driver ${v.driver.firstName}`}</span></p>
                  <p className="mt-1"><b>{`The whole van: ${rs(v.price)}`}</b></p>
                  <p className="mt-3 flex flex-wrap gap-2">{v.dates.map((x) => <span key={x} className="rounded-full bg-surface-2 px-3 py-1 text-sm font-semibold">{day(x)}</span>)}</p>
                  <Link to="/vans" className={`${btn.primary} mt-5`}>Choose a date</Link>
                </li>
              ))}</ul>
            </section>
          )}
          {!d.failed && !d.trips.length && !d.vans.length && (
            <div className="mt-10 rounded-3xl bg-brand-soft p-6 sm:p-8">
              <p className="text-xl font-bold">No regular trips yet</p>
              <p className="mt-2 max-w-2xl">Be the first. Make a trip, publish it, and choose "Repeat this trip" on its page.</p>
              <Link to="/trips/new" className={`${btn.primary} mt-5`}>Create a trip</Link>
            </div>
          )}
          {driver && <p className="mt-10"><span>Do you drive the same road every week?</span> <Link to="/partner/empty" className="font-semibold text-brand underline underline-offset-4">Put it on sale for up to 8 weeks</Link></p>}
        </>
      )}
    </div>
  )
}
