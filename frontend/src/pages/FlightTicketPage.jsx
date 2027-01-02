import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Plane, Printer } from 'lucide-react'
import { del, get } from '../api/client'
import { useAuth } from '../auth/AuthProvider'
import FlightLine from '../components/FlightLine'
import { Notice, PageLoader, useAction } from '../components/form'
import { btn } from '../components/ui'
import { rs } from '../lib/format'
import { TestNote } from './FlightTicketsPage'
import NotFound from './NotFound'

// One ticket. Every test ticket says so in big letters, also on paper.
export default function FlightTicketPage() {
  const { ref } = useParams()
  const [params] = useSearchParams()
  const { ready } = useAuth()
  const a = useAction()
  const [t, setT] = useState(null)
  const [gone, setGone] = useState(false)
  const [sure, setSure] = useState(false)
  useEffect(() => { if (ready) get(`/tickets/${ref}`).then(setT).catch(() => setGone(true)) }, [ref, ready])
  if (gone) return <NotFound />
  if (!t) return <PageLoader />
  const off = t.status === 'CANCELLED'
  return (
    <div className="mx-auto max-w-3xl px-5 pb-20 pt-28 md:pt-32">
      <h1 className="flex items-center gap-3 text-[clamp(1.8rem,5vw,2.8rem)]">{params.get('new') && !off && <CheckCircle2 className="h-9 w-9 shrink-0 text-success" />}<span>{off ? 'This ticket is cancelled' : params.get('new') ? 'Your test ticket is ready' : 'Your test ticket'}</span></h1>
      <TestNote className="mt-5" />
      <article className={`print-keep relative mt-6 overflow-hidden rounded-3xl bg-surface ring-1 ring-line ${off ? 'opacity-60' : ''}`}>
        <div className="flex flex-wrap items-center justify-between gap-4 bg-brand p-6 text-on-brand">
          <p className="flex items-center gap-3 text-xl font-bold"><Plane className="h-6 w-6" /> <span translate="no">{t.airline}</span></p>
          <p className="text-right"><span className="block text-sm">Booking number</span><b className="font-mono text-2xl tracking-widest" translate="no">{t.ref}</b></p>
        </div>
        <p className="bg-accent-soft px-6 py-2 text-center text-lg font-bold">Test ticket. Not valid for travel.</p>
        <div className="divide-y divide-line px-6">{t.flights.map((f) => <section key={f.numbers} className="py-5"><p className="text-sm text-muted" translate="no">{f.numbers}</p><FlightLine f={f} />{f.via && <p className="text-sm text-muted">{`One stop in ${f.via.city}`}</p>}</section>)}</div>
        <div className="grid gap-5 border-t border-dashed border-line p-6 sm:grid-cols-3">
          <div className="sm:col-span-2"><p className="text-sm text-muted">{t.passengers.length === 1 ? 'Passenger' : 'Passengers'}</p><ul>{t.passengers.map((p, i) => <li key={i} className="font-bold uppercase" translate="no">{p.last} / {p.first}</li>)}</ul></div>
          <div><p className="text-sm text-muted">Paid with test money</p><p className="font-bold tabular-nums">{rs(t.total)}</p>{t.bags > 0 && <p className="text-sm text-muted">{t.bags === 1 ? '1 big bag' : `${t.bags} big bags`}</p>}</div>
        </div>
      </article>
      <div className="no-print mt-6 flex flex-wrap items-center gap-3">
        {t.trip && <Link to={`/trips/${t.trip}#flights`} className={btn.primary}><span>See it in your trip</span> <ArrowRight className="h-4 w-4" /></Link>}
        <button type="button" onClick={() => window.print()} className={btn.ghost}><Printer className="h-4 w-4" /> <span>Print</span></button>
        <Link to="/flights" className={btn.ghost}>New search</Link>
        {!off && !sure && <button type="button" onClick={() => setSure(true)} className="px-2 font-semibold text-danger hover:underline">Cancel this ticket</button>}
      </div>
      {sure && !off && <div className="no-print mt-4 rounded-2xl bg-surface-2 p-4"><p>The test ticket is cancelled, and its flights go out of your trip.</p><div className="mt-3 flex gap-2"><button type="button" disabled={a.busy} onClick={() => a.run(async () => { setT(await del(`/tickets/${t.ref}`)); setSure(false) })} className={btn.primary}>Cancel this ticket</button><button type="button" onClick={() => setSure(false)} className={btn.ghost}>Keep it</button></div></div>}
      {a.error && <Notice tone="danger" className="mt-4">{a.error}</Notice>}
    </div>
  )
}
