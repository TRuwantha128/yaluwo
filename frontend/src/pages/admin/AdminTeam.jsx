import { LOCALE } from '../../i18n/runtime.js'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Copy, Download, Loader2, MailPlus, Star } from 'lucide-react'
import { del, download, get, post, put } from '../../api/client'
import { useLive } from '../../auth/AuthProvider'
import Chat from '../../components/Chat'
import { Badge, Countdown, Field, Notice, PageLoader, input, useAction } from '../../components/form'
import { Logo, btn } from '../../components/ui'
import { rs } from '../../lib/format'
import { PageTitle } from './AdminShell'

const when = (d) => (d ? new Date(d).toLocaleString(LOCALE, { dateStyle: 'medium', timeStyle: 'short' }) : 'never')
const ROLE_TEXT = {
  VERIFICATION: ['Verification', 'IDs, licences, vehicles, listings, first trips'],
  FINANCE: ['Finance', 'Payments, slips, payouts, refunds, disputes'],
  SUPPORT: ['Support', 'Tickets, SOS, users, reports'],
  MARKETING: ['Marketing', 'Lists and growth numbers'],
}

function RolePicker({ value, onChange }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {Object.entries(ROLE_TEXT).map(([id, [label, text]]) => (
        <label key={id} className={`flex cursor-pointer items-start gap-3 rounded-2xl p-3 ring-1 ${value.includes(id) ? 'bg-brand-soft ring-brand' : 'ring-line'}`}>
          <input type="checkbox" checked={value.includes(id)} onChange={() => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id])} className="mt-1 h-4 w-4 accent-[var(--brand)]" />
          <span className="text-sm"><b>{label}</b><span className="block text-muted">{text}</span></span>
        </label>
      ))}
    </div>
  )
}

export function AdminStaff() {
  const [d, setD] = useState(null)
  const [f, setF] = useState({ name: '', email: '', permissions: ['VERIFICATION'] })
  const [made, setMade] = useState(null)
  const [edit, setEdit] = useState(null)
  const a = useAction()
  const load = () => get('/admin/staff').then(setD)
  useEffect(() => { load() }, [])
  if (!d) return <PageLoader />
  const invite = (e) => {
    e.preventDefault()
    a.run(async () => {
      setMade({ ...(await post('/admin/staff/invites', f)), email: f.email })
      setF({ name: '', email: '', permissions: ['VERIFICATION'] })
      load()
    })
  }
  return (
    <div>
      <PageTitle title="Staff" text="Staff join only by your invitation, use two-step login, and see only the screens for their roles." />
      <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <div className="space-y-3">
          {d.staff.length === 0 && d.invites.length === 0 && <Notice>No staff yet. Invite someone to share the ID checks and support.</Notice>}
          {d.staff.map((s) => (
            <div key={s.id} className="rounded-3xl bg-surface p-5 ring-1 ring-line">
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1"><p className="font-bold">{s.name}</p><p className="truncate text-sm text-muted">{s.email} · last login {when(s.lastLoginAt)}</p></div>
                {s.status === 'ACTIVE' ? <Badge tone="success">Active</Badge> : <Badge tone="danger">Suspended</Badge>}
              </div>
              {edit?.id === s.id ? (
                <div className="mt-4 space-y-3"><RolePicker value={edit.permissions} onChange={(permissions) => setEdit({ ...edit, permissions })} />
                  <div className="flex gap-2"><button disabled={a.busy || !edit.permissions.length} onClick={() => a.run(async () => { await put(`/admin/staff/${s.id}`, { permissions: edit.permissions }); setEdit(null); load() })} className={btn.primary}>Save</button><button onClick={() => setEdit(null)} className={btn.ghost}>Cancel</button></div></div>
              ) : (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {s.permissions.map((p) => <Badge key={p} tone="brand">{ROLE_TEXT[p]?.[0] ?? p}</Badge>)}
                  <span className="flex-1" />
                  <button onClick={() => setEdit(s)} className="text-sm font-semibold text-brand hover:underline">Change roles</button>
                  <button onClick={() => a.run(async () => { await put(`/admin/staff/${s.id}`, { active: s.status !== 'ACTIVE' }); load() })} className={`text-sm font-semibold hover:underline ${s.status === 'ACTIVE' ? 'text-danger' : 'text-success'}`}>{s.status === 'ACTIVE' ? 'Suspend' : 'Restore'}</button>
                </div>
              )}
            </div>
          ))}
          {d.invites.map((i) => (
            <div key={i.id} className="flex flex-wrap items-center gap-3 rounded-3xl border-2 border-dashed border-line p-5">
              <div className="min-w-0 flex-1"><p className="font-semibold">{i.name}</p><p className="text-sm text-muted">{i.email} · {i.expired ? 'invitation expired' : <Countdown to={i.expiresAt} />}</p></div>
              <button onClick={() => a.run(async () => { await del(`/admin/staff/invites/${i.id}`); load() })} className="text-sm font-semibold text-danger hover:underline">Cancel invitation</button>
            </div>
          ))}
        </div>
        <form onSubmit={invite} className="space-y-4 self-start rounded-3xl bg-surface p-6 ring-1 ring-line">
          <h2 className="text-lg font-bold">Invite someone</h2>
          <Field label="Full name" error={a.fields.name}><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={input} /></Field>
          <Field label="Work email" error={a.fields.email}><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className={input} /></Field>
          <RolePicker value={f.permissions} onChange={(permissions) => setF({ ...f, permissions })} />
          {a.error && <Notice tone="danger">{a.error}</Notice>}
          {made && (made.sent ? <Notice tone="success">Invitation sent to {made.email}.</Notice> : (
            <Notice tone="warning">No email service is set up, so send this link yourself. It works once.
              <button type="button" onClick={() => navigator.clipboard?.writeText(made.link)} className="mt-2 flex w-full items-center gap-2 break-all rounded-xl bg-surface p-2 text-start font-mono text-xs ring-1 ring-line"><Copy className="h-4 w-4 shrink-0" /> {made.link}</button>
            </Notice>
          ))}
          <button disabled={a.busy || f.name.length < 3 || !f.email.includes('@') || !f.permissions.length} className={`${btn.primary} w-full`}>{a.busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <MailPlus className="h-4 w-4" />} Send invitation</button>
        </form>
      </div>
    </div>
  )
}

// The page behind the invitation link
export function StaffJoin({ base = '/staff-join' }) {
  const { token } = useParams()
  const navigate = useNavigate()
  const [d, setD] = useState(null)
  const [f, setF] = useState({ name: '', phone: '', password: '', confirm: '', code: '', moveEmail: false })
  const [codes, setCodes] = useState(null)
  const a = useAction()
  useEffect(() => { a.run(async () => setD(await get(`${base}/${token}`))) }, [token])
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return (
    <main className="grid min-h-screen place-items-center bg-bg px-4 py-10">
      <div className="w-full max-w-md rounded-3xl bg-surface p-8 shadow-xl ring-1 ring-line">
        <Logo />
        {codes ? (
          <>
            <h1 className="mt-6 text-2xl font-bold">You are in</h1>
            <p className="mt-2 text-sm text-muted">Print these backup codes and keep them offline. Each one works once, if you lose your phone. They are not shown again.</p>
            <ul className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-surface-2 p-4 font-mono text-sm">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
            <button onClick={() => navigate('/admin/login')} className={`${btn.primary} mt-6 w-full`}>I saved them. Log in</button>
          </>
        ) : !d ? (a.error ? <Notice tone="danger" className="mt-6">{a.error}</Notice> : <PageLoader />) : (
          <form onSubmit={(e) => { e.preventDefault(); a.run(async () => setCodes((await post(`${base}/${token}`, f)).backupCodes)) }} className="mt-6 space-y-4">
            <h1 className="text-2xl font-bold">{d.owner ? 'Create the owner account' : `Welcome, ${d.name.split(' ')[0]}`}</h1>
            <p className="text-sm text-muted">{d.email}</p>
            {d.owner && <Field label="Full name" error={a.fields.name}><input value={f.name} onChange={set('name')} autoComplete="name" className={input} /></Field>}
            <Field label="Mobile number" error={a.fields.phone}><input type="tel" value={f.phone} onChange={set('phone')} placeholder="077 123 4567" className={input} /></Field>
            <Field label="Password" hint={`at least ${d.minPassword} characters`} error={a.fields.password}><input type="password" autoComplete="new-password" value={f.password} onChange={set('password')} className={input} /></Field>
            <Field label="Type it again" error={a.fields.confirm}><input type="password" autoComplete="new-password" value={f.confirm} onChange={set('confirm')} className={input} /></Field>
            <div className="flex gap-4 rounded-2xl bg-surface-2 p-4">
              <img src={d.qr} alt="Code to scan with your authenticator app" className="h-28 w-28 rounded-xl bg-white" />
              <p className="text-sm"><b>Two-step login.</b> Scan this with Google Authenticator or a similar app. Or type the key:<span className="mt-1 block break-all font-mono text-xs">{d.secret}</span></p>
            </div>
            <Field label="6-digit code from the app" error={a.fields.code}><input inputMode="numeric" value={f.code} onChange={set('code')} className={`${input} text-center tracking-[0.4em]`} /></Field>
            {d.hasAccount && (
              <label className="flex cursor-pointer gap-3 rounded-2xl bg-accent-soft p-4 text-sm">
                <input type="checkbox" checked={f.moveEmail} onChange={(e) => setF({ ...f, moveEmail: e.target.checked })} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand-ui)]" />
                <span><b>Move my email and number from my ordinary account.</b> <span>Its trips stay, but you can no longer log in to it.</span></span>
              </label>
            )}
            {a.error && <Notice tone="danger">{a.error}</Notice>}
            <button disabled={a.busy || f.code.length < 6 || (d.hasAccount && !f.moveEmail)} className={`${btn.primary} w-full`}>{a.busy && <Loader2 className="h-4 w-4 animate-spin" />} {d.owner ? 'Create the owner account' : 'Join the team'}</button>
          </form>
        )}
      </div>
    </main>
  )
}

// /admin/setup: open only while the site has no owner (see backend/src/routes/admin/setup.js)
export function OwnerSetup() {
  const [open, setOpen] = useState(null)
  const [sent, setSent] = useState(false)
  const a = useAction()
  useEffect(() => { get('/owner-setup').then(() => setOpen(true)).catch(() => setOpen(false)) }, [])
  if (open === null) return <PageLoader />
  return (
    <main className="grid min-h-screen place-items-center bg-bg px-4 py-10">
      <div className="w-full max-w-md rounded-3xl bg-surface p-8 ring-1 ring-line">
        <Logo />
        <h1 className="mt-6 text-2xl">{open ? 'First-time setup' : 'Setup is closed'}</h1>
        {!open ? <p className="mt-3 text-muted">The owner account exists already, or setup is not switched on. <Link to="/admin/login" className="font-semibold text-brand underline underline-offset-4">Log in</Link></p> : sent ? <Notice tone="success" className="mt-5">A link is on its way to the owner's email. It lasts one hour. Check the spam folder too.</Notice> : (
          <>
            <p className="mt-3 text-muted">This site has no owner yet. We email a link to the address set on the server. Have your phone ready with Google Authenticator or a similar app.</p>
            {a.error && <Notice tone="danger" className="mt-4">{a.error}</Notice>}
            <button disabled={a.busy} onClick={() => a.run(async () => { await post('/owner-setup'); setSent(true) })} className={`${btn.primary} mt-6 w-full`}>Email me the link</button>
          </>
        )}
      </div>
    </main>
  )
}

// ---------- Support ----------
export function AdminSupport() {
  const [rows, setRows] = useState(null)
  const [status, setStatus] = useState('OPEN')
  const load = () => get('/admin/support', { status }).then((r) => setRows(r.tickets))
  useEffect(() => { setRows(null); load() }, [status])
  useLive((type) => type === 'inbox' && load())
  return (
    <div>
      <PageTitle title="Support" text="Urgent tickets first. The clock is the first reply." />
      <div className="mb-4 flex gap-2">{[['OPEN', 'Needs a reply'], ['WAITING', 'Waiting for the person'], ['RESOLVED', 'Resolved']].map(([s, l]) => <button key={s} onClick={() => setStatus(s)} className={`rounded-full px-4 py-2 text-sm font-semibold ${status === s ? 'bg-ink text-bg' : 'bg-surface ring-1 ring-line'}`}>{l}</button>)}</div>
      {!rows ? <PageLoader /> : rows.length === 0 ? <Notice>Nothing here.</Notice> : (
        <ul className="space-y-2">{rows.map((t) => (
          <li key={t.id}><Link to={`/admin/support/${t.id}`} className="flex flex-wrap items-center gap-3 rounded-2xl bg-surface px-4 py-3 ring-1 ring-line hover:ring-brand">
            <Badge tone={{ URGENT: 'danger', HIGH: 'accent' }[t.priority] ?? 'neutral'}>{t.priority.toLowerCase()}</Badge>
            <span className="min-w-0 flex-1 font-semibold">{t.subject}<span className="block text-xs font-normal text-muted">{t.person} · {t.category.toLowerCase()}{t.tripCode ? ` · ${t.tripCode}` : ''}</span></span>
            {t.rating && <span className="inline-flex items-center gap-1 text-sm"><Star className="h-4 w-4 fill-accent text-accent" /> {t.rating}</span>}
            {status === 'OPEN' && t.dueAt && <Countdown to={t.dueAt} className="text-xs" />}
          </Link></li>
        ))}</ul>
      )}
    </div>
  )
}

export function AdminTicket() {
  const { id } = useParams()
  const [t, setT] = useState(null)
  const a = useAction()
  const load = () => get(`/admin/support/${id}`).then((r) => setT(r.ticket))
  useEffect(() => { load() }, [id])
  if (!t) return <PageLoader />
  return (
    <div>
      <PageTitle title={t.subject} text={`${t.code} · ${t.person} · ${t.category.toLowerCase()}`} action={<div className="flex gap-2"><Link to={`/admin/users/${t.userId}`} className={btn.ghost}>User</Link>{t.tripCode && <Link to={`/admin/trips/${t.tripCode}`} className={btn.ghost}>Trip</Link>}<button disabled={a.busy} onClick={() => a.run(async () => { await post(`/admin/support/${id}/status`, { status: t.status === 'RESOLVED' ? 'OPEN' : 'RESOLVED' }); load() })} className={btn.primary}>{t.status === 'RESOLVED' ? 'Open again' : 'Mark resolved'}</button></div>} />
      <Chat threadId={t.threadId} className="h-[70vh]" />
    </div>
  )
}

// ---------- Numbers ----------
const Tile = ({ label, value, sub }) => <div className="rounded-3xl bg-surface p-5 ring-1 ring-line"><p className="text-sm text-muted">{label}</p><p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>{sub && <p className="mt-1 text-xs text-muted">{sub}</p>}</div>

function Bars({ rows, empty = 'Nothing in this period.' }) {
  const max = Math.max(1, ...rows.map((r) => r[1]))
  if (!rows.some((r) => r[1])) return <p className="text-sm text-muted">{empty}</p>
  return <ul className="space-y-2.5">{rows.map(([label, n]) => <li key={label} className="grid grid-cols-[9rem_1fr_auto] items-center gap-3 text-sm"><span className="truncate" title={label}>{label}</span><span className="h-2.5 rounded-full bg-surface-2"><span className="block h-full rounded-full bg-brand" style={{ width: `${Math.max(2, (n / max) * 100)}%` }} /></span><b className="tabular-nums">{n}</b></li>)}</ul>
}

export function AdminAnalytics() {
  const [days, setDays] = useState(30)
  const [d, setD] = useState(null)
  const a = useAction()
  useEffect(() => { get('/admin/analytics', { days }).then(setD) }, [days])
  if (!d) return <PageLoader />
  const card = 'rounded-3xl bg-surface p-6 ring-1 ring-line'
  const auto = d.idChecks.byResult
  return (
    <div>
      <PageTitle title="Growth and money" text={`Since ${d.from}`} action={<div className="flex gap-2">{[7, 30, 90, 365].map((n) => <button key={n} onClick={() => setDays(n)} className={`rounded-full px-4 py-2 text-sm font-semibold ${days === n ? 'bg-ink text-bg' : 'bg-surface ring-1 ring-line'}`}>{n === 365 ? 'Year' : `${n} days`}</button>)}</div>} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tile label="New accounts" value={d.growth.signups} sub={`${d.growth.verified} ID verified`} />
        <Tile label="Trips confirmed" value={d.trips.confirmed} sub={`${d.trips.created} created`} />
        <Tile label="Paid by travellers" value={rs(d.money.paid)} sub={`${rs(d.money.refunds)} refunded`} />
        <Tile label="Yaluwo income" value={rs(d.money.bookingFees + d.money.commission)} sub={`fees ${rs(d.money.bookingFees)} · commission ${rs(d.money.commission)}`} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className={card}><h2 className="mb-4 font-bold">From sign-up to paid</h2><Bars rows={[['Signed up', d.funnel.signups], ['ID verified', d.funnel.verified], ['Asked to join', d.funnel.asked], ['Paid', d.funnel.paid]]} /></section>
        <section className={card}><h2 className="mb-4 font-bold">Automatic ID checks</h2><Bars rows={[['Clear match', auto.MATCH ?? 0], ['Not certain', auto.REVIEW ?? 0], ['Difference found', auto.MISMATCH ?? 0]]} empty="No automatic checks yet." />{d.idChecks.staffHours != null && <p className="mt-4 text-sm text-muted">Staff decide in {d.idChecks.staffHours} hours on average.</p>}</section>
        <section className={card}><h2 className="mb-4 font-bold">Most planned stops</h2><Bars rows={d.places.map((p) => [p.name, p.n])} /></section>
        <section className={card}><h2 className="mb-4 font-bold">Quality</h2><Bars rows={[['Disputes', d.quality.disputes], ['Reports', d.quality.reports], ['Support tickets', d.quality.tickets]]} empty="No problems reported." /></section>
      </div>
      <section className={`${card} mt-6`}>
        <h2 className="font-bold">Download for Excel</h2>
        <p className="mt-1 text-sm text-muted">Each download is recorded in the audit log.</p>
        <div className="mt-4 flex flex-wrap gap-2">{['users', 'trips', 'payments', 'refunds', 'payouts', 'invoices'].map((n) => <button key={n} disabled={a.busy} onClick={() => a.run(() => download(`/admin/exports/${n}.csv`, `yaluwo-${n}.csv`))} className={`${btn.ghost} capitalize`}><Download className="h-4 w-4" /> {n}</button>)}</div>
        {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
      </section>
    </div>
  )
}
