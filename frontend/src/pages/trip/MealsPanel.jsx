import { useEffect, useState } from 'react'
import { Check, Copy, Utensils } from 'lucide-react'
import { del, get, put } from '../../api/client'
import { Field, Notice, input, useAction } from '../../components/form'
import { btn } from '../../components/ui'
import { tr } from '../../i18n/runtime.js'
import { Section } from './TripPanels'

const DIETS = [['ANYTHING', 'I eat anything'], ['VEGETARIAN', 'Vegetarian'], ['VEGAN', 'Vegan'], ['HALAL', 'Halal'], ['NO_BEEF', 'No beef'], ['NO_PORK', 'No pork'], ['NO_FISH', 'No fish'], ['NOT_SPICY', 'Not spicy']]
const label = (k) => (k === 'ANYTHING' ? 'Anything' : DIETS.find(([x]) => x === k)?.[1])

// One list for lunch: everyone says once what they eat
export default function MealsPanel({ trip }) {
  const [d, setD] = useState(null)
  const [f, setF] = useState(null)
  const [copied, setCopied] = useState(false)
  const a = useAction()
  const show = ['OPEN', 'FULL', 'BOOKING', 'PAYMENT_DUE', 'CONFIRMED', 'ONGOING'].includes(trip.status) && trip.members.length > 1
  useEffect(() => { if (show) get(`/trips/${trip.code}/meals`).then(setD).catch(() => null) }, [trip.code, show])
  if (!show || !d?.open) return null
  const flip = (k) => setF({ ...f, diets: k === 'ANYTHING' ? (f.diets.includes(k) ? [] : [k]) : f.diets.includes(k) ? f.diets.filter((x) => x !== k) : [...f.diets.filter((x) => x !== 'ANYTHING'), k] })
  const count = d.counts.map(([k, n]) => `${n} ${tr(label(k))}`).join(', ')
  const notes = (d.list ?? []).filter((x) => x.note)
  const copy = async () => {
    try { await navigator.clipboard.writeText([`${tr(`Food for ${d.people} people`)}: ${count}`, ...notes.map((x) => `${x.name}: ${x.note}`)].join('\n')); setCopied(true); setTimeout(() => setCopied(false), 2500) } catch { /* the list is on the page */ }
  }
  return (
    <Section id="meals" title="Who eats what" text="Say it once, and every lunch is easy to order.">
      {d.answered > 0 && (
        <>
          <ul className="flex flex-wrap gap-2">{d.counts.map(([k, n]) => <li key={k} className="rounded-2xl bg-surface-2 px-4 py-2.5"><b className="text-xl tabular-nums">{n}</b> <span>{label(k)}</span></li>)}</ul>
          <p className="mt-3 text-sm text-muted">{`${d.answered} of ${d.people} people answered`}</p>
        </>
      )}
      {d.list && d.answered > 0 && (
        <details className="mt-4 rounded-2xl bg-surface-2 px-4 py-3" open={notes.length > 0}>
          <summary className="cursor-pointer font-semibold">Each person, only for you</summary>
          <ul className="mt-3 divide-y divide-line">{d.list.map((x, i) => <li key={i} className="py-2.5"><b translate="no">{x.name}</b>: <span className={x.diets ? '' : 'text-muted'}>{x.diets ? x.diets.map((k) => tr(label(k))).join(', ') : 'No answer yet'}</span>{x.note && <span className="block text-sm font-semibold text-danger" translate="no">{x.note}</span>}</li>)}</ul>
          <button onClick={copy} className={`${btn.ghost} my-2`}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} <span>{copied ? 'Copied' : 'Copy for the restaurant'}</span></button>
        </details>
      )}
      {!f ? (
        <div className="mt-5 flex flex-wrap items-center gap-3">
          {d.mine && <p className="flex items-center gap-2"><Utensils className="h-4 w-4 shrink-0 text-brand" /> <span>{`You: ${d.mine.diets.map((k) => tr(label(k))).join(', ')}`}</span></p>}
          <button onClick={() => setF(d.mine ?? { diets: [], note: '' })} className={d.mine ? btn.ghost : btn.primary}>{d.mine ? 'Change' : 'Say what you eat'}</button>
        </div>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); a.run(async () => { setD(await put(`/trips/${trip.code}/meals`, f)); setF(null) }) }} className="mt-5 rounded-2xl bg-surface-2 p-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="What do you eat?">{DIETS.map(([k, l]) => <button key={k} type="button" aria-pressed={f.diets.includes(k)} onClick={() => flip(k)} className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold ring-1 ring-inset ${f.diets.includes(k) ? 'bg-ink text-bg ring-ink' : 'bg-surface ring-line'}`}>{f.diets.includes(k) && <Check className="h-3.5 w-3.5" />}<span>{l}</span></button>)}</div>
          <Field label="An allergy, or something else (optional)" error={a.fields.note} className="mt-4"><input value={f.note} maxLength={160} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="No nuts" className={input} /></Field>
          <p className="mt-2 text-sm text-muted">The group sees only the numbers. The organiser sees your name and your allergy. It is deleted 30 days after the trip. With a serious allergy, tell the cook yourself too.</p>
          <div className="mt-4 flex flex-wrap gap-2"><button disabled={a.busy || !f.diets.length} className={btn.primary}>Save</button><button type="button" onClick={() => setF(null)} className={btn.ghost}>Cancel</button>{d.mine && <button type="button" disabled={a.busy} onClick={() => a.run(async () => { setD(await del(`/trips/${trip.code}/meals`)); setF(null) })} className={btn.ghost}>Delete my answer</button>}</div>
        </form>
      )}
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
    </Section>
  )
}
