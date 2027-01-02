import { useEffect, useState } from 'react'
import { Loader2, Pencil } from 'lucide-react'
import { get, put } from '../../api/client'
import { Field, Notice, input, useAction } from '../../components/form'
import { Chip } from '../../components/Flag'
import { btn } from '../../components/ui'
import { useRates } from '../../lib/currency'
import { rs } from '../../lib/format'
import { COUNTRY } from '../../lib/world'
import { Section } from './TripPanels'

const KEYS = [['food', 'Food for one day'], ['transport', 'Trains, buses and taxis for one day'], ['other', 'Tickets and the rest, for the whole trip']]
const local = (rupees, code, rate) => { try { return new Intl.NumberFormat('en', { style: 'currency', currency: code, maximumFractionDigits: 0 }).format(rupees * rate) } catch { return `${Math.round(rupees * rate)} ${code}` } }

// Everything one person pays for a trip abroad. Flights and hotels come from the lists of the group; the rest the group writes.
export default function CostPanel({ trip }) {
  const [d, setD] = useState(null)
  const [f, setF] = useState(null)
  const [own, setOwn] = useState(false) // amounts typed in the money of that country
  const a = useAction()
  const rates = useRates()
  const code = COUNTRY[trip.country]?.money?.[0]
  const rate = Number(rates?.[code]) || null
  const load = () => get(`/trips/${trip.code}/costs`).then(setD).catch(() => null)
  useEffect(() => { load() }, [trip.code]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!d) return null
  const money = (n) => <><b className="tabular-nums">{rs(n)}</b>{rate && n > 0 && <span className="block text-sm text-muted tabular-nums" translate="no">{local(n, code, rate)}</span>}</>
  const rows = [
    ['Flight there', { MINE: 'the flight you take', LOWEST: 'the lowest price in the list' }[d.out.how], d.out.price, d.out.how === 'NONE'],
    ['Flight home', { MINE: 'the flight you take', LOWEST: 'the lowest price in the list' }[d.home.how], d.home.price, d.home.how === 'NONE'],
    ...d.stays.map((s) => [<span key={s.stop}><span>Hotel in</span> <span translate="no">{s.stop}</span></span>, s.hotel && <span translate="no">{s.hotel}</span>, s.price]),
    ['Food', d.food !== null && <span>{`${rs(d.food)} × ${d.days} days`}</span>, d.food === null ? null : d.food * d.days],
    ['Trains, buses and taxis', d.transport !== null && <span>{`${rs(d.transport)} × ${d.days} days`}</span>, d.transport === null ? null : d.transport * d.days],
    ['Tickets and the rest', null, d.other],
  ].filter((r) => !r[3])
  const total = rows.reduce((s, r) => s + (r[2] ?? 0), 0)
  const missing = rows.filter((r) => r[2] === null).length
  const open = () => { setOwn(false); setF(Object.fromEntries(KEYS.map(([k]) => [k, d[k] ?? '']))) }
  const turn = (to) => { if (to === own) return; setOwn(to); setF((x) => Object.fromEntries(KEYS.map(([k]) => [k, x[k] === '' ? '' : Math.round(to ? x[k] * rate : x[k] / rate)]))) }
  const save = (e) => { e.preventDefault(); a.run(async () => { setD(await put(`/trips/${trip.code}/costs`, Object.fromEntries(KEYS.map(([k]) => [k, f[k] === '' ? null : Math.round(own ? f[k] / rate : Number(f[k]))])))); setF(null) }) }
  return (
    <Section id="costs" title="What this trip costs you" text="For one person, about. It uses the flights and hotels of your group. You pay the airline, the hotel and the shops, not Yaluwo.">
      <p className="text-4xl font-bold tracking-tight tabular-nums">{rs(total)}</p>
      {rate && total > 0 && <p className="text-lg text-muted tabular-nums" translate="no">{local(total, code, rate)}</p>}
      {missing > 0 && <p className="mt-1 font-semibold">{missing === 1 ? '1 price is still missing, so it will be more.' : `${missing} prices are still missing, so it will be more.`}</p>}
      <dl className="mt-5 divide-y divide-line">{rows.map(([label, how, price], i) => <div key={i} className="flex items-baseline justify-between gap-4 py-3"><dt className="min-w-0 break-words"><span className="font-semibold">{label}</span>{how && <span className="block text-sm text-muted">{how}</span>}</dt><dd className="max-w-[50%] text-right">{price === null ? <span className="text-muted">No price yet</span> : money(price)}</dd></div>)}</dl>
      {d.open && (f ? (
        <form onSubmit={save} className="mt-4 rounded-3xl bg-surface-2 p-4 sm:p-5">
          {rate && <div role="group" aria-label="Write the amounts in" className="mb-4 flex gap-2"><Chip on={!own} onClick={() => turn(false)}><span>Rupees</span></Chip><Chip on={own} onClick={() => turn(true)}><span translate="no">{code}</span></Chip></div>}
          <div className="grid items-end gap-3 sm:grid-cols-3">{KEYS.map(([k, l]) => <Field key={k} label={l} error={a.fields[k]}><input type="number" min="0" step="1" value={f[k]} onChange={(e) => setF((x) => ({ ...x, [k]: e.target.value }))} className={input} /></Field>)}</div>
          <p className="mt-3 text-sm text-muted">The whole group sees these amounts. They are for one person.</p>
          <div className="mt-3 flex gap-2"><button disabled={a.busy} className={btn.primary}>{a.busy && <Loader2 className="h-4 w-4 animate-spin" />} <span>Save</span></button><button type="button" onClick={() => setF(null)} className={btn.ghost}>Back</button></div>
        </form>
      ) : <button type="button" onClick={open} className={`${btn.ghost} mt-4`}><Pencil className="h-4 w-4" /> <span>{d.food === null ? 'Add food and transport' : 'Change food and transport'}</span></button>)}
      {a.error && <Notice tone="danger" className="mt-4">{a.error}</Notice>}
    </Section>
  )
}
