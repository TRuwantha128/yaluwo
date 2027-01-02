import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, CircleAlert, CircleDashed } from 'lucide-react'
import { get, put } from '../../api/client'
import { Field, Notice, PageLoader, input, useAction } from '../../components/form'
import { btn } from '../../components/ui'
import { formatDate } from '../../i18n/dates.js'
import { PageTitle } from './AdminShell'

// What the server sees by itself: [title, what to do when it is missing, where]
const AUTO = {
  EMAIL: ['Emails are sent', 'Add an email key on the server.'],
  SMS: ['Text messages are sent', 'Not needed to start: codes also go by email. It costs money for each message.'],
  DEMO_CODES: ['Test codes are off', 'DEMO_CODES must be off on the server. With it, anybody can sign up with a wrong address.'],
  LEGAL: ['The legal pages are final', 'They still say "Draft". Put in the text of the lawyer.', '/admin/settings?tab=legal'],
  BANK: ['The bank account of Yaluwo is set', 'Write the account for bank transfers.', '/admin/settings'],
  DRIVERS: ['At least one checked vehicle with valid insurance', 'Find the first real driver and check the papers.', '/admin/verifications'],
  KEYS: ['The real PayHere keys are on the server', 'You get them from PayHere after the approval. Type them on the server yourself and never send them to anybody.'],
  MODE: ['Real payments are on', 'Do this last. Change PAYHERE_MODE to live on the server.'],
}
// What only a person can know
const STEPS = {
  PAYHERE: ['PayHere approved the business', 'Open a merchant account in your own name. You need the business registration, a bank account and this website.'],
  LAWYER: ['A lawyer read the terms and the refund rules', 'Also the data protection law and the rules for carrying passengers for money.'],
  ACCOUNTANT: ['An accountant knows how the money moves', 'Yaluwo holds the money of other people for some days. Ask about tax and invoices.'],
  TOURISM: ['The tourism board was asked', 'Ask the SLTDA if Yaluwo needs a licence, and what guides and drivers must have.'],
  SECURITY: ['Somebody from outside tested the security', 'Not the people who built it.'],
  BACKUP: ['A backup was brought back once, as a test', 'A backup that was never tried is only a hope.'],
  SUPPORT: ['Somebody answers the phone during trips', 'For SOS and problems on the road, also on Sundays.'],
  TICKETS: ['A contract with a seller of flight tickets', 'Only for real tickets. When real payments are on, the test airline switches itself off.'],
}
const Row = ({ ok, soft, title, text, children }) => {
  const Icon = ok ? Check : soft ? CircleDashed : CircleAlert
  return (
    <li className="flex gap-4 py-4">
      <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full ${ok ? 'bg-brand-soft text-brand' : soft ? 'bg-surface-2 text-muted' : 'bg-accent-soft text-accent'}`}><Icon className="h-4 w-4" role="img" aria-label={ok ? 'Ready' : soft ? 'Not needed to start' : 'Missing'} /></span>
      <div className="min-w-0 flex-1"><p className="font-bold">{title}</p>{text && <p className="text-sm text-muted">{text}</p>}{children}</div>
    </li>
  )
}
function Step({ s, save }) {
  const [note, setNote] = useState(null)
  const a = useAction()
  const [title, text] = STEPS[s.key]
  return (
    <Row ok={s.done} soft={!s.must} title={title} text={s.done ? null : text}>
      {s.done ? <p className="text-sm text-muted">{s.note && <span translate="no">{s.note}. </span>}<span>{`${s.by ?? 'Owner'}, ${formatDate(new Date(s.at), { day: 'numeric', month: 'long', year: 'numeric' })}`}</span> <button disabled={a.busy} onClick={() => a.run(() => save(s.key, { done: false }))} className="ms-1 font-semibold text-brand hover:underline">Not done</button></p>
        : note === null ? <button onClick={() => setNote('')} className="mt-1 text-sm font-semibold text-brand hover:underline">This is done</button> : (
          <form onSubmit={(e) => { e.preventDefault(); a.run(async () => { await save(s.key, { done: true, note }); setNote(null) }) }} className="mt-3 flex flex-wrap items-end gap-3">
            <Field label="Who and when?" className="min-w-52 flex-1"><input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} className={input} /></Field>
            <button disabled={a.busy || note.trim().length < 3} className={btn.primary}>Save</button><button type="button" onClick={() => setNote(null)} className={btn.ghost}>Cancel</button>
          </form>
        )}
      {a.error && <Notice tone="danger" className="mt-2">{a.error}</Notice>}
    </Row>
  )
}

export default function AdminLaunch() {
  const [d, setD] = useState(null)
  useEffect(() => { get('/admin/launch').then(setD) }, [])
  if (!d) return <PageLoader />
  const save = async (key, body) => setD(await put(`/admin/launch/${key}`, body))
  return (
    <div className="max-w-5xl">
      <PageTitle title="Ready for real money?" text="This page only shows what is ready. It does not switch anything on." />
      <p className="text-4xl font-bold tracking-tight">{`${d.ready} of ${d.of}`}</p>
      <div role="progressbar" aria-label="Ready for real money?" aria-valuemin={0} aria-valuemax={d.of} aria-valuenow={d.ready} className="mt-3 h-3 max-w-md overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-brand" style={{ width: `${(d.ready / d.of) * 100}%` }} /></div>
      <Notice tone={d.live && d.ready < d.of ? 'danger' : 'info'} className="mt-5 max-w-2xl">{d.live ? (d.ready < d.of ? 'Real payments are on, but some things are missing. Look at them today.' : 'Real payments are on, and everything is ready.') : 'Payments are in test mode. No real money moves.'}</Notice>
      <div className="mt-8 grid items-start gap-6 lg:grid-cols-2">
        <section className="rounded-3xl bg-surface p-6 ring-1 ring-line"><h2 className="text-xl font-bold">Yaluwo looks at these</h2><ul className="mt-2 divide-y divide-line">{d.auto.map((x) => { const [title, text, to] = AUTO[x.key]; return <Row key={x.key} ok={x.ok} soft={x.soft} title={title} text={x.ok ? null : text}>{!x.ok && to && <Link to={to} className="text-sm font-semibold text-brand hover:underline">Open the page</Link>}</Row> })}</ul></section>
        <section className="rounded-3xl bg-surface p-6 ring-1 ring-line"><h2 className="text-xl font-bold">You tick these</h2><ul className="mt-2 divide-y divide-line">{d.steps.map((s) => <Step key={s.key} s={s} save={save} />)}</ul></section>
      </div>
    </div>
  )
}
