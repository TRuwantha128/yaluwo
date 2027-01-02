import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, LifeBuoy, Loader2, MessageCircle, Search, Star } from 'lucide-react'
import { get, post } from '../api/client'
import { useAuth } from '../auth/AuthProvider'
import { Badge, Field, Notice, input, useAction } from '../components/form'
import { btn } from '../components/ui'
import PageHero from '../components/PageHero'

const CATEGORY = { PAYMENT: 'Payment or refund', BOOKING: 'A booking', ACCOUNT: 'My account or ID check', SAFETY: 'Safety', PARTNER: 'A problem with a partner', OTHER: 'Something else' }
const STATUS = { OPEN: ['We are on it', 'accent'], WAITING: ['Waiting for you', 'brand'], RESOLVED: ['Resolved', 'success'] }

function Tickets() {
  const [d, setD] = useState(null)
  const [open, setOpen] = useState(false)
  const [trips, setTrips] = useState([])
  const [f, setF] = useState({ category: 'ACCOUNT', subject: '', message: '', tripCode: '' })
  const a = useAction()
  const load = () => get('/support/tickets').then(setD)
  useEffect(() => { load(); get('/me/trips').then((r) => setTrips(r.trips)).catch(() => null) }, [])
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  if (!d) return null
  return (
    <div className="space-y-4">
      {d.tickets.map((t) => (
        <div key={t.id} className="rounded-2xl bg-surface p-4 ring-1 ring-line">
          <Link to={`/messages/${t.threadId}`} className="flex items-center gap-3"><MessageCircle className="h-5 w-5 shrink-0 text-brand" /><span className="min-w-0 flex-1 font-semibold">{t.subject}<span className="block text-xs font-normal text-muted">{t.code}</span></span><Badge tone={STATUS[t.status][1]}>{STATUS[t.status][0]}</Badge></Link>
          {t.status === 'RESOLVED' && <div className="mt-3 flex items-center gap-2 border-t border-line pt-3 text-sm"><span className="flex-1 text-muted">{t.rating ? 'Thank you' : 'How was the help?'}</span>{[1, 2, 3, 4, 5].map((n) => <button key={n} disabled={Boolean(t.rating)} aria-label={`${n} stars`} onClick={() => a.run(async () => { await post(`/support/tickets/${t.id}/rate`, { rating: n }); load() })}><Star className={`h-6 w-6 ${n <= (t.rating ?? 0) ? 'fill-accent text-accent' : 'text-line hover:text-accent'}`} /></button>)}</div>}
        </div>
      ))}
      {!open ? <button onClick={() => setOpen(true)} className={`${btn.accent} w-full`}><LifeBuoy className="h-5 w-5" /> Ask the Yaluwo team</button> : (
        <form onSubmit={(e) => { e.preventDefault(); a.run(async () => { await post('/support/tickets', { ...f, tripCode: f.tripCode || null }); setOpen(false); setF({ ...f, subject: '', message: '' }); load() }) }} className="space-y-4 rounded-3xl bg-surface p-6 ring-1 ring-line">
          <Field label="What is it about?"><select value={f.category} onChange={set('category')} className={input}>{Object.entries(CATEGORY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          {f.category === 'SAFETY' && <Notice tone="danger">In danger now? Call Police 119 or ambulance 1990 first.</Notice>}
          {trips.length > 0 && <Field label="Which trip?" hint="if it is about one"><select value={f.tripCode} onChange={set('tripCode')} className={input}><option value="">No trip</option>{trips.map((t) => <option key={t.code} value={t.code}>{t.title}</option>)}</select></Field>}
          <Field label="In a few words" error={a.fields.subject}><input value={f.subject} onChange={set('subject')} maxLength={160} className={input} /></Field>
          <Field label="Tell us more" error={a.fields.message}><textarea value={f.message} onChange={set('message')} rows={4} maxLength={2000} className={`${input} h-auto py-3`} /></Field>
          {a.error && <Notice tone="danger">{a.error}</Notice>}
          <button disabled={a.busy} className={`${btn.primary} w-full`}>{a.busy && <Loader2 className="h-4 w-4 animate-spin" />} Send</button>
        </form>
      )}
    </div>
  )
}

export default function HelpPage() {
  const { user } = useAuth()
  const [articles, setArticles] = useState(null)
  const [q, setQ] = useState('')
  useEffect(() => { get('/help').then((r) => setArticles(r.articles)).catch(() => setArticles(false)) }, [])
  const shown = useMemo(() => (articles || []).filter((x) => `${x.title} ${x.body}`.toLowerCase().includes(q.toLowerCase())), [articles, q])
  return (
    <div className="wrap pb-20 pt-28">
      <PageHero bleed title="How can we help?"><label className="day flex max-w-xl items-center gap-3 rounded-2xl bg-surface px-4 ring-1 ring-line focus-within:ring-2 focus-within:ring-brand"><Search className="h-5 w-5 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: code, refund, ID check" className="h-14 w-full bg-transparent font-medium outline-none" aria-label="Search the help articles" /></label></PageHero>
      <div className="mt-10 grid items-start gap-10 lg:grid-cols-[1.4fr_1fr]">
        <div className="divide-y divide-line rounded-3xl bg-surface px-6 ring-1 ring-line">
          {articles === null && <p role="status" className="py-6 text-muted">One moment…</p>}
          {articles === false && <p role="status" className="py-6 text-muted">No internet, or the server is waking up. Try again in a minute.</p>}
          {articles && shown.length === 0 && <p className="py-6 text-muted">No article about that yet. Ask the team.</p>}
          {shown.map((x) => (
            <details key={x.slug} id={x.slug} className="group py-5"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-bold">{x.title}<ChevronDown className="h-5 w-5 shrink-0 text-muted transition group-open:rotate-180" /></summary><p className="mt-3 whitespace-pre-line leading-relaxed text-muted">{x.body}</p></details>
          ))}
        </div>
        <div>
          <h2 className="mb-4 text-xl font-bold">Talk to a person</h2>
          {user ? <Tickets /> : <Notice><Link to="/login?next=/help" className="font-semibold text-brand underline">Log in</Link> to write to the team. If you cannot log in, use <Link to="/forgot-password" className="font-semibold text-brand underline">Forgot password</Link>.</Notice>}
          <h2 className="mb-2 mt-10 text-xl font-bold">See a whole trip first</h2>
          <p className="text-muted">This demo opens a trip with sample people. Nothing in it is real, and nothing is saved.</p>
          <Link to="/demo" className={`${btn.ghost} mt-4`}>Open the demo</Link>
        </div>
      </div>
    </div>
  )
}
