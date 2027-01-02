import { useEffect, useState } from 'react'
import { Check, CircleDashed, PiggyBank } from 'lucide-react'
import { del, get, put } from '../../api/client'
import { Field, Notice, input, useAction } from '../../components/form'
import { btn } from '../../components/ui'
import { formatDate } from '../../i18n/dates.js'
import { rs } from '../../lib/format'
import { Section } from './TripPanels'

const DAY = 864e5
// What is left, in even weekly parts. The last part is never forgotten: always at least one week.
export const weekly = (left, due, now = Date.now()) => Math.ceil(left / Math.max(1, Math.ceil((new Date(`${due}T12:00:00Z`) - now) / (7 * DAY))) / 50) * 50

// The group agrees on an amount and a date. Everyone keeps their own money; Yaluwo only counts.
export default function GoalPanel({ trip }) {
  const [d, setD] = useState(null)
  const [f, setF] = useState(null)
  const [mine, setMine] = useState('')
  const a = useAction()
  const take = (x) => { setD(x); setMine(x.mine || '') }
  useEffect(() => { get(`/trips/${trip.code}/goal`).then(take).catch(() => null) }, [trip.code, trip.status, trip.members?.length])
  if (!d || (!d.open && !d.goal) || (!d.lead && !d.goal)) return null
  const first = Math.ceil(((Number(trip.myMoney?.due) || Number(trip.price) || 0) || 20000) / 500) * 500
  const ready = d.people.filter((p) => p.ready).length
  const part = d.goal ? Math.min(100, Math.round((d.mine / d.goal.amount) * 100)) : 0
  const left = d.goal ? d.goal.amount - d.mine : 0
  const save = (e) => { e.preventDefault(); a.run(async () => { take(await put(`/trips/${trip.code}/goal`, { amount: Number(f.amount), due: f.due })); setF(null) }) }
  return (
    <Section id="goal" title="Save together" text="Each person keeps their own money. Yaluwo only counts, so nobody is surprised when it is time to pay.">
      {f ? (
        <form onSubmit={save} className="grid gap-4 rounded-2xl bg-surface-2 p-4 sm:grid-cols-2">
          <Field label="For each person, in rupees" error={a.fields.amount}><input type="number" inputMode="numeric" min={500} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} className={input} /></Field>
          <Field label="Ready on" error={a.fields.due}><input type="date" max={trip.startDate} value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} className={input} /></Field>
          <div className="flex gap-2 sm:col-span-2"><button disabled={a.busy || !(Number(f.amount) >= 500) || !f.due} className={btn.primary}>Save</button><button type="button" onClick={() => setF(null)} className={btn.ghost}>Cancel</button></div>
        </form>
      ) : !d.goal ? <button type="button" onClick={() => setF({ amount: first, due: '' })} className={btn.ghost}><PiggyBank className="h-4 w-4" /> <span>Set an amount</span></button> : (
        <>
          <p className="text-3xl font-bold tracking-tight">{rs(d.goal.amount)}</p>
          <p className="text-muted"><span>{`for each person, ready on ${formatDate(new Date(`${d.goal.due}T12:00:00Z`), { day: 'numeric', month: 'long' })}`}</span></p>
          <div role="progressbar" aria-label="My savings" aria-valuemin={0} aria-valuemax={100} aria-valuenow={part} className="mt-4 h-3 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-brand" style={{ width: `${part}%` }} /></div>
          {left <= 0 ? <p className="mt-3 flex items-center gap-2 font-semibold text-success"><Check className="h-5 w-5" /> <span>You are ready</span></p> : <p className="mt-3"><span>{`${rs(left)} to go.`}</span> {d.open && <span className="text-muted">{`About ${rs(weekly(left, d.goal.due))} each week.`}</span>}</p>}
          {d.open && <form onSubmit={(e) => { e.preventDefault(); a.run(async () => take(await put(`/trips/${trip.code}/goal/mine`, { amount: Number(mine) || 0 }))) }} className="mt-4 flex flex-wrap items-end gap-3"><Field label="I have saved, in rupees" hint="only you see this number"><input type="number" inputMode="numeric" min={0} value={mine} onChange={(e) => setMine(e.target.value)} className={input} /></Field><button disabled={a.busy || Number(mine || 0) === d.mine} className={btn.primary}>Save</button></form>}
          <p className="mt-6 font-bold">{`${ready} of ${d.people.length} are ready`}</p>
          <ul className="mt-2 flex flex-wrap gap-2">{d.people.map((p) => <li key={p.name} className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold ${p.ready ? 'bg-brand-soft text-brand' : 'bg-surface-2'}`}>{p.ready ? <Check className="h-4 w-4" aria-hidden="true" /> : <CircleDashed className="h-4 w-4 text-muted" aria-hidden="true" />} <span translate="no">{p.name}</span><span className="sr-only">{p.ready ? 'ready' : 'not ready yet'}</span></li>)}</ul>
          {d.lead && d.open && <div className="mt-5 flex flex-wrap gap-4 text-sm font-semibold"><button type="button" onClick={() => setF({ amount: d.goal.amount, due: d.goal.due })} className="text-brand underline underline-offset-4">Change the amount or the date</button><button type="button" disabled={a.busy} onClick={() => a.run(async () => take(await del(`/trips/${trip.code}/goal`)))} className="text-danger underline underline-offset-4">Stop saving together</button></div>}
        </>
      )}
      {a.error && <Notice tone="danger" className="mt-4">{a.error}</Notice>}
    </Section>
  )
}
