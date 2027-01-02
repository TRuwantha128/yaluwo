import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Plus, Route } from 'lucide-react'
import { del, get, post } from '../../api/client'
import { Field, Notice, PageLoader, StatusBadge, input, useAction } from '../../components/form'
import { btn } from '../../components/ui'
import { formatDate } from '../../i18n/dates.js'
import { rs } from '../../lib/format'
import PlaceSearch from '../../maps/PlaceSearch'
import PartnerShell from './PartnerShell'

const nice = (d) => formatDate(new Date(`${d}T12:00:00`), { weekday: 'short', day: 'numeric', month: 'short' })
const spot = (p) => ({ name: p.name, lat: Number(p.lat), lng: Number(p.lng) })

function PlacePick({ label, value, onChange }) {
  return (
    <div><p className="text-sm font-semibold">{label}</p>
      {value ? <p className="mt-1.5 flex h-12 items-center justify-between gap-3 rounded-2xl bg-surface px-4 font-medium ring-1 ring-line"><span translate="no" className="truncate">{value.name}</span><button type="button" onClick={() => onChange(null)} className="text-sm font-semibold text-brand hover:underline">Change</button></p>
        : <div className="mt-1.5"><PlaceSearch onSelect={(p) => onChange(spot(p))} placeholder="Search a place" /></div>}
    </div>
  )
}

function DealForm({ d, start, onDone, onClose }) {
  const first = d.vehicles.find((v) => v.id === start?.vehicleId) ?? d.vehicles[0]
  const [f, setF] = useState({ vehicleId: first.id, from: start?.from ?? null, to: start?.to ?? (first.base.lat ? spot(first.base) : null), date: start?.date ?? '', time: '13:00', price: '', note: '', weeks: 1 })
  const [quote, setQuote] = useState(null)
  const a = useAction()
  const q = useAction()
  const road = f.from && f.to ? JSON.stringify([f.vehicleId, f.from, f.to]) : null
  useEffect(() => {
    setQuote(null)
    if (road) q.run(async () => { const r = await post('/partner/empty/price', { vehicleId: f.vehicleId, from: f.from, to: f.to }); setQuote(r); setF((x) => ({ ...x, price: r.idea })) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [road])
  const seats = d.vehicles.find((v) => v.id === f.vehicleId)?.seats ?? 1
  const nth = f.date && formatDate(new Date(`${f.date}T12:00:00`), { weekday: 'long' })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return (
    <form onSubmit={(e) => { e.preventDefault(); a.run(async () => { onDone(await post('/partner/empty', { ...f, price: Number(f.price), weeks: Number(f.weeks) })) }) }} className="mb-8 grid gap-5 rounded-3xl bg-surface-2 p-5 sm:grid-cols-2 sm:p-6">
      <Field label="Vehicle" className="sm:col-span-2"><select value={f.vehicleId} onChange={(e) => setF({ ...f, vehicleId: Number(e.target.value) })} className={input}>{d.vehicles.map((v) => <option key={v.id} value={v.id}>{v.name}, {v.seats}</option>)}</select></Field>
      <PlacePick label="You are empty from" value={f.from} onChange={(from) => setF({ ...f, from })} />
      <PlacePick label="You drive to" value={f.to} onChange={(to) => setF({ ...f, to })} />
      <Field label="Day" error={a.fields.date}><input type="date" min={d.first} max={d.last} value={f.date} onChange={set('date')} className={input} /></Field>
      <Field label="You leave at" error={a.fields.time}><input type="time" value={f.time} onChange={set('time')} className={input} /></Field>
      <Field label="Do you drive this road every week?" className="sm:col-span-2"><select value={f.weeks} onChange={set('weeks')} className={input}><option value={1}>No, only on this day</option>{[2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>{nth ? `Yes, ${nth}, ${n} weeks` : `Yes, ${n} weeks`}</option>)}</select></Field>
      {q.error && <Notice tone="danger" className="sm:col-span-2">{q.error}</Notice>}
      {quote && (
        <div className="rounded-2xl bg-surface p-4 sm:col-span-2">
          <p>{`${quote.km} km. A group normally pays ${rs(quote.normal)} for this road.`}</p>
          <Field label={`Your price for the whole van, ${rs(quote.max)} or less`} error={a.fields.price} className="mt-3"><input type="number" min={quote.min} max={quote.max} step={100} value={f.price} onChange={set('price')} className={input} /></Field>
          {Number(f.price) > 0 && <p className="mt-3 text-muted">{`That is about ${rs(Math.round(f.price / seats))} for each of ${seats} seats, before the fees.`}</p>}
        </div>
      )}
      <Field label="Something to add (optional)" hint="no phone numbers" error={a.fields.note} className="sm:col-span-2"><input value={f.note} maxLength={200} onChange={set('note')} placeholder="One stop for tea is fine" className={input} /></Field>
      {a.error && <Notice tone="danger" className="sm:col-span-2">{a.error}</Notice>}
      <div className="flex flex-wrap gap-2 sm:col-span-2"><button disabled={a.busy || !quote || !f.date || !f.price} className={btn.primary}>Put it on sale</button><button type="button" onClick={onClose} className={btn.ghost}>Cancel</button></div>
    </form>
  )
}

// The driver's side of "Empty vans going home"
export default function EmptyVans() {
  const [d, setD] = useState(null)
  const [form, setForm] = useState(null)
  const [said, setSaid] = useState(null)
  const a = useAction()
  const load = () => get('/partner/empty').then(setD)
  useEffect(() => { load() }, [])
  if (!d) return <PageLoader />
  const ready = d.vehicles.length > 0
  return (
    <PartnerShell title="Empty way home" text="You come back without passengers? Sell that road for less. A group books the whole van." action={ready && !form && <button onClick={() => setForm({})} className={btn.primary}><Plus className="h-4 w-4" /> <span>Add an empty road</span></button>}>
      {!ready && <Notice>Your vehicle must be checked first. <Link to="/partner/vehicles" className="font-semibold underline">Your vehicles</Link></Notice>}
      {form && <DealForm key={JSON.stringify(form)} d={d} start={form.from ? form : null} onClose={() => setForm(null)} onDone={(r) => { setForm(null); setSaid(r); load() }} />}
      {said?.skipped?.length > 0 && <Notice tone="warning" className="mb-6"><p>{`${said.made} days are on sale. These days were left out:`}</p><ul className="mt-1">{said.skipped.map((s) => <li key={s.date}><b>{nice(s.date)}</b>: <span>{s.why}</span></li>)}</ul></Notice>}
      {!form && d.ideas.length > 0 && (
        <section className="mb-8"><h2 className="text-xl font-bold">You will drive back empty</h2>
          <ul className="mt-3 space-y-3">{d.ideas.map((i) => (
            <li key={`${i.vehicleId}${i.date}`} className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-accent-soft p-5">
              <div className="flex items-start gap-3"><Route className="mt-0.5 h-5 w-5 shrink-0 text-accent" /><div><p className="font-bold" translate="no">{i.from.name} – {i.to.name}</p><p className="text-sm">{nice(i.date)}, <span>{`after ${i.trip}`}</span></p></div></div>
              <button onClick={() => setForm(i)} className={btn.primary}>Sell this road</button>
            </li>
          ))}</ul>
        </section>
      )}
      {d.deals.length === 0 && !form ? ready && <Notice>Nothing on sale. When a job ends far from home, it shows here by itself.</Notice> : (
        <ul className="space-y-3">{d.deals.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-surface p-5 ring-1 ring-line">
            <div>
              <p className="flex items-center gap-2 text-lg font-bold" translate="no">{x.from} <ArrowRight aria-hidden="true" className="h-4 w-4" /> {x.to}</p>
              <p className="text-muted">{x.run && <><b className="text-brand">Every week</b>, </>}{nice(x.date)}, {x.time}, {x.vehicle}, <b className="text-ink">{rs(x.price)}</b></p>
              <p className="mt-1 text-sm">{x.trip ? <><span>{`A group took it: ${x.trip.people} of ${x.trip.seats} people so far.`}</span> <Link to={`/trips/${x.trip.code}`} className="font-semibold text-brand hover:underline">See the trip</Link></> : 'On sale. Nobody has taken it yet.'}</p>
            </div>
            <div className="flex items-center gap-3">{x.trip && <StatusBadge status={x.trip.status} />}<button disabled={a.busy} onClick={() => a.run(async () => { await del(`/partner/empty/${x.id}`); load() })} className="font-semibold text-danger hover:underline">Take it back</button>{x.run && !x.trip && d.deals.find((y) => y.run === x.run && !y.trip) === x && <button disabled={a.busy} onClick={() => a.run(async () => { await del(`/partner/empty/run/${x.run}`); load() })} className="font-semibold text-danger hover:underline">Take all weeks back</button>}</div>
          </li>
        ))}</ul>
      )}
      {a.error && <Notice tone="danger" className="mt-4">{a.error}</Notice>}
    </PartnerShell>
  )
}
