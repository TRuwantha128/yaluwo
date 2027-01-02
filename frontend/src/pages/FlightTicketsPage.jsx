import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, ExternalLink, FlaskConical, Loader2, Luggage, Minus, Plane, Plus, Ticket } from 'lucide-react'
import { get, post } from '../api/client'
import { getTrip } from '../api/trips'
import { useAuth } from '../auth/AuthProvider'
import FlightLine, { flightDay } from '../components/FlightLine'
import PageHero from '../components/PageHero'
import { Field, Notice, input, useAction } from '../components/form'
import { btn } from '../components/ui'
import { plusDays } from '../lib/abroad'
import { rs } from '../lib/format'
import { todayLK } from '../lib/sun'
import { AirportPick } from './trip/FlightsPanel'

const STEPS = ['Search', 'Choose', 'Names', 'Pay']
const one = (code) => get('/airports', { q: code }).then((r) => r.airports.find((a) => a.code === code) ?? null).catch(() => null)
const Count = ({ label, value, min, max, onChange }) => (
  <div role="group" aria-label={label} className="flex h-12 items-center justify-between rounded-2xl bg-surface px-2 ring-1 ring-line">
    <button type="button" disabled={value <= min} onClick={() => onChange(value - 1)} className="grid h-9 w-9 place-items-center rounded-full hover:bg-surface-2 disabled:opacity-40"><Minus className="h-4 w-4" /><span className="sr-only">One less</span></button>
    <b aria-live="polite" className="tabular-nums">{value}</b>
    <button type="button" disabled={value >= max} onClick={() => onChange(value + 1)} className="grid h-9 w-9 place-items-center rounded-full hover:bg-surface-2 disabled:opacity-40"><Plus className="h-4 w-4" /><span className="sr-only">One more</span></button>
  </div>
)
export const TestNote = ({ className = '' }) => <p className={`flex gap-3 rounded-2xl bg-accent-soft px-4 py-3 ${className}`}><FlaskConical className="mt-0.5 h-5 w-5 shrink-0" /><span><b>This is a test.</b> <span>Test Air does not exist. Times and prices are made up, no money moves, and nobody can fly with this ticket.</span></span></p>

function Offers({ title, data, onPick, chosen }) {
  return (
    <section>
      <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
      {data.offers.length === 0 && <p className="mt-3 text-muted">No flight is left on this day. Choose another day.</p>}
      <ul className="mt-4 grid gap-3 lg:grid-cols-2">{data.offers.map((f) => (
        <li key={f.numbers} className={`rounded-3xl p-5 ring-1 ${chosen === f.token ? 'bg-brand-soft ring-brand' : 'bg-surface ring-line'}`}>
          <div className="flex items-baseline justify-between gap-3"><span><b translate="no">{data.airline}</b> <span className="text-sm text-muted" translate="no">{f.numbers}</span></span><span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-sm font-semibold">Test</span></div>
          <FlightLine f={f} />
          <div className="mt-4 flex items-center justify-between gap-3"><span><b className="text-xl">{rs(f.price)}</b><span className="block text-sm text-muted">{f.via ? <span>{`One stop in ${f.via.city}`}</span> : 'No stop'}</span></span><button type="button" onClick={() => onPick(f)} className={btn.primary}><span>Choose</span><span className="sr-only" translate="no">{f.numbers}</span></button></div>
        </li>
      ))}</ul>
    </section>
  )
}

// From search to ticket, inside Yaluwo. Today only with Test Air; backend/src/routes/tickets.js is where a real seller comes in.
export default function FlightTicketsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const code = params.get('trip')
  const a = useAction()
  const [trip, setTrip] = useState(null)
  const [f, setF] = useState({ from: null, to: null, date: plusDays(todayLK(), 30), back: plusDays(todayLK(), 35), round: true, people: 1 })
  const set = (k) => (v) => setF((x) => { const y = { ...x, [k]: v?.target ? v.target.value : v }; if (y.back < y.date) y.back = y.date; return y })
  const [list, setList] = useState(null)
  const [out, setOut] = useState(null)
  const [home, setHome] = useState(null)
  const [names, setNames] = useState([])
  const [bags, setBags] = useState(0)
  const [pay, setPay] = useState(false)

  const search = (x) => a.run(async () => {
    const o = await get('/tickets/offers', { from: x.from.code, to: x.to.code, date: x.date })
    const h = x.round ? await get('/tickets/offers', { from: x.to.code, to: x.from.code, date: x.back }) : null
    setList({ out: o, home: h, for: x }); setOut(null); setHome(null); setPay(false)
    setParams({ from: x.from.code, to: x.to.code, date: x.date, ...(x.round && { back: x.back }), people: String(x.people), ...(code && { trip: code }) }, { replace: true })
  })
  // From a link: the search of somebody who had to log in first, or the dates of a trip
  useEffect(() => {
    let on = true
    const from = params.get('from')
    const to = params.get('to')
    const fill = async () => {
      if (from && to) {
        const [x, y] = await Promise.all([one(from), one(to)])
        if (!on || !x || !y) return
        const next = { from: x, to: y, date: params.get('date') ?? f.date, back: params.get('back') ?? f.back, round: Boolean(params.get('back')), people: Math.min(9, Number(params.get('people')) || 1) }
        setF(next); search(next)
      } else if (!code) { const x = await one('CMB'); if (on) setF((y) => ({ ...y, from: y.from ?? x })) }
      if (!code) return
      const [t, d] = await Promise.all([getTrip(code).catch(() => null), get(`/trips/${code}/flights`).catch(() => null)])
      if (!on || !t) return
      setTrip(t)
      if (from && to) return
      const known = d?.flights.find((z) => z.way === 'OUT')
      const there = known?.to ?? await get('/airports', { q: t.stops[0].name, country: t.country }).then((r) => r.airports[0]).catch(() => null) ?? await get('/airports', { country: t.country }).then((r) => r.airports[0]).catch(() => null)
      const here = known?.from ?? (t.country === 'LK' ? null : await one('CMB'))
      if (on) setF((y) => ({ ...y, from: here, to: there, date: plusDays(t.startDate, -1), back: t.endDate ?? t.startDate }))
    }
    fill()
    return () => { on = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code])

  const people = list?.for.people ?? 1
  useEffect(() => { setNames((n) => Array.from({ length: people }, (_, i) => n[i] ?? (i === 0 && user ? { first: user.fullName.split(' ')[0].replace(/[^A-Za-z' -]/g, ''), last: user.fullName.split(' ').slice(1).join(' ').replace(/[^A-Za-z' -]/g, '') } : { first: '', last: '' }))) }, [people, user])
  const chosen = out && (!list?.home || home)
  const at = !list ? 0 : !chosen ? 1 : !pay ? 2 : 3
  useEffect(() => { if (at) document.getElementById('buy')?.scrollIntoView({ block: 'start' }) }, [at])
  const flights = [out, home].filter(Boolean)
  const bagPrice = list?.out.bag ?? 0
  const fare = flights.reduce((s, x) => s + x.price, 0) * people
  const total = fare + bagPrice * bags * flights.length
  const buy = () => a.run(async () => {
    const t = await post('/tickets', { out: out.token, home: home?.token ?? null, passengers: names.map((n) => ({ first: n.first.trim(), last: n.last.trim() })), bags, trip: trip ? code : null })
    navigate(`/flights/ticket/${t.ref}?new=1`)
  })
  const ok = names.every((n) => n.first.trim() && n.last.trim())
  const back = () => { a.setError(''); if (pay) setPay(false); else if (home) setHome(null); else if (out) setOut(null); else setList(null) }
  const here = `/flights?${params.toString()}`
  return (
    <div className="pb-20">
      <PageHero photo="NP.mount-everest" title="Flights" text="Yaluwo does not sell real flight tickets yet. Buy a real one at the airline, then add it to your trip."><a href="https://www.google.com/travel/flights" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 font-semibold text-night hover:bg-[#eef2f4]"><span>Search real flights</span> <ExternalLink className="h-4 w-4" /><span className="sr-only">Google Flights</span></a></PageHero>
      <div id="buy" className="wrap mt-12 scroll-mt-28">
        <h2 className="text-3xl font-bold tracking-tight md:text-4xl">See how booking will work here</h2>
        <TestNote className="mb-6 mt-4 max-w-3xl" />
        <ol className="flex flex-wrap gap-2" aria-label="Steps">{STEPS.map((s, i) => <li key={s} aria-current={i === at ? 'step' : undefined} className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold ${i === at ? 'bg-brand text-on-brand' : i < at ? 'bg-brand-soft text-brand' : 'bg-surface-2 text-muted'}`}>{i < at && <Check className="h-4 w-4" />}<span>{s}</span></li>)}</ol>
        {trip && <p className="mt-4"><span>For your trip</span> <Link to={`/trips/${code}#flights`} className="font-semibold text-brand underline underline-offset-4" translate="no">{trip.title}</Link></p>}
        {at > 0 && <button type="button" onClick={back} className="mt-4 inline-flex items-center gap-1.5 font-semibold text-brand hover:underline"><ArrowLeft className="h-4 w-4" /> <span>Back</span></button>}

        {at === 0 && (
          <form onSubmit={(e) => { e.preventDefault(); search(f) }} className="mt-6 grid max-w-3xl gap-4 rounded-3xl bg-surface-2 p-5 sm:grid-cols-2 sm:p-7">
            <AirportPick label="From" value={f.from} onChange={set('from')} />
            <AirportPick label="To" value={f.to} onChange={set('to')} />
            <Field label="Day it leaves" error={a.fields.date}><input type="date" min={todayLK()} value={f.date} onChange={set('date')} className={input} /></Field>
            {f.round ? <Field label="Day you come back"><input type="date" min={f.date} value={f.back} onChange={set('back')} className={input} /></Field> : <span className="max-sm:hidden" />}
            <label className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-3 ring-1 ring-line"><input type="checkbox" checked={f.round} onChange={(e) => set('round')(e.target.checked)} className="h-5 w-5 accent-[var(--brand-ui)]" /> <span className="font-semibold">With the way home</span></label>
            <div><p className="mb-1.5 text-sm font-semibold">How many people?</p><Count label="How many people?" value={f.people} min={1} max={9} onChange={set('people')} /></div>
            <button disabled={!f.from || !f.to || !f.date || a.busy} className={`${btn.primary} sm:col-span-2`}>{a.busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plane className="h-4 w-4" />} <span>Find flights</span></button>
          </form>
        )}

        {at === 1 && <div className="mt-6 space-y-5">{!out ? <Offers title={`${list.for.from.city} to ${list.for.to.city}, ${flightDay(list.for.date)}`} data={list.out} onPick={setOut} /> : <Offers title={`${list.for.to.city} to ${list.for.from.city}, ${flightDay(list.for.back)}`} data={list.home} onPick={setHome} />}<p className="text-sm text-muted">{'The price is for one person. Each time is the clock of its own airport.'}</p></div>}

        {at >= 2 && (
          <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
            {at === 2 ? (
              <form onSubmit={(e) => { e.preventDefault(); setPay(true) }} className="rounded-3xl bg-surface-2 p-5 sm:p-7">
                <h2 className="text-2xl font-bold tracking-tight">Who flies?</h2>
                <p className="mt-1 text-muted">Write each name as it is in the passport, in Latin letters. On a real ticket a wrong letter can cost money.</p>
                <div className="mt-5 space-y-5">{names.map((n, i) => (
                  <fieldset key={i} className="grid gap-3 sm:grid-cols-2"><legend className="mb-2 font-bold">{`Person ${i + 1}`}</legend>
                    {[['first', 'First name'], ['last', 'Family name']].map(([k, l]) => <Field key={k} label={l}><input required value={n[k]} maxLength={40} pattern="[A-Za-z][A-Za-z' \-]*" title="Letters from A to Z" autoCapitalize="words" onChange={(e) => setNames((x) => x.map((y, j) => (j === i ? { ...y, [k]: e.target.value } : y)))} className={input} /></Field>)}
                  </fieldset>
                ))}</div>
                <div className="mt-6 grid items-center gap-3 sm:grid-cols-2"><p className="flex gap-3"><Luggage className="h-5 w-5 shrink-0 text-brand" /><span><b className="block">Big bags, 23 kg</b><span className="text-sm text-muted">{`${rs(bagPrice)} for one bag and one way. A small bag is free.`}</span></span></p><Count label="Big bags, 23 kg" value={bags} min={0} max={people * 2} onChange={setBags} /></div>
                {user ? <button disabled={!ok} className={`${btn.primary} mt-7`}><span>Continue</span> <ArrowRight className="h-4 w-4" /></button> : <p className="mt-7 flex flex-wrap items-center gap-3"><Link to={`/login?next=${encodeURIComponent(here)}`} className={btn.primary}>Log in to finish</Link><span className="text-sm text-muted">The ticket is kept in your account.</span></p>}
              </form>
            ) : (
              <section className="rounded-3xl bg-surface-2 p-5 sm:p-7">
                <h2 className="text-2xl font-bold tracking-tight">Check and pay</h2>
                <ul className="mt-4 space-y-1">{names.map((n, i) => <li key={i} className="font-semibold" translate="no">{n.first} {n.last}</li>)}</ul>
                <TestNote className="mt-5 !bg-surface" />
                <p className="mt-4 text-muted">Do not write a card number anywhere. Here you pay with test money.</p>
                <button type="button" disabled={a.busy} onClick={buy} className={`${btn.primary} mt-5 !px-7 !py-4 text-lg`}>{a.busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Ticket className="h-5 w-5" />} <span>{`Pay ${rs(total)} with test money`}</span></button>
              </section>
            )}
            <aside className="rounded-3xl bg-surface p-5 ring-1 ring-line sm:p-7">
              <h2 className="text-xl font-bold">Your flights</h2>
              {flights.map((x) => <div key={x.token} className="mt-4 border-t border-line pt-4 first-of-type:border-0 first-of-type:pt-0"><p className="text-sm text-muted" translate="no">{x.numbers}</p><FlightLine f={x} /></div>)}
              <dl className="mt-5 space-y-2 border-t border-line pt-4">
                <div className="flex justify-between gap-3"><dt>{people === 1 ? '1 person' : `${people} people`}</dt><dd className="tabular-nums">{rs(fare)}</dd></div>
                {bags > 0 && <div className="flex justify-between gap-3"><dt>{bags === 1 ? '1 big bag' : `${bags} big bags`}</dt><dd className="tabular-nums">{rs(total - fare)}</dd></div>}
                <div className="flex justify-between gap-3 text-xl font-bold"><dt>Total</dt><dd className="tabular-nums">{rs(total)}</dd></div>
              </dl>
            </aside>
          </div>
        )}
        {a.error && <Notice tone="danger" className="mt-5">{a.error}</Notice>}
      </div>
    </div>
  )
}
