import { useEffect, useState } from 'react'
import { Check, Clock, CloudRain, MapPin, Sun, TriangleAlert } from 'lucide-react'
import { get, put } from '../../api/client'
import { useLive } from '../../auth/AuthProvider'
import { Field, Notice, input, useAction } from '../../components/form'
import { btn } from '../../components/ui'
import { getForecast, rainLevel } from '../../lib/rain'
import { todayLK } from '../../lib/sun'
import { Section } from './TripPanels'

// The day before: where, when, what weather, and is everyone coming?
export default function ReadyPanel({ trip }) {
  const a = useAction()
  const [d, setD] = useState(null)
  const [sky, setSky] = useState(null)
  const [f, setF] = useState(null)
  const show = trip.status === 'CONFIRMED' || (trip.status === 'ONGOING' && trip.startDate === todayLK())
  const load = () => show && get(`/trips/${trip.code}/ready`).then(setD).catch(() => null)
  useEffect(() => { load() }, [trip.code, show])
  useEffect(() => { if (d?.open) getForecast([{ ...trip.stops[0], nights: 0 }]).then(([x]) => setSky(x[trip.startDate] ?? null)).catch(() => null) }, [d?.open, trip.startDate])
  useLive((type, n) => type === 'notification' && n.type === 'READY' && load())
  if (!show || !d?.open) return null
  const send = (b) => a.run(async () => { setD(await put(`/trips/${trip.code}/ready`, b)); setF(null) })
  const wet = sky && rainLevel(sky) !== 'dry'
  const left = (d.list ?? []).filter((x) => x.answer !== 'YES')
  return (
    <Section id="ready" title={trip.startDate === todayLK() ? 'Today it starts. Are you ready?' : 'Tomorrow it starts. Are you ready?'}>
      <div className="space-y-2 rounded-2xl bg-brand-soft p-5">
        {d.start.time && <p className="flex items-center gap-3 text-3xl font-bold tabular-nums"><Clock className="h-6 w-6 text-brand" /> {d.start.time}</p>}
        {d.start.place ? <p className="flex items-center gap-3 text-lg font-semibold"><MapPin className="h-5 w-5 shrink-0 text-brand" /> <span translate="no">{d.start.place}</span></p> : <p>{d.lead ? 'Say where you meet, in "Meeting point" below.' : 'The organiser still has to say where you meet.'}</p>}
        {d.start.pickup && <p className="text-sm">Your own stop on the way. The time is about right, so be there a little earlier.</p>}
        {sky && <p className="flex items-center gap-3">{wet ? <CloudRain className="h-5 w-5 text-brand" /> : <Sun className="h-5 w-5 text-brand" />} <span>{wet ? `Take a rain jacket: ${Math.round(sky.chance)}% chance of rain` : `${Math.round(sky.chance)}% chance of rain`}</span></p>}
      </div>
      {f !== null ? (
        <form onSubmit={(e) => { e.preventDefault(); send({ answer: 'PROBLEM', note: f }) }} className="mt-4 rounded-2xl bg-surface-2 p-4">
          <Field label="What is the problem?" error={a.fields.note}><input value={f} maxLength={160} onChange={(e) => setF(e.target.value)} placeholder="My bus comes 20 minutes late" className={input} /></Field>
          <p className="mt-2 text-sm text-muted">Only the organiser sees this.</p>
          <div className="mt-3 flex gap-2"><button disabled={a.busy} className={btn.primary}>Send</button><button type="button" onClick={() => setF(null)} className={btn.ghost}>Cancel</button></div>
        </form>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {d.mine?.answer === 'YES' ? <p className="me-2 inline-flex items-center gap-2 font-bold text-success"><Check className="h-5 w-5" /> <span>You are ready</span></p> : <button disabled={a.busy} onClick={() => send({ answer: 'YES' })} className={`${btn.primary} !px-7 !py-4 text-lg`}><Check className="h-5 w-5" /> <span>I am ready</span></button>}
          <button disabled={a.busy} onClick={() => setF(d.mine?.note ?? '')} className={btn.ghost}><TriangleAlert className="h-4 w-4" /> <span>{d.mine?.answer === 'PROBLEM' ? 'Change my message' : 'I have a problem'}</span></button>
          {d.mine?.answer === 'PROBLEM' && <p className="w-full text-sm text-muted">The organiser knows about your problem.</p>}
        </div>
      )}
      <p className="mt-4 font-bold" aria-live="polite">{d.yes === d.people ? 'Everyone is ready' : `${d.yes} of ${d.people} are ready`}</p>
      {left.length > 0 && <ul className="mt-2 divide-y divide-line">{left.map((x, i) => <li key={i} className="py-2.5"><b translate="no">{x.name}</b>: {x.answer === 'PROBLEM' ? <span className="font-semibold text-danger">has a problem</span> : <span className="text-muted">No answer yet</span>}{x.note && <span className="block text-sm" translate="no">{x.note}</span>}</li>)}</ul>}
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
    </Section>
  )
}
