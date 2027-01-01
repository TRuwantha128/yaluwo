import { useEffect, useState } from 'react'
import { Check, Clock, Timer } from 'lucide-react'
import { del, get, post } from '../../api/client'
import { useLive } from '../../auth/AuthProvider'
import { Field, Notice, input, useAction } from '../../components/form'
import { btn } from '../../components/ui'
import { Section } from './TripPanels'

const clock = (d) => new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Colombo' })
// "14:30" is the next 14:30 in Sri Lanka
function nextTime(hhmm) {
  const day = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10)
  const at = new Date(`${day}T${hhmm}:00+05:30`)
  return at > new Date() ? at : new Date(at.getTime() + 864e5)
}
const left = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); const h = Math.floor(s / 3600); return `${h ? `${h}:` : ''}${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` }

// A short sound and a buzz while the page is open. The message from the server comes also when it is closed.
function beep() {
  try { navigator.vibrate?.([300, 120, 300]) } catch { /* not on this phone */ }
  try {
    const ctx = new AudioContext()
    for (const [t, f] of [[0, 880], [0.25, 1175], [0.5, 880]]) { const o = ctx.createOscillator(); const g = ctx.createGain(); o.frequency.value = f; g.gain.value = 0.15; o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.18) }
    setTimeout(() => ctx.close(), 1500)
  } catch { /* sound is off */ }
}

function Set_({ onSet, busy, fields }) {
  const [place, setPlace] = useState('')
  const [time, setTime] = useState('')
  const quick = (min) => onSet({ place: place.trim() || 'The van', at: new Date(Date.now() + min * 60000) })
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSet({ place: place.trim() || 'The van', at: nextTime(time) }) }}>
      <Field label="Where do you meet?" error={fields.place}><input value={place} maxLength={120} onChange={(e) => setPlace(e.target.value)} placeholder="The van, big car park" className={input} /></Field>
      <p className="mt-4 text-sm font-semibold">When?</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {[30, 60, 90, 120].map((m) => <button key={m} type="button" disabled={busy} onClick={() => quick(m)} className={btn.ghost}>{m < 60 ? `In ${m} minutes` : m === 60 ? 'In 1 hour' : m === 90 ? 'In 1½ hours' : 'In 2 hours'}</button>)}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2"><input type="time" aria-label="At this time" value={time} onChange={(e) => setTime(e.target.value)} className={`${input} !w-36`} /><button disabled={busy || !time} className={btn.primary}><Timer className="h-4 w-4" /> <span>Tell everyone</span></button></div>
    </form>
  )
}

// A stop on the way: when to be back, and who is there
export default function GatherPanel({ trip }) {
  const [d, setD] = useState(null)
  const [, tick] = useState(0)
  const a = useAction()
  const show = ['CONFIRMED', 'ONGOING'].includes(trip.status)
  const load = () => show && get(`/trips/${trip.code}/gather`).then(setD).catch(() => null)
  useEffect(() => { load() }, [trip.code, trip.status])
  useLive((type, x) => type === 'gather' && x.code === trip.code && load())
  const g = d?.gather
  const at = g ? new Date(g.at).getTime() : 0
  useEffect(() => {
    if (!at) return
    const t = setInterval(() => tick((n) => n + 1), 1000)
    const wait = at - 600000 - Date.now()
    const alarm = wait > 0 && wait < 864e5 && !g.mine ? setTimeout(beep, wait) : null
    return () => { clearInterval(t); clearTimeout(alarm) }
  }, [at, g?.mine])
  if (!show || !d || (!g && !d.canSet)) return null
  const ms = at - Date.now()
  const missing = g?.people.filter((p) => !p.here) ?? []
  const act = (fn) => a.run(async () => setD(await fn()))
  return (
    <Section id="gather" title="Back at the van" text={g ? undefined : 'Stopping somewhere? Set a time. Every phone counts down and gets a message 10 minutes before.'}>
      {!g ? <Set_ busy={a.busy} fields={a.fields} onSet={(b) => act(() => post(`/trips/${trip.code}/gather`, b))} /> : (
        <>
          <div className={`rounded-2xl p-5 text-center ${ms <= 0 ? 'bg-danger text-white dark:text-black' : ms < 600000 ? 'bg-accent text-on-accent' : 'bg-brand-soft'}`}>
            <p className="font-semibold"><Clock className="mr-1.5 inline h-4 w-4" /><span>{`Be back at ${clock(g.at)}`}</span></p>
            <p className="my-1 text-6xl font-bold tabular-nums tracking-tight" role="timer">{ms > 0 ? left(ms) : '00:00'}</p>
            <p className="font-semibold">{g.place}</p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {g.mine ? <button disabled={a.busy} onClick={() => act(() => post(`/gathers/${g.id}/here`, { here: false }))} className={btn.ghost}><Check className="h-4 w-4 text-success" /> <span>You are here</span></button>
              : <button disabled={a.busy} onClick={() => act(() => post(`/gathers/${g.id}/here`, { here: true }))} className={`${btn.primary} !px-7 !py-4 text-lg`}><Check className="h-5 w-5" /> <span>I am here</span></button>}
            {d.canSet && <button disabled={a.busy} onClick={() => act(() => post(`/gathers/${g.id}/later`))} className={btn.ghost}>10 minutes more</button>}
            {d.canSet && <button disabled={a.busy} onClick={() => act(() => del(`/gathers/${g.id}`))} className={btn.ghost}>We are leaving</button>}
          </div>
          <p className="mt-5 font-bold" aria-live="polite">{missing.length ? `${g.people.length - missing.length} of ${g.people.length} are back` : 'Everyone is back. You can go!'}</p>
          <ul className="mt-2 flex flex-wrap gap-2">{g.people.map((p) => <li key={p.id} className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold ${p.here ? 'bg-[color-mix(in_oklab,var(--success)_14%,var(--surface))] text-success' : 'bg-surface-2'}`}>{p.here && <Check className="h-3.5 w-3.5" />}<span translate="no">{p.name}</span><span className="sr-only">{p.here ? 'here' : 'not here yet'}</span></li>)}</ul>
        </>
      )}
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
    </Section>
  )
}
