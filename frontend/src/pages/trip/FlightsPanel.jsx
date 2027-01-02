import { useEffect, useId, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Clock, ExternalLink, FlaskConical, Loader2, Plane, PlaneLanding, PlaneTakeoff, Plus, Trash2, TriangleAlert } from 'lucide-react'
import { del, get, post, put } from '../../api/client'
import { useLive } from '../../auth/AuthProvider'
import { Field, Notice, input, useAction } from '../../components/form'
import { btn } from '../../components/ui'
import FlightLine, { flightDay as day } from '../../components/FlightLine'
import { abroadTrip, plusDays, searchLinks, splitLocal } from '../../lib/abroad'
import { rs } from '../../lib/format'
import { Section } from './TripPanels'

const WAYS = [['OUT', 'Way there', PlaneTakeoff], ['HOME', 'Way home', PlaneLanding]]

// An airport by city, name or code
export function AirportPick({ label, value, onChange, error }) {
  const [q, setQ] = useState('')
  const [list, setList] = useState([])
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState(0)
  const id = useId()
  useEffect(() => {
    if (!open || q.trim().length < 2) { setList([]); return }
    let on = true
    const t = setTimeout(() => get('/airports', { q: q.trim() }).then((r) => { if (on) { setList(r.airports); setAt(0) } }).catch(() => null), 200)
    return () => { on = false; clearTimeout(t) }
  }, [q, open])
  const choose = (a) => { onChange(a); setOpen(false); setQ('') }
  const key = (e) => {
    if (!list.length) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setAt((x) => (x + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length) }
    if (e.key === 'Enter') { e.preventDefault(); choose(list[at]) }
    if (e.key === 'Escape') setOpen(false)
  }
  const showing = open && list.length > 0
  return (
    <div className="relative">
      <Field label={label} error={error}>
        <input role="combobox" aria-expanded={showing} aria-controls={id} aria-autocomplete="list" aria-activedescendant={showing ? `${id}-${at}` : undefined} value={open ? q : value ? `${value.city} (${value.code})` : ''} placeholder="City or code, like CMB" onFocus={() => { setOpen(true); setQ('') }} onBlur={() => setTimeout(() => setOpen(false), 150)} onChange={(e) => setQ(e.target.value)} onKeyDown={key} autoComplete="off" className={input} />
      </Field>
      <ul id={id} role="listbox" aria-label="Airports" hidden={!showing} className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-2xl bg-surface p-1.5 shadow-[0_24px_60px_-16px_rgba(11,43,54,0.35)] ring-1 ring-line" data-lenis-prevent>
        {list.map((a, i) => <li key={a.code} id={`${id}-${i}`} role="option" aria-selected={i === at} onMouseDown={(e) => { e.preventDefault(); choose(a) }} onMouseMove={() => setAt(i)} className={`cursor-pointer rounded-xl px-3 py-2 ${i === at ? 'bg-surface-2' : ''}`} translate="no"><b>{a.code}</b> {a.city}<span className="block truncate text-sm text-muted">{a.name}</span></li>)}
      </ul>
    </div>
  )
}

// The plane is late, or the airline moved the flight
function NewTime({ f, onSave, close, a }) {
  const now = splitLocal(f.newLands ?? f.lands)
  const [date, setDate] = useState(now.date)
  const [time, setTime] = useState(now.time)
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave(`${date}T${time}`) }} className="mt-4 rounded-2xl bg-surface-2 p-4">
      <Field label="When does it land now?" hint={`time in ${f.to.city}`} error={a.fields.lands}><span className="grid grid-cols-[1.4fr_1fr] gap-2"><input type="date" aria-label="Day it lands" value={date} onChange={(e) => setDate(e.target.value)} className={input} /><input type="time" aria-label="Time it lands" value={time} onChange={(e) => setTime(e.target.value)} className={input} /></span></Field>
      <p className="mt-2 text-sm text-muted">The whole group gets a message. The organiser can then move the start with one press.</p>
      <div className="mt-3 flex flex-wrap gap-2"><button disabled={!date || !time || a.busy} className={btn.primary}>Tell everyone</button><button type="button" onClick={close} className={btn.ghost}>Back</button></div>
    </form>
  )
}

function FlightRow({ f, mine, open, act, busy, lead, late, a }) {
  const [moving, setMoving] = useState(false)
  const me = mine?.flightId === f.id ? mine.state : null
  const move = async (x) => { if (await late(f.id, x)) setMoving(false) }
  return (
    <li className={`rounded-3xl p-4 ring-1 sm:p-5 ${me ? 'bg-brand-soft ring-brand/30' : 'bg-surface ring-line'}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2"><span className="flex flex-wrap items-center gap-2"><b translate="no">{f.numbers}</b>{f.test && <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-sm font-semibold">Test ticket, not real</span>}{f.newLands && <span className="inline-flex items-center gap-1 rounded-full bg-danger px-2.5 py-0.5 text-sm font-semibold text-white dark:text-black"><Clock className="h-3.5 w-3.5" /> <span>{f.newLands > f.lands ? 'Late' : 'New time'}</span></span>}</span>{f.price > 0 && <span className="text-muted">{`about ${rs(f.price)}`}</span>}</div>
      <FlightLine f={f} />
      {f.people.length > 0 && <ul className="mt-3 flex flex-wrap gap-2">{f.people.map((p, i) => <li key={p.name + i} className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1 text-sm font-semibold">{p.booked && <Check className="h-4 w-4 text-success" />}<span translate="no">{p.name}</span>{p.booked ? <span className="sr-only">has the ticket</span> : p.test ? <span className="font-normal text-muted">only a test</span> : <span className="font-normal text-muted">wants it</span>}</li>)}</ul>}
      {open && !moving && (
        <div className="mt-4 flex flex-wrap gap-2">
          {!f.test && me !== 'BOOKED' && <button type="button" disabled={busy} onClick={() => act({ state: 'BOOKED', flightId: f.id })} className={`${me ? btn.primary : btn.ghost} !px-4 !py-2 text-sm`}><Check className="h-4 w-4" /> <span>I have the ticket</span></button>}
          {!f.test && !me && <button type="button" disabled={busy} onClick={() => act({ state: 'WANT', flightId: f.id })} className={`${btn.ghost} !px-4 !py-2 text-sm`}>I take this one too</button>}
          {(me || f.mine || lead) && <button type="button" disabled={busy} onClick={() => setMoving(true)} className={`${btn.ghost} !px-4 !py-2 text-sm`}><Clock className="h-4 w-4" /> <span>It lands at another time</span></button>}
          {f.newLands && (me || f.mine || lead) && <button type="button" disabled={busy} onClick={() => move(null)} className="px-2 py-2 text-sm font-semibold text-brand underline underline-offset-4">It is on time again</button>}
          {me && !f.test && <button type="button" disabled={busy} onClick={() => act({ state: 'OFF' })} className="px-2 py-2 text-sm font-semibold text-muted underline underline-offset-4">Not my flight</button>}
          {(f.mine || lead) && !f.people.some((p) => p.booked && !p.me) && <button type="button" disabled={busy} onClick={() => act(null, f.id)} className="ms-auto inline-flex items-center gap-1.5 px-2 py-2 text-sm font-semibold text-danger hover:underline"><Trash2 className="h-4 w-4" /> <span>Remove</span></button>}
        </div>
      )}
      {open && moving && <NewTime f={f} onSave={move} close={() => setMoving(false)} a={a} />}
    </li>
  )
}

const noteText = (n) => ({
  LATE: `${n.name} lands at ${n.lands?.slice(11)} on ${n.lands && day(n.lands.slice(0, 10))}. That is too late for the start.`,
  EARLY: `${n.name} lands more than a day before the start and needs a bed for the time before.`,
  MISSES_END: `${n.name} flies home before the last day of the trip.`,
  LAST_DAY: `${n.name} flies on the last day and must be at the airport at ${n.by}.`,
}[n.kind])

// Flights of the group: look for one together, take the same one, and check that the times fit the trip
export default function FlightsPanel({ trip, reload, onTimes }) {
  const away = abroadTrip(trip)
  const [d, setD] = useState(null)
  const [way, setWay] = useState('OUT')
  const [adding, setAdding] = useState(false)
  const [use, setUse] = useState(away)
  const a = useAction()
  const take = (x) => { setD(x); onTimes?.(x.times); if (x.status !== trip.status) reload(); window.dispatchEvent(new Event('yaluwo:flights')) }
  const load = () => get(`/trips/${trip.code}/flights`).then(take).catch(() => null)
  useEffect(() => { load() }, [trip.code, trip.startDate, trip.startTime, trip.status, trip.members.length]) // eslint-disable-line react-hooks/exhaustive-deps
  useLive((type, x) => { if (type === 'notification' && x.type === 'FLIGHT' && String(x.link ?? '').startsWith(`/trips/${trip.code}`)) load() })
  useEffect(() => { if (d?.flights.length) setUse(true) }, [d])
  const end = trip.endDate ?? trip.startDate
  const blank = useMemo(() => ({ from: null, to: null, numbers: '', date1: '', time1: '', date2: '', time2: '', price: '', booked: false }), [])
  const [f, setF] = useState(blank)
  const set = (k) => (v) => setF((x) => { const y = { ...x, [k]: v?.target ? v.target.value : v }; if (k === 'date1' && (!x.date2 || x.date2 < y.date1)) y.date2 = y.date1; return y })
  // The airports of a flight that is there already are the best first guess
  useEffect(() => {
    if (!d) return
    const same = d.flights.find((x) => x.way === way)
    const other = d.flights.find((x) => x.way !== way)
    setF((x) => ({ ...blank, from: same?.from ?? other?.to ?? (way === 'OUT' ? x.from : x.to), to: same?.to ?? other?.from ?? (way === 'OUT' ? x.to : x.from), date1: same?.leaves.slice(0, 10) ?? (way === 'OUT' ? plusDays(trip.startDate, -1) : end), date2: same?.lands.slice(0, 10) ?? (way === 'OUT' ? trip.startDate : end) }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [way, Boolean(d)])
  if (!d || (!d.open && !d.flights.length)) return null
  if (!use) return d.open ? (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-surface-2 p-5"><p><b className="block">Does somebody fly in?</b><span className="text-muted">Add the flight, and the start of the trip can wait for the landing.</span></p><button type="button" onClick={() => setUse(true)} className={btn.ghost}><Plane className="h-4 w-4" /> <span>Add flights</span></button></div>
  ) : null
  const act = (b, remove) => a.run(async () => { take(remove ? await del(`/trips/${trip.code}/flights/${remove}`) : await put(`/trips/${trip.code}/flights/mine`, { way, ...b })) })
  const save = (e) => {
    e.preventDefault()
    a.run(async () => { take(await post(`/trips/${trip.code}/flights`, { way, numbers: f.numbers, from: f.from.code, to: f.to.code, leaves: `${f.date1}T${f.time1}`, lands: `${f.date2}T${f.time2}`, price: f.price || null, booked: f.booked })); setAdding(false) })
  }
  const late = (id, lands) => a.run(async () => { take(await put(`/trips/${trip.code}/flights/${id}/late`, { lands })); return true })
  const list = d.flights.filter((x) => x.way === way)
  const mine = d.mine[way]
  const links = f.from && f.to && f.date1 ? searchLinks({ from: f.from.code, to: f.to.code, out: f.date1, back: null }) : []
  const t = d.times
  const waiting = d.missing[way]
  const ready = f.from && f.to && f.numbers && f.date1 && f.time1 && f.date2 && f.time2
  return (
    <Section id="flights" title="Flights" text={away ? 'Choose a flight together. Everyone buys their own ticket at the airline and marks it here. Yaluwo sells no tickets and takes no money.' : 'For everyone who flies in. Each person buys their own ticket.'}>
      <div role="group" aria-label="Which way" className="flex gap-2">{WAYS.map(([w, label, Icon]) => <button key={w} type="button" aria-pressed={w === way} onClick={() => { setWay(w); setAdding(false) }} className={`inline-flex flex-1 items-center justify-center gap-2 rounded-2xl px-4 py-3 font-semibold ring-1 ring-inset ${w === way ? 'bg-brand text-on-brand ring-brand' : 'bg-surface ring-line hover:ring-brand'}`}><Icon className="h-5 w-5" /> <span>{label}</span></button>)}</div>
      {list.length > 0 ? <ul className="mt-4 space-y-3">{list.map((x) => <FlightRow key={x.id} f={x} mine={mine} open={d.open} act={act} busy={a.busy} lead={d.lead} late={late} a={a} />)}</ul> : <p className="mt-5 text-muted">No flight yet. Look for one below, then add it here so the others can take the same.</p>}
      {d.none.filter((x) => x.way === way).length > 0 && <p className="mt-3 text-sm text-muted"><span>No flight needed:</span> <span translate="no">{d.none.filter((x) => x.way === way).map((x) => x.name).join(', ')}</span></p>}

      {d.open && (
        <div className="mt-5 rounded-3xl bg-surface-2 p-4 sm:p-5">
          <h3 className="font-bold">{adding ? 'Add this flight' : 'Look for a flight'}</h3>
          <form onSubmit={save} className="mt-3 grid gap-3 sm:grid-cols-2">
            <AirportPick label="From" value={f.from} onChange={set('from')} error={a.fields.from} />
            <AirportPick label="To" value={f.to} onChange={set('to')} />
            {!adding && <Field label="Day"><input type="date" value={f.date1} onChange={set('date1')} className={input} /></Field>}
            {adding && (
              <>
                <Field label="Flight number" hint="more than one: with a comma" error={a.fields.numbers} className="sm:col-span-2"><input value={f.numbers} onChange={set('numbers')} placeholder="UL 454" maxLength={40} className={input} /></Field>
                <Field label="It leaves" hint={f.from ? `time in ${f.from.city}` : undefined} error={a.fields.leaves}><span className="grid grid-cols-[1.4fr_1fr] gap-2"><input type="date" aria-label="Day it leaves" value={f.date1} onChange={set('date1')} className={input} /><input type="time" aria-label="Time it leaves" value={f.time1} onChange={set('time1')} className={input} /></span></Field>
                <Field label="It lands" hint={f.to ? `time in ${f.to.city}` : undefined} error={a.fields.lands}><span className="grid grid-cols-[1.4fr_1fr] gap-2"><input type="date" aria-label="Day it lands" value={f.date2} onChange={set('date2')} className={input} /><input type="time" aria-label="Time it lands" value={f.time2} onChange={set('time2')} className={input} /></span></Field>
                <Field label="Price for one person" hint="in rupees, about"><input type="number" min="0" value={f.price} onChange={set('price')} className={input} /></Field>
                <label className="flex items-center gap-3 self-end rounded-2xl bg-surface px-4 py-3 ring-1 ring-line"><input type="checkbox" checked={f.booked} onChange={(e) => set('booked')(e.target.checked)} className="h-5 w-5 accent-[var(--brand-ui)]" /> <span className="font-semibold">I have this ticket</span></label>
              </>
            )}
            <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
              {adding ? <><button disabled={!ready || a.busy} className={btn.primary}>{a.busy && <Loader2 className="h-4 w-4 animate-spin" />} <span>Add the flight</span></button><button type="button" onClick={() => setAdding(false)} className={btn.ghost}>Back</button></> : <>{links.map(([n, url]) => <a key={n} href={url} target="_blank" rel="noreferrer" className={btn.ghost}><span translate="no">{n}</span> <ExternalLink className="h-4 w-4" /></a>)}<button type="button" onClick={() => setAdding(true)} className={btn.primary}><Plus className="h-4 w-4" /> <span>Add a flight</span></button></>}
            </div>
          </form>
          {!adding && <p className="mt-3 text-sm text-muted">{links.length ? 'The search opens on another website. Compare prices there, then come back and add the flight.' : 'Choose both airports to search real prices.'}</p>}
          {!adding && mine?.state !== 'NONE' && <button type="button" disabled={a.busy} onClick={() => act({ state: 'NONE' })} className="mt-3 text-sm font-semibold text-brand underline underline-offset-4">I need no flight for this way</button>}
          {mine?.state === 'NONE' && <p className="mt-3 text-sm"><span>You need no flight for this way.</span> <button type="button" onClick={() => act({ state: 'OFF' })} className="font-semibold text-brand underline underline-offset-4">Change</button></p>}
        </div>
      )}
      {d.open && ['OPEN', 'FULL', 'BOOKING', 'PAYMENT_DUE', 'CONFIRMED'].includes(d.status) && <Link to={`/flights?trip=${trip.code}`} className="mt-4 flex items-center gap-4 rounded-3xl bg-accent-soft p-4 hover:ring-1 hover:ring-brand sm:p-5"><FlaskConical className="h-6 w-6 shrink-0" /><span><b className="block">A test: how buying a ticket here will work</b><span className="text-sm">The flights are made up. No money moves, and it is not a real ticket.</span></span></Link>}
      {a.error && <Notice tone="danger" className="mt-4">{a.error}</Notice>}

      {(t.notes.length > 0 || t.readyLocal || t.airportBy) && (
        <div className="mt-5">
          <h3 className="font-bold">Do the times fit?</h3>
          <dl className="mt-3 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-surface-2 p-4"><dt className="text-sm text-muted">The trip starts</dt><dd className="font-bold"><span translate="no">{t.start.slice(11)}</span>, {day(t.start.slice(0, 10))}</dd></div>
            {t.readyLocal && <div className="rounded-2xl bg-surface-2 p-4"><dt className="text-sm text-muted">Everyone is out of the airport</dt><dd className="font-bold"><span translate="no">{t.readyLocal.slice(11)}</span>, {day(t.readyLocal.slice(0, 10))}</dd></div>}
            {t.airportBy && <div className="rounded-2xl bg-surface-2 p-4"><dt className="text-sm text-muted">First one at the airport to go home</dt><dd className="font-bold"><span translate="no">{t.airportBy.slice(11)}</span>, {day(t.airportBy.slice(0, 10))}</dd></div>}
          </dl>
          {t.notes.length > 0 && <ul className="mt-3 space-y-2">{t.notes.map((n, i) => <li key={i} className={`flex gap-3 rounded-2xl px-4 py-3 ${['LATE', 'MISSES_END'].includes(n.kind) ? 'bg-accent-soft' : 'bg-surface-2'}`}><TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" /><span>{noteText(n)}</span></li>)}</ul>}
          {!t.notes.length && <p className="mt-3 flex items-center gap-2 font-semibold text-success"><Check className="h-5 w-5" /> <span>All times fit.</span></p>}
          {t.suggest && d.lead && t.suggest.slice(0, 10) === t.start.slice(0, 10) && (d.status !== 'ONGOING' || trip.startDate === t.start.slice(0, 10)) && <button type="button" disabled={a.busy} onClick={() => a.run(async () => { take(await post(`/trips/${trip.code}/flights/start`)); reload() })} className={`${btn.primary} mt-4`}><span>{`Start the trip at ${t.suggest.slice(11)}`}</span></button>}
        </div>
      )}
      {d.open && waiting.length > 0 && (away || d.flights.length > 0) && ['BOOKING', 'CONFIRMED', 'OPEN', 'FULL'].includes(d.status) && <p className="mt-5"><b>{way === 'OUT' ? 'No ticket yet for the way there:' : 'No ticket yet for the way home:'}</b> <span translate="no">{waiting.join(', ')}</span></p>}
      {away && d.lead && d.status === 'BOOKING' && d.missing.OUT.length > 0 && <p className="mt-3 text-sm text-muted">The trip is confirmed by itself when everyone has a ticket. <button type="button" disabled={a.busy} onClick={() => a.run(async () => { take(await post(`/trips/${trip.code}/flights/confirm`)); reload() })} className="font-semibold text-brand underline underline-offset-4">Confirm it now</button></p>}
    </Section>
  )
}
