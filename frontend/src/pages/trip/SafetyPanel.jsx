import { useEffect, useState } from 'react'
import { BellRing, Clock, ShieldCheck } from 'lucide-react'
import { get, post, put } from '../../api/client'
import { useLive } from '../../auth/AuthProvider'
import { Countdown, Field, Notice, input, useAction } from '../../components/form'
import { btn } from '../../components/ui'
import { Section } from './TripPanels'

const clock = (t) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Colombo' })

function Contact({ contact, onSaved, onClose }) {
  const a = useAction()
  const [f, setF] = useState({ name: contact?.name ?? '', phone: contact?.phone ?? '', relationship: contact?.relationship ?? '', email: '' })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return (
    <form onSubmit={(e) => { e.preventDefault(); a.run(async () => { await put('/me/emergency-contact', f); onSaved() }) }} className="rounded-2xl bg-surface-2 p-4">
      <p className="font-bold">Who should we tell?</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Field label="Name" error={a.fields.name}><input value={f.name} onChange={set('name')} className={input} /></Field>
        <Field label="Phone" error={a.fields.phone}><input type="tel" value={f.phone} onChange={set('phone')} className={input} /></Field>
        <Field label="Email" error={a.fields.email} className="sm:col-span-2"><input type="email" value={f.email} onChange={set('email')} className={input} /></Field>
      </div>
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
      <div className="mt-4 flex gap-2"><button disabled={a.busy || !f.name || !f.phone || !f.email} className={btn.primary}>Save contact</button>{onClose && <button type="button" onClick={onClose} className={btn.ghost}>Cancel</button>}</div>
      <p className="mt-3 text-sm text-muted">Before your first check they get one email that explains it, and they can say no.</p>
    </form>
  )
}

// "If I do not check in by then, tell my family." One email, half an hour after the time.
export default function SafetyPanel({ trip, user }) {
  const [d, setD] = useState(null)
  const [minutes, setMinutes] = useState(120)
  const [note, setNote] = useState('')
  const [editing, setEditing] = useState(false)
  const a = useAction()
  const load = () => get(`/trips/${trip.code}/safety`).then(setD).catch(() => null)
  useEffect(() => { load() }, [trip.code, trip.status]) // eslint-disable-line react-hooks/exhaustive-deps
  useLive((type, n) => type === 'notification' && n.type?.startsWith('SAFETY') && load())
  if (!d || (!d.check && (!d.open || !user.verified))) return null
  const act = (path, body) => a.run(async () => { await post(`/trips/${trip.code}/safety${path}`, body); await load() })
  const c = d.check
  return (
    <div id="safe" className="scroll-mt-24">
      <Section title="Safety check" text="Going out alone, or arriving late? Choose a time. If you do not check in, your family contact gets an email.">
        {c ? (
          <div className={`rounded-2xl p-5 ${c.alerted ? 'bg-accent-soft' : 'bg-brand-soft'}`}>
            <p className="flex items-center gap-2 text-lg font-bold">{c.alerted ? <BellRing className="h-5 w-5" /> : <Clock className="h-5 w-5" />} <span>{c.alerted ? `${c.contact} was told that you did not check in` : `Check in by ${clock(c.dueAt)}`}</span></p>
            {c.alerted ? <p className="mt-1">Tap the button and they get a second email that you are safe.</p> : <p className="mt-1">{`${c.contact} gets an email at ${clock(c.alertAt)} if you do not.`} <Countdown to={c.dueAt} /></p>}
            {c.note && <p className="mt-1 text-muted">{c.note}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              <button disabled={a.busy} onClick={() => act('/safe')} className={btn.primary}><ShieldCheck className="h-5 w-5" /> <span>I am safe</span></button>
              {!c.alerted && <button disabled={a.busy} onClick={() => act('/extend')} className={btn.ghost}>1 hour more</button>}
            </div>
          </div>
        ) : !d.ready ? (
          <Notice tone="warning">The email service is not ready for this yet, so the safety check is switched off. Tell a friend where you are going, and use the live map.</Notice>
        ) : !d.contact?.email || d.contact.stopped || editing ? (
          <>
            {d.contact?.stopped && <Notice tone="warning" className="mb-4">This person does not want these emails. Choose another contact.</Notice>}
            <Contact contact={d.contact?.stopped ? null : d.contact} onClose={editing ? () => setEditing(false) : null} onSaved={() => { setEditing(false); load() }} />
          </>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); act('', { minutes, note }) }}>
            <p><span className="text-muted">We tell</span> <b>{d.contact.name}</b> <span className="text-muted">{d.contact.email}</span> <button type="button" onClick={() => setEditing(true)} className="ml-1 font-semibold text-brand hover:underline">Change</button></p>
            <fieldset className="mt-4">
              <legend className="text-sm font-semibold">I check in again</legend>
              <div className="mt-2 flex flex-wrap gap-2">{[[60, 'In 1 hour'], [120, 'In 2 hours'], [240, 'In 4 hours'], [480, 'In 8 hours']].map(([m, label]) => <button key={m} type="button" aria-pressed={minutes === m} onClick={() => setMinutes(m)} className={`rounded-full px-4 py-2 font-medium ring-1 ring-inset ${minutes === m ? 'bg-ink text-bg ring-ink' : 'ring-line hover:bg-surface-2'}`}>{label}</button>)}</div>
            </fieldset>
            <Field label="Where are you going? (optional)" error={a.fields.note} className="mt-4"><input value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} placeholder="Walking to Ella Rock" className={input} /></Field>
            <button disabled={a.busy} className={`${btn.primary} mt-4`}><ShieldCheck className="h-5 w-5" /> <span>Start the safety check</span></button>
            {d.sample && <details className="mt-4 text-sm"><summary className="cursor-pointer font-semibold text-brand">What the email says</summary><p className="mt-2 whitespace-pre-line rounded-2xl bg-surface-2 p-4" translate="no">{d.sample}</p></details>}
          </form>
        )}
        {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
        <p className="mt-4 text-sm text-muted">This is a reminder for your family, not a rescue service. In danger, press SOS or call 119.</p>
      </Section>
    </div>
  )
}
