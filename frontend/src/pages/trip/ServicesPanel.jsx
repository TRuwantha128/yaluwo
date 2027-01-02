import { tr } from '../../i18n/runtime.js'
import { formatDate } from '../../i18n/dates.js'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, Minus, Plus } from 'lucide-react'
import { get, post } from '../../api/client'
import { Countdown, Field, Notice, StatusBadge, input, useAction } from '../../components/form'
import { btn } from '../../components/ui'
import { rs, nightsText } from '../../lib/format'
import { KIND, ListingPhoto, PER } from '../ServicesPages'
import { Section } from './TripPanels'

const nice = (d) => formatDate(new Date(`${d}T00:00:00`), { weekday: 'short', day: 'numeric', month: 'short' })
const nights = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000)

function Picker({ trip, l, stop, people, tripDates, onBooked }) {
  const stay = l.kind === 'STAY'
  const guide = l.kind === 'GUIDE'
  const [from, setFrom] = useState(stop.from)
  const [to, setTo] = useState(stay ? stop.to : stop.from)
  const [q, setQ] = useState(() => Object.fromEntries(l.items.map((i, n) => [i.id, n === 0 ? (stay ? Math.ceil(people / i.capacity) : 1) : 0])))
  const a = useAction()
  const times = (i) => (i.unit === 'NIGHT' ? nights(from, to) : i.unit === 'DAY' ? nights(from, to) + 1 : 1)
  const chosen = l.items.filter((i) => q[i.id] > 0)
  const total = chosen.reduce((s, i) => s + i.price * (i.unit === 'PERSON' ? people : q[i.id]) * times(i), 0)
  const step = (i, by) => setQ({ ...q, [i.id]: Math.min(i.unit === 'PERSON' ? 1 : i.quantity, Math.max(0, q[i.id] + by)) })
  return (
    <div className="mt-4 border-t border-line pt-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={stay ? 'Check in' : guide ? 'First day' : 'Day'}><input type="date" min={tripDates[0]} max={tripDates[1]} value={from} onChange={(e) => { setFrom(e.target.value); if (!stay && !guide) setTo(e.target.value) }} className={input} /></Field>
        {(stay || guide) && <Field label={stay ? 'Check out' : 'Last day'}><input type="date" min={from} max={tripDates[1]} value={to} onChange={(e) => setTo(e.target.value)} className={input} /></Field>}
      </div>
      <ul className="mt-3 divide-y divide-line">
        {l.items.map((i) => (
          <li key={i.id} className="flex items-center gap-3 py-3 text-sm">
            <span className="min-w-0 flex-1"><b>{i.name}</b><span className="block text-muted">{rs(i.price)} {PER[i.unit]}{i.unit !== 'PERSON' && `, up to ${i.capacity} people`}</span></span>
            {i.unit === 'PERSON' ? <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={q[i.id] > 0} onChange={() => step(i, q[i.id] ? -1 : 1)} className="h-5 w-5 accent-[var(--brand)]" /> all {people}</label> : (
              <span className="flex items-center gap-2"><button type="button" onClick={() => step(i, -1)} className="grid h-9 w-9 place-items-center rounded-xl ring-1 ring-line" aria-label={`Fewer ${i.name}`}><Minus className="h-4 w-4" /></button><b className="w-5 text-center tabular-nums">{q[i.id]}</b><button type="button" onClick={() => step(i, 1)} className="grid h-9 w-9 place-items-center rounded-xl ring-1 ring-line" aria-label={`More ${i.name}`}><Plus className="h-4 w-4" /></button></span>
            )}
          </li>
        ))}
      </ul>
      {a.error && <Notice tone="danger" className="mb-3">{a.error}</Notice>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted"><b className="text-lg text-ink">{rs(total)}</b> · {rs(Math.ceil(total / people))} each, plus the booking fee</p>
        <button disabled={a.busy || !chosen.length || total <= 0} onClick={() => a.run(async () => { await post(`/trips/${trip.code}/services`, { listingId: l.id, from, to, items: chosen.map((i) => ({ itemId: i.id, quantity: q[i.id] })) }); onBooked() })} className={btn.primary}>{a.busy && <Loader2 className="h-4 w-4 animate-spin" />} Ask to book</button>
      </div>
    </div>
  )
}

// Rooms, food, guides and activities near each stop, on the day the group is there
export default function ServicesPanel({ trip, reload }) {
  const [d, setD] = useState(null)
  const [at, setAt] = useState(null)
  const [kind, setKind] = useState(null)
  const [open, setOpen] = useState(null)
  const a = useAction()
  const organiser = trip.viewer.role === 'ORGANISER'
  const choosing = organiser && trip.status === 'BOOKING'
  const booked = trip.bookings?.filter((b) => b.listing && ['REQUESTED', 'ACCEPTED', 'COMPLETED'].includes(b.status)) ?? []
  useEffect(() => {
    if (choosing) get(`/trips/${trip.code}/services`).then((r) => { setD(r); setAt((r.stops.find((s) => s.nights > 0) ?? r.stops[0])?.position) }).catch(() => null)
  }, [choosing, trip.code])
  if (!choosing && !booked.length) return null
  const stop = d?.stops.find((s) => s.position === at)
  const kinds = [...new Set(stop?.listings.map((l) => l.kind) ?? [])]
  const shown = stop?.listings.filter((l) => !kind || !kinds.includes(kind) || l.kind === kind) ?? []
  return (
    <Section id="services" title="Stays, food and guides" text={choosing ? 'Optional. What you book is split equally and paid with the transport, in one payment.' : undefined}>
      {booked.length > 0 && (
        <ul className="mb-5 space-y-2">{booked.map((b) => (
          <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-2 p-4">
            <div><p className="font-semibold"><Link to={`/listings/${b.listing.id}`} className="hover:underline">{b.listing.name}</Link></p><p className="text-sm text-muted">{KIND[b.kind]?.[0]} · {nice(b.from)}{b.to !== b.from && ` to ${nice(b.to)}`} · {rs(b.amount)}{b.partner.phone ? ` · ${b.partner.phone}` : ''}</p></div>
            <div className="flex items-center gap-2"><StatusBadge status={b.status} />{b.status === 'REQUESTED' && <Countdown to={b.expiresAt} />}{choosing && <button onClick={() => a.run(async () => { await post(`/bookings/${b.id}/cancel-request`); reload() })} className="text-xs font-semibold text-muted hover:text-danger">Withdraw</button>}</div>
          </li>
        ))}</ul>
      )}
      {a.error && <Notice tone="danger" className="mb-3">{a.error}</Notice>}
      {choosing && d && (
        <>
          <div className="scrollbar-none flex gap-2 overflow-x-auto pb-1">{d.stops.map((s) => <button key={s.position} onClick={() => { setAt(s.position); setOpen(null) }} className={`shrink-0 rounded-2xl px-4 py-2 text-start text-sm ring-1 ${at === s.position ? 'bg-ink text-bg ring-ink' : 'ring-line hover:ring-ink/40'}`}><b className="block">{s.name}</b><span className="opacity-75">{nice(s.from)}{s.nights ? ` · ${tr(nightsText(s.nights))}` : ''}</span></button>)}</div>
          {kinds.length > 1 && <div className="mt-3 flex flex-wrap gap-2">{kinds.map((k) => <button key={k} onClick={() => setKind(kind === k ? null : k)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${kind === k ? 'bg-brand text-on-brand' : 'bg-surface-2'}`}>{KIND[k][0]}</button>)}</div>}
          {shown.length === 0 ? <p className="mt-4 text-sm text-muted">No Yaluwo partners near {stop?.name} yet. Your group can arrange this stop itself.</p> : (
            <ul className="mt-4 space-y-3">{shown.map((l) => (
              <li key={l.id} className="rounded-2xl bg-surface-2 p-3">
                <div className="flex items-center gap-4">
                  <ListingPhoto l={l} className="h-20 w-24 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1"><Link to={`/listings/${l.id}`} className="font-bold hover:underline">{l.name}</Link><p className="text-sm text-muted">{KIND[l.kind][0]} · {l.km} km away{l.rating ? ` · ${Number(l.rating).toFixed(1)} stars` : ''}</p>{l.from != null && <p className="text-sm">from <b>{rs(l.from)}</b></p>}</div>
                  <button onClick={() => setOpen(open === l.id ? null : l.id)} className={`${btn.ghost} !px-4 !py-2 text-sm`}>{open === l.id ? 'Close' : 'Choose'}</button>
                </div>
                {open === l.id && <Picker key={`${l.id}-${at}`} trip={trip} l={l} stop={stop} people={d.people} tripDates={[d.startDate, d.endDate]} onBooked={() => { setOpen(null); reload() }} />}
              </li>
            ))}</ul>
          )}
        </>
      )}
    </Section>
  )
}
