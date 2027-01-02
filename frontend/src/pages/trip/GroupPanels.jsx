import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Copy, Link2, Plus, Ticket, X } from 'lucide-react'
import { del, get, post } from '../../api/client'
import { useLive } from '../../auth/AuthProvider'
import { Countdown, Notice, input, useAction } from '../../components/form'
import { btn } from '../../components/ui'
import { Section } from './TripPanels'

function NewPoll({ trip, onMade, close }) {
  const a = useAction()
  const [f, setF] = useState({ question: '', options: ['', ''], hours: 24 })
  const ready = f.question.trim().length > 4 && f.options.every((o) => o.trim())
  return (
    <form onSubmit={(e) => { e.preventDefault(); a.run(async () => { onMade((await post(`/trips/${trip.code}/polls`, f)).polls); close() }) }} className="space-y-3 rounded-2xl bg-surface-2 p-4">
      <label className="block text-sm font-semibold">Question<input autoFocus value={f.question} maxLength={160} onChange={(e) => setF({ ...f, question: e.target.value })} placeholder="Where do we eat on day 2?" className={`${input} mt-1`} /></label>
      {f.options.map((o, i) => (
        <div key={i} className="flex gap-2">
          <input aria-label={`Choice ${i + 1}`} value={o} maxLength={80} placeholder={`Choice ${i + 1}`} onChange={(e) => setF({ ...f, options: f.options.map((x, n) => (n === i ? e.target.value : x)) })} className={input} />
          {f.options.length > 2 && <button type="button" aria-label={`Remove choice ${i + 1}`} onClick={() => setF({ ...f, options: f.options.filter((_, n) => n !== i) })} className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl hover:bg-line"><X className="h-4 w-4" /></button>}
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        {f.options.length < 4 && <button type="button" onClick={() => setF({ ...f, options: [...f.options, ''] })} className="inline-flex items-center gap-1 text-sm font-semibold text-brand"><Plus className="h-4 w-4" /> Another choice</button>}
        <label className="ms-auto flex items-center gap-2 text-sm font-semibold">Open for<select value={f.hours} onChange={(e) => setF({ ...f, hours: Number(e.target.value) })} className={`${input} !h-10 !w-auto`}><option value={6}>6 hours</option><option value={24}>1 day</option><option value={72}>3 days</option></select></label>
      </div>
      {a.error && <Notice tone="danger">{a.error}</Notice>}
      <div className="flex gap-2"><button disabled={!ready || a.busy} className={btn.primary}>Ask the group</button><button type="button" onClick={close} className={btn.ghost}>Cancel</button></div>
    </form>
  )
}

// Group polls (section 12): the organiser asks, everyone votes
export function PollsPanel({ trip }) {
  const [polls, setPolls] = useState(null)
  const [asking, setAsking] = useState(false)
  const a = useAction()
  const organiser = trip.viewer.role === 'ORGANISER'
  const load = () => get(`/trips/${trip.code}/polls`).then((r) => setPolls(r.polls)).catch(() => setPolls([]))
  useEffect(() => {
    load()
    window.addEventListener('yaluwo:polls', load) // a poll made in the rain plan
    return () => window.removeEventListener('yaluwo:polls', load)
  }, [trip.code])
  useLive((type, n) => type === 'notification' && n.type === 'POLL' && load())
  const over = ['COMPLETED', 'CLOSED', 'CANCELLED'].includes(trip.status)
  if (!polls || (!polls.length && (!organiser || over))) return null
  const send = (path, body) => a.run(async () => setPolls((await post(path, body)).polls))
  return (
    <div id="polls" className="scroll-mt-24">
      <Section title="Decide together" action={organiser && !asking && !over && <button onClick={() => setAsking(true)} className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline"><Plus className="h-4 w-4" /> New poll</button>}>
        {asking && <NewPoll trip={trip} onMade={setPolls} close={() => setAsking(false)} />}
        {!polls.length && !asking && <p className="text-muted">Can't agree on dinner or the next stop? Ask the group and let them vote.</p>}
        <ul className="space-y-6">
          {polls.map((p) => {
            const top = Math.max(...p.options.map((o) => o.votes))
            return (
              <li key={p.id} className={asking ? 'mt-6' : ''}>
                <fieldset disabled={!p.open || a.busy}>
                  <legend className="font-bold">{p.question}</legend>
                  <div className="mt-2 space-y-2">
                    {p.options.map((o, i) => (
                      <label key={i} className={`relative flex items-center gap-3 overflow-hidden rounded-2xl border px-4 py-3 has-focus-visible:outline-2 has-focus-visible:outline-brand ${p.myVote === i ? 'border-brand' : 'border-line'} ${p.open ? 'cursor-pointer hover:bg-surface-2' : ''}`}>
                        <span className="absolute inset-y-0 start-0 bg-brand-soft transition-[width] duration-500" style={{ width: `${p.votes ? (o.votes / p.votes) * 100 : 0}%` }} />
                        <input type="radio" name={`poll-${p.id}`} checked={p.myVote === i} onChange={() => send(`/polls/${p.id}/vote`, { option: i })} className="relative h-4 w-4 accent-[var(--brand)]" />
                        <span className={`relative flex-1 ${!p.open && o.votes === top && top > 0 ? 'font-bold' : 'font-medium'}`}>{o.text}</span>
                        <span className="relative text-sm font-semibold tabular-nums">{o.votes}<span className="sr-only"> votes</span></span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <p className="mt-2 flex items-center gap-3 text-sm text-muted">{p.votes} {p.votes === 1 ? 'vote' : 'votes'}{p.open ? <Countdown to={p.closesAt} /> : <span>Closed</span>}{p.open && organiser && <button onClick={() => send(`/polls/${p.id}/close`)} className="ms-auto font-semibold text-brand hover:underline">Close now</button>}</p>
              </li>
            )
          })}
        </ul>
        {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
      </Section>
    </div>
  )
}

// The trip pass on this phone and the read-only link for family (section 16)
export function TakeAlongPanel({ trip }) {
  const a = useAction()
  const [link, setLink] = useState('')
  const [on, setOn] = useState(trip.familyLink)
  const [copied, setCopied] = useState(false)
  const live = ['CONFIRMED', 'ONGOING'].includes(trip.status)
  const make = () => a.run(async () => { setLink((await post(`/trips/${trip.code}/share`)).link); setOn(true); setCopied(false) })
  const copy = async () => { await navigator.clipboard?.writeText(link); setCopied(true) }
  return (
    <Section title="Take it with you">
      <Link to={`/trips/${trip.code}/pass`} className="flex items-center gap-4 rounded-2xl bg-brand-soft p-4 hover:ring-1 hover:ring-brand"><Ticket className="h-6 w-6 shrink-0 text-brand" /><span><b className="block">Trip pass</b><span className="text-sm text-muted">Day plan, contacts and check-in code. Works without signal.</span></span></Link>
      {live && (
        <div className="mt-5">
          <p className="font-bold">A link for your family</p>
          <p className="mt-1 text-sm text-muted">They see the plan, the vehicle and when you arrive safely. No phone numbers, no prices. It stops when the trip ends.</p>
          {link && <div className="mt-3 flex items-center gap-2 rounded-2xl bg-surface-2 p-2 ps-4"><span className="min-w-0 flex-1 truncate text-sm">{link}</span><button onClick={copy} className={`${btn.primary} !px-3 !py-2 text-sm`}><Copy className="h-4 w-4" /> {copied ? 'Copied' : 'Copy'}</button></div>}
          <div className="mt-3 flex flex-wrap gap-2">
            {link && navigator.share && <button onClick={() => navigator.share({ title: trip.title, url: link }).catch(() => null)} className={btn.ghost}>Send</button>}
            {!link && <button onClick={make} disabled={a.busy} className={btn.ghost}><Link2 className="h-4 w-4" /> {on ? 'Make a new link' : 'Make a link'}</button>}
            {on && <button onClick={() => a.run(async () => { await del(`/trips/${trip.code}/share`); setLink(''); setOn(false) })} className={`${btn.ghost} text-danger`}>Turn it off</button>}
          </div>
          {on && !link && <p className="mt-2 text-sm text-muted">A new link replaces the one you made before.</p>}
          {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
        </div>
      )}
    </Section>
  )
}
