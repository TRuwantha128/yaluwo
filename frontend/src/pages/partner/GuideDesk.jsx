import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Car, ChevronLeft, ChevronRight, Loader2, Phone, Printer, Route } from 'lucide-react'
import { get, post, put } from '../../api/client'
import { DayList } from '../../components/DayPlan'
import { Countdown, Field, Notice, PageLoader, StatusBadge, input, useAction } from '../../components/form'
import { btn } from '../../components/ui'
import { formatDate } from '../../i18n/dates.js'
import { tr } from '../../i18n/runtime.js'
import { buildDays } from '../../lib/dayplan'
import { rs, stopDates } from '../../lib/format'
import PartnerShell from './PartnerShell'

const nice = (d) => formatDate(new Date(`${d}T00:00:00`), { weekday: 'short', day: 'numeric', month: 'short' })
const span = (from, to) => (from === to ? nice(from) : `${nice(from)} – ${nice(to)}`)

function OfferForm({ t, reload }) {
  const a = useAction()
  const [price, setPrice] = useState(t.price)
  const [note, setNote] = useState('')
  if (t.offered) return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-brand-soft px-4 py-3 text-sm">
      <span>Your offer: <b>{rs(t.offered.price)}</b>, <Countdown to={t.offered.validUntil} /></span>
      <button disabled={a.busy} onClick={() => a.run(async () => { await post(`/partner/guide/offers/${t.offered.id}/withdraw`); reload() })} className="font-semibold text-muted hover:text-danger">Withdraw</button>
    </div>
  )
  return (
    <form onSubmit={(e) => { e.preventDefault(); a.run(async () => { await post('/partner/guide/offers', { tripCode: t.code, price: Number(price), note }); reload() }) }} className="grid gap-3 sm:grid-cols-[11rem_1fr_auto] sm:items-end">
      <Field label="Your price (Rs)" error={a.fields.price}><input type="number" min={t.lowest} max={t.price} value={price} onChange={(e) => setPrice(e.target.value)} className={input} /></Field>
      <Field label="A short note (optional)" error={a.fields.note}><input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="Why you are right for this group" className={input} /></Field>
      <button disabled={a.busy} className={btn.primary}>{a.busy && <Loader2 className="h-4 w-4 animate-spin" />} Send offer</button>
      <p className="text-xs text-muted sm:col-span-3">Between {rs(t.lowest)} and {rs(t.price)}, your own day price.</p>
      {a.error && <Notice tone="danger" className="sm:col-span-3">{a.error}</Notice>}
    </form>
  )
}

// Trips this guide may lead, on days they are free
export function GuideTrips() {
  const [d, setD] = useState(null)
  const load = () => get('/partner/guide/trips').then(setD).catch(() => setD({ trips: [] }))
  useEffect(() => { load() }, [])
  if (!d) return <PageLoader />
  return (
    <PartnerShell title="Trips to guide" text="Groups you may lead with your licence, on days you are free. An offer is valid for 48 hours.">
      {d.reason === 'NOT_READY' && <Notice>Trips appear here when your guide profile and licence are approved. <Link to="/partner/listings" className="font-semibold text-brand underline">Finish my profile</Link></Notice>}
      {d.reason === 'NO_DAY_PRICE' && <Notice>Add a price for a full day first. <Link to="/partner/listings" className="font-semibold text-brand underline">Add my price</Link></Notice>}
      {!d.reason && d.trips.length === 0 && <Notice>No trips fit you right now. New groups are added every day, and organisers can also ask you from your profile.</Notice>}
      <ul className="space-y-4">
        {d.trips.map((t) => (
          <li key={t.code} className="rounded-3xl bg-surface p-5 ring-1 ring-line sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <StatusBadge status={t.status} />
                <h2 className="mt-2 text-xl font-bold"><Link to={`/trips/${t.code}`} className="hover:underline">{t.title}</Link></h2>
                <p className="mt-1 text-sm text-muted">{span(t.startDate, t.endDate)}, {t.group} people now, {t.seats} at most</p>
                <p className="mt-2 flex items-start gap-2 text-sm"><Route className="mt-0.5 h-4 w-4 shrink-0 text-brand" /> <span>{t.route.map(tr).join(', ')}</span></p>
                {t.lead.stop && <p className="mt-1 text-sm font-semibold">Your part: {t.lead.stop}, {span(t.lead.from, t.lead.to)}</p>}
              </div>
              <p className="text-right"><b className="text-2xl">{rs(t.price)}</b><span className="block text-sm text-muted">{t.lead.days === 1 ? '1 day' : `${t.lead.days} days`} at your price</span></p>
            </div>
            <div className="mt-4 border-t border-line pt-4"><OfferForm t={t} reload={load} /></div>
          </li>
        ))}
      </ul>
    </PartnerShell>
  )
}

const iso = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
export function GuideCalendar() {
  const [c, setC] = useState(null)
  const today = new Date().toISOString().slice(0, 10)
  const [at, setAt] = useState(() => { const n = new Date(); return [n.getFullYear(), n.getMonth()] })
  const a = useAction()
  const load = () => get('/partner/guide/calendar').then(setC).catch(() => setC({ listing: null, closed: [], booked: [] }))
  useEffect(() => { load() }, [])
  if (!c) return <PageLoader />
  const [y, m] = at
  const first = (new Date(y, m, 1).getDay() + 6) % 7 // the week starts on Monday
  const days = new Date(y, m + 1, 0).getDate()
  const step = (n) => setAt([new Date(y, m + n, 1).getFullYear(), new Date(y, m + n, 1).getMonth()])
  const toggle = (date, closed) => a.run(async () => { await put(`/partner/listings/${c.listing.id}/closed`, { date, closed }); await load() })
  const before = `${y}-${String(m + 1).padStart(2, '0')}` <= today.slice(0, 7)
  return (
    <PartnerShell title="Calendar" text="Press a day to close it. Groups cannot book you on closed days, and booked days fill in by themselves.">
      {!c.listing ? <Notice>Make your guide profile first. <Link to="/partner/listings" className="font-semibold text-brand underline">Finish my profile</Link></Notice> : (
        <div className="max-w-3xl">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold" aria-live="polite">{formatDate(new Date(y, m, 1), { month: 'long', year: 'numeric' })}</h2>
            <span className="flex gap-1"><button disabled={before} onClick={() => step(-1)} aria-label="Month before" className="grid h-10 w-10 place-items-center rounded-full hover:bg-surface-2 disabled:opacity-30"><ChevronLeft className="h-5 w-5" /></button><button onClick={() => step(1)} aria-label="Next month" className="grid h-10 w-10 place-items-center rounded-full hover:bg-surface-2"><ChevronRight className="h-5 w-5" /></button></span>
          </div>
          <div className="mt-4 grid grid-cols-7 gap-1.5 sm:gap-2">
            {Array.from({ length: 7 }, (_, i) => <span key={i} className="truncate pb-1 text-center text-xs font-semibold text-muted">{formatDate(new Date(2024, 0, 1 + i), { weekday: 'short' })}</span>)}
            {Array.from({ length: first }, (_, i) => <span key={`x${i}`} />)}
            {Array.from({ length: days }, (_, i) => {
              const date = iso(y, m, i + 1)
              const job = c.booked.find((b) => b.from <= date && b.to >= date)
              const closed = c.closed.includes(date)
              const past = date < today
              const state = job ? (job.accepted ? 'Booked' : 'Asked') : closed ? 'Closed' : 'Free'
              return (
                <button key={date} disabled={past || Boolean(job) || a.busy} onClick={() => toggle(date, !closed)} aria-pressed={closed} aria-label={`${i + 1}, ${tr(state)}`} title={job?.title}
                  className={`flex aspect-square flex-col items-start rounded-xl p-1 text-left ring-1 ring-inset transition sm:rounded-2xl sm:p-2 ${job ? 'bg-brand text-on-brand ring-brand' : closed ? 'bg-surface-2 text-muted ring-line' : 'bg-surface ring-line hover:ring-2 hover:ring-brand'} ${past ? 'opacity-40' : ''}`}>
                  <span className={`block text-sm font-bold ${closed ? 'line-through' : ''}`}>{i + 1}</span>
                  {!past && state !== 'Free' && <span className="hidden truncate text-xs sm:block">{state}</span>}
                </button>
              )
            })}
          </div>
          {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
          {c.booked.length > 0 && <ul className="mt-6 divide-y divide-line">{c.booked.map((b) => <li key={b.code} className="flex flex-wrap justify-between gap-2 py-3"><Link to={`/trips/${b.code}`} className="font-semibold hover:underline">{b.title}</Link><span className="text-sm text-muted">{span(b.from, b.to)}</span></li>)}</ul>}
        </div>
      )}
    </PartnerShell>
  )
}

const MEALS = { VEGETARIAN: 'Vegetarian', VEGAN: 'Vegan', HALAL: 'Halal' }
// One page for the day of the trip, made to be printed
export function GuideSheet() {
  const { id } = useParams()
  const [s, setS] = useState(null)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [saved, setSaved] = useState(false)
  const a = useAction()
  useEffect(() => { get(`/partner/guide/jobs/${id}/sheet`).then((x) => { setS(x); setNote(x.booking.guideNote) }).catch((e) => setError(e.message)) }, [id])
  if (error) return <div className="wrap pb-20 pt-28"><Notice tone="danger">{error}</Notice><Link to="/partner/requests" className={`${btn.ghost} mt-4`}>Back to requests</Link></div>
  if (!s) return <PageLoader />
  const dates = stopDates(s.trip.startDate, s.stops)
  const facts = [...Object.entries(s.meals).map(([k, n]) => [MEALS[k], n]), ...Object.entries(s.languages)]
  return (
    <div className="wrap max-w-4xl pb-20 pt-28">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-sm text-muted">{s.trip.code}</p>
          <h1 className="mt-1 text-[clamp(1.9rem,4vw,3rem)]">{s.trip.title}</h1>
          <p className="mt-2 text-lg text-muted">You guide: {span(s.booking.from, s.booking.to)}</p>
        </div>
        <button onClick={() => window.print()} className={`${btn.ghost} print:hidden`}><Printer className="h-4 w-4" /> Print</button>
      </div>
      <div className="mt-8 grid gap-8 md:grid-cols-2">
        <section>
          <h2 className="text-xl font-bold">The group ({s.people.length})</h2>
          <p className="mt-2">{s.people.map((p) => p.name).join(', ')}</p>
          {s.trip.children && <p className="mt-1 text-sm font-semibold">Children may come along.</p>}
          {facts.length > 0 && <dl className="mt-3 flex flex-wrap gap-2 text-sm">{facts.map(([k, n]) => <div key={k} className="flex gap-1.5 rounded-full bg-surface-2 px-3 py-1"><dt>{k}</dt><dd className="font-bold">{n}</dd></div>)}</dl>}
          {s.booking.note && <p className="mt-3 text-sm text-muted">From the organiser: {s.booking.note}</p>}
        </section>
        <section>
          <h2 className="text-xl font-bold">Who to call</h2>
          <ul className="mt-2 space-y-2">
            {s.organiser && <li><a href={`tel:${s.organiser.phone}`} className="flex items-center gap-2 font-semibold hover:underline"><Phone className="h-4 w-4 text-brand" /> {s.organiser.name}, {s.organiser.phone}</a><span className="ml-6 text-sm text-muted">Organiser</span></li>}
            {s.vehicle && <li><a href={`tel:${s.vehicle.phone}`} className="flex items-center gap-2 font-semibold hover:underline"><Car className="h-4 w-4 text-brand" /> {s.vehicle.driver}, {s.vehicle.phone}</a><span className="ml-6 text-sm text-muted">{s.vehicle.name}, {s.vehicle.plate}</span></li>}
            <li className="text-sm">Emergency: <a href="tel:119" className="font-bold underline">119</a>, <a href="tel:1990" className="font-bold underline">1990</a></li>
          </ul>
        </section>
      </div>
      <section className="mt-10 print:hidden">
        <label className="block"><span className="text-xl font-bold">A note to your group</span><span className="mt-1 block text-muted">They see it on the trip page and get a message.</span>
          <textarea value={note} maxLength={1000} rows={3} onChange={(e) => { setNote(e.target.value); setSaved(false) }} placeholder="We meet at 5.30. Wear shoes you can take off at the temple." className={`${input} mt-3 h-auto py-3`} /></label>
        {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
        <button disabled={a.busy || note === s.booking.guideNote} onClick={() => a.run(async () => { await put(`/partner/guide/jobs/${id}/note`, { note }); setS({ ...s, booking: { ...s.booking, guideNote: note } }); setSaved(true) })} className={`${btn.primary} mt-3`}>{saved ? 'Sent' : 'Send to the group'}</button>
      </section>
      <section className="mt-10">
        <h2 className="text-xl font-bold">Route</h2>
        <ol className="mt-3 space-y-2">{s.stops.map((x, i) => <li key={i} className="flex items-center gap-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-on-brand">{i + 1}</span><b>{x.name}</b><span className="text-sm text-muted">{dates[i]}</span></li>)}</ol>
      </section>
      <section className="mt-10"><h2 className="mb-4 text-xl font-bold">Day by day</h2><DayList all days={buildDays({ stops: s.stops, legs: s.legs, plan: s.trip.dayPlan })} startDate={s.trip.startDate} /></section>
    </div>
  )
}
