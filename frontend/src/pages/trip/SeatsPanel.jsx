import { useEffect, useState } from 'react'
import { Armchair, LifeBuoy } from 'lucide-react'
import { del, get, post, put } from '../../api/client'
import { useLive } from '../../auth/AuthProvider'
import { Notice, useAction } from '../../components/form'
import { btn } from '../../components/ui'
import { tr } from '../../i18n/runtime.js'
import { seatRows } from '../../lib/seats'
import { Section } from './TripPanels'

function Seat({ n, who, mine, busy, onPick }) {
  const style = mine ? 'bg-brand text-on-brand' : who ? 'bg-surface text-ink' : 'border-2 border-dashed border-muted/50 bg-surface hover:border-brand'
  const text = who ? <span translate="no" className="block truncate px-1">{who.name}</span> : <Armchair className="mx-auto h-5 w-5 text-brand" aria-hidden />
  const label = `${tr(`Seat ${n}`)}, ${mine ? tr('yours') : who ? who.name : tr('free')}`
  return <button type="button" disabled={busy || (who && !mine)} aria-pressed={Boolean(mine)} onClick={onPick} className={`h-14 w-full min-w-0 rounded-xl rounded-b-2xl text-sm font-semibold ${style}`}><span className="sr-only">{label}</span><span aria-hidden>{text}</span></button>
}

// Who sits where. People choose for themselves, and can give the front seat to someone who needs it.
export default function SeatsPanel({ trip }) {
  const a = useAction()
  const [d, setD] = useState(null)
  const show = ['BOOKING', 'PAYMENT_DUE', 'CONFIRMED', 'ONGOING'].includes(trip.status)
  const load = () => show && get(`/trips/${trip.code}/seats`).then(setD).catch(() => null)
  useEffect(() => { load() }, [trip.code, show, trip.bookings?.length])
  useLive((type, x) => type === 'seats' && x.code === trip.code && load())
  if (!show || !d?.open) return null
  const act = (fn) => a.run(async () => { try { setD(await fn()) } catch (e) { load(); throw e } })
  const base = `/trips/${trip.code}/seats`
  const mine = d.cars.flatMap((c) => c.taken).find((t) => t.id === d.me)
  const asked = d.asks.some((x) => x.id === d.me)
  return (
    <Section id="seats" title="Your seats" text="Tap a free seat. You can change it until the trip ends.">
      <div className="flex flex-wrap gap-6">{d.cars.map((c) => {
        const at = (n) => c.taken.find((t) => t.seat === n)
        const seat = (n) => <Seat key={n} n={n} who={at(n)} mine={at(n)?.id === d.me} busy={a.busy} onPick={() => act(() => (at(n)?.id === d.me ? del(base) : put(base, { car: c.id, seat: n })))} />
        const rows = seatRows(c.seats)
        const wide = c.seats > 16
        return (
          <div key={c.id} className="w-full max-w-80">
            {d.cars.length > 1 && <p className="mb-2 font-bold" translate="no">{c.name}</p>}
            <div role="group" aria-label={c.name} className="space-y-2 rounded-b-3xl rounded-t-[3rem] bg-surface-2 p-4 pt-7">
              <div className={`grid gap-2 ${wide ? 'grid-cols-5' : 'grid-cols-3'}`}>{seat(1)}<span className={wide ? 'col-span-3' : ''} /><span className="grid h-14 place-items-center rounded-xl text-sm text-muted"><LifeBuoy className="h-5 w-5" aria-hidden /><span>Driver</span></span></div>
              {rows.map((row, i) => <div key={i} className={`grid gap-2 ${wide ? 'grid-cols-5' : 'grid-cols-3'}`}>{row.map((n, k) => (n === null ? <span key={`x${k}`} /> : seat(n)))}</div>)}
            </div>
          </div>
        )
      })}</div>
      {mine?.seat === 1 && d.asks.map((x) => (
        <div key={x.id} className="mt-4 rounded-2xl bg-accent-soft p-4"><p className="font-semibold">{`${x.name} gets sick on the road and asks for the front seat`}</p><button disabled={a.busy} onClick={() => act(() => post(`${base}/give`, { to: x.id }))} className={`${btn.primary} mt-2`}>Give my seat</button></div>
      ))}
      {mine?.seat !== 1 && d.asks.filter((x) => x.id !== d.me).map((x) => <p key={x.id} className="mt-3 text-sm">{`${x.name} gets sick on the road and asks for the front seat`}</p>)}
      <div className="mt-4">
        {asked ? <p className="flex flex-wrap items-center gap-3"><span className="font-semibold">You asked for the front seat.</span><button disabled={a.busy} onClick={() => act(() => post(`${base}/front`, { ask: false }))} className={`${btn.ghost} !px-4 !py-2 text-sm`}>Take it back</button></p>
          : mine?.seat !== 1 && <><button disabled={a.busy} onClick={() => act(() => post(`${base}/front`, { ask: true }))} className={btn.ghost}>I get sick on the road</button><p className="mt-2 text-sm text-muted">The group then sees that you ask for the front seat, and why.</p></>}
      </div>
      {d.without.length > 0 && <p className="mt-4 text-sm text-muted"><span>No seat yet</span>: <span translate="no">{d.without.join(', ')}</span></p>}
      <p className="mt-2 text-sm text-muted">The rows in the real vehicle can look a little different.</p>
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
    </Section>
  )
}
