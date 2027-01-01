import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CalendarSync, Check, Copy, Lock, MessageCircle, Repeat } from 'lucide-react'
import { del, get, post } from '../../api/client'
import { Field, Notice, input, useAction } from '../../components/form'
import { formatDate } from '../../i18n/dates.js'
import { btn } from '../../components/ui'
import { settingOf, useConfig } from '../../config/useConfig'
import { tr } from '../../i18n/runtime.js'
import { tripUrl } from '../../lib/private'
import { Section } from './TripPanels'

// A private trip: its link is the only way in
export function PrivatePanel({ trip, reload }) {
  const a = useAction()
  const [copied, setCopied] = useState(false)
  const link = tripUrl(trip)
  const text = `${tr(`Join our trip on Yaluwo: ${trip.title}`)} ${link}`
  return (
    <Section id="private" title="Your private link" text="This trip is not on the Trip Board. Only people with this link can see it and ask to join. The organiser still says yes to each person.">
      <p className="truncate rounded-2xl bg-surface-2 px-4 py-3 text-sm" translate="no">{link}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className={btn.primary}><MessageCircle className="h-4 w-4" /> <span>WhatsApp</span></a>
        <button onClick={async () => { await navigator.clipboard?.writeText(link); setCopied(true) }} className={btn.ghost}><Copy className="h-4 w-4" /> <span>{copied ? 'Copied' : 'Copy link'}</span></button>
        {trip.viewer.role === 'ORGANISER' && <button disabled={a.busy} onClick={() => a.run(async () => { await post(`/trips/${trip.code}/new-link`); setCopied(false); reload() })} className={btn.ghost}><Lock className="h-4 w-4" /> <span>Make a new link</span></button>}
      </div>
      <p className="mt-3 text-sm text-muted">If the link went to the wrong people, make a new one. The old link stops working.</p>
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
    </Section>
  )
}

// A finished trip, once more with the same people
export function AgainPanel({ trip }) {
  const navigate = useNavigate()
  const config = useConfig()
  const a = useAction()
  const [date, setDate] = useState('')
  const min = new Date(Date.now() + 330 * 60000 + settingOf(config, 'trips.min_days_ahead', 5) * 864e5).toISOString().slice(0, 10)
  return (
    <Section id="again" title="Do this trip again" text="The same route, plan and seats on a new date. You can change everything before you publish. Then the people of this trip get an invitation.">
      <form onSubmit={(e) => { e.preventDefault(); a.run(async () => { const { code } = await post(`/trips/${trip.code}/again`, { startDate: date }); navigate(`/trips/${code}/edit`) }) }} className="flex flex-wrap items-end gap-3">
        <Field label="New start date" error={a.fields.startDate} className="min-w-48 flex-1 sm:max-w-64"><input type="date" min={min} value={date} onChange={(e) => setDate(e.target.value)} className={input} /></Field>
        <button disabled={a.busy || !date} className={btn.primary}><Repeat className="h-4 w-4" /> <span>Trip again</span></button>
      </form>
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
    </Section>
  )
}

const EVERY = [['WEEK', 'Every week'], ['TWO_WEEKS', 'Every two weeks'], ['MONTH', 'Every month']]
// For organisers who go again and again: Yaluwo opens the next trips by itself
export function RepeatPanel({ trip }) {
  const a = useAction()
  const [r, setR] = useState(undefined)
  const [f, setF] = useState({ every: 'WEEK', times: 4 })
  useEffect(() => { get(`/trips/${trip.code}/repeat`).then((x) => setR(x.repeat)).catch(() => setR(null)) }, [trip.code])
  if (r === undefined) return null
  const day = (d) => formatDate(new Date(`${d}T00:00:00`), { weekday: 'short', day: 'numeric', month: 'long' })
  return (
    <Section id="repeat" title="Repeat this trip" text="For a trip that you do again and again. Each new trip opens by itself four weeks before it starts, with the same route, seats and plan.">
      {r && (r.active || r.stopped) && (
        <>
          {r.active && <p className="font-bold">{EVERY.find(([k]) => k === r.every)?.[1]}</p>}
          <ul className="mt-3 divide-y divide-line">
            {r.dates.map((d) => (
              <li key={d.date} className="flex items-center justify-between gap-3 py-2.5">
                <span>{day(d.date)}</span>
                {d.code ? <Link to={`/trips/${d.code}`} className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline"><Check className="h-4 w-4" /> <span>Open the trip</span></Link> : <span className="text-sm text-muted">Opens later</span>}
              </li>
            ))}
          </ul>
        </>
      )}
      {r?.stopped && <Notice tone="warning" className="mt-3">{`It does not repeat any more. The reason: ${r.stopped}.`}</Notice>}
      {r?.active ? (
        <>
          <button disabled={a.busy} onClick={() => a.run(async () => setR((await del(`/repeats/${r.id}`)).repeat))} className={`${btn.ghost} mt-4`}>Stop repeating</button>
          <p className="mt-3 text-sm text-muted">Trips that are open stay open. Cancel them on their own page.</p>
        </>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); a.run(async () => setR((await post(`/trips/${trip.code}/repeat`, { every: f.every, times: Number(f.times) })).repeat)) }} className="mt-4 flex flex-wrap items-end gap-3">
          <Field label="How often"><select value={f.every} onChange={(e) => setF({ ...f, every: e.target.value })} className={input}>{EVERY.map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select></Field>
          <Field label="How many more trips" error={a.fields.times}><input type="number" min={1} max={12} value={f.times} onChange={(e) => setF({ ...f, times: e.target.value })} className={input} /></Field>
          <button disabled={a.busy || !(f.times >= 1 && f.times <= 12)} className={btn.primary}><CalendarSync className="h-4 w-4" /> <span>Repeat</span></button>
        </form>
      )}
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
    </Section>
  )
}
