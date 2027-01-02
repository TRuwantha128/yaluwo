import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BadgeCheck, Copy, Download, Fingerprint, KeyRound, Loader2, LogOut, ShieldCheck, Smartphone } from 'lucide-react'
import { get, post } from '../../api/client'
import CodeBoxes, { CodeSent } from '../../components/CodeBoxes'
import { formatDate } from '../../i18n/dates.js'
import { addPasskey, canPasskey, removePasskey } from '../../lib/passkey'
import { useAuth } from '../../auth/AuthProvider'
import { useConfig } from '../../config/useConfig'
import { Field, Notice, input, useAction } from '../../components/form'
import { btn } from '../../components/ui'

function TwoStep() {
  const { user, reloadUser } = useAuth()
  const [setup, setSetup] = useState(null)
  const [code, setCode] = useState('')
  const [codes, setCodes] = useState(null)
  const a = useAction()
  if (codes) {
    return (
      <div>
        <Notice tone="success">Two-step login is on. Print or copy these backup codes and keep them offline. Each works once.</Notice>
        <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-surface-2 p-4 font-mono text-sm sm:grid-cols-5">{codes.map((c) => <span key={c}>{c}</span>)}</div>
        <button onClick={() => navigator.clipboard?.writeText(codes.join('\n'))} className={`${btn.ghost} mt-3`}><Copy className="h-4 w-4" /> Copy codes</button>
      </div>
    )
  }
  if (user.twoStep) return <p className="flex items-center gap-2 font-semibold text-success"><BadgeCheck className="h-5 w-5" /> Two-step login is on</p>
  if (!setup) {
    return (
      <div>
        <p className="text-sm text-muted">Use an authenticator app (Google Authenticator, Microsoft Authenticator or Authy). Required for drivers and partners who receive payouts.</p>
        {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
        <button onClick={() => a.run(async () => setSetup(await post('/auth/2fa/setup')))} className={`${btn.primary} mt-4`}><Smartphone className="h-4 w-4" /> Turn on two-step login</button>
      </div>
    )
  }
  return (
    <div className="grid gap-6 sm:grid-cols-[auto_1fr]">
      <img src={setup.qr} alt="QR code for your authenticator app" className="h-44 w-44 rounded-2xl bg-white p-2 ring-1 ring-line" />
      <div>
        <p className="text-sm">1. Scan the code with your authenticator app, or type this key:</p>
        <p className="mt-1 break-all rounded-xl bg-surface-2 px-3 py-2 font-mono text-sm">{setup.secret}</p>
        <p className="mt-4 text-sm">2. Enter the 6-digit code it shows:</p>
        <div className="mt-2 flex gap-2">
          <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} maxLength={6} inputMode="numeric" className={`${input} tracking-[0.4em]`} aria-label="Code" />
          <button disabled={code.length !== 6 || a.busy} onClick={() => a.run(async () => { const r = await post('/auth/2fa/enable', { code }); setCodes(r.backupCodes); reloadUser() })} className={`${btn.primary} shrink-0`}>Turn on</button>
        </div>
        {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
      </div>
    </div>
  )
}

// Accounts made before SMS was connected still have to confirm the number
function PhoneCheck() {
  const { user, reloadUser } = useAuth()
  const config = useConfig()
  const [sent, setSent] = useState(null)
  const [code, setCode] = useState('')
  const a = useAction()
  if (user.phoneVerified || !config?.signup?.phoneCode) return null
  const verify = (c) => a.run(async () => { await post('/auth/phone/verify', { code: c }); reloadUser() })
  return (
    <section className="rounded-3xl bg-surface p-6 ring-1 ring-line">
      <h2 className="text-xl font-bold tracking-tight">Confirm your mobile number</h2>
      <p className="mt-1 text-sm text-muted">{user.phone} is not confirmed yet. Drivers and your group rely on it on the day.</p>
      {sent ? <div className="mt-4 max-w-sm space-y-3"><CodeSent sent={{ ...sent, channel: 'SMS' }} target={user.phone} onUse={(c) => { setCode(c); verify(c) }} /><CodeBoxes autoFocus value={code} onChange={setCode} onComplete={verify} label="SMS code" /></div> : <button disabled={a.busy} onClick={() => a.run(async () => setSent(await post('/auth/phone/send')))} className={`${btn.primary} mt-4`}>Send me a code</button>}
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
    </section>
  )
}

// The lock of the phone or laptop as one more way to log in
function DeviceLogin() {
  const [list, setList] = useState(null)
  const [can, setCan] = useState(null)
  const a = useAction()
  useEffect(() => { get('/auth/passkeys').then((r) => setList(r.passkeys)).catch(() => null); canPasskey().then(setCan) }, [])
  if (!list || can === null || (!can && !list.length)) return null
  const day = (d) => formatDate(new Date(d), { day: 'numeric', month: 'long', year: 'numeric' })
  return (
    <section className="rounded-3xl bg-surface p-6 ring-1 ring-line">
      <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight"><Fingerprint className="h-5 w-5" /> <span>Fingerprint or face login</span></h2>
      <p className="mt-1 text-sm text-muted">Log in with the lock of this device. Your fingerprint and your face never leave it: Yaluwo gets only a key. Your password still works.</p>
      {list.length > 0 && <ul className="mt-4 divide-y divide-line">{list.map((k) => <li key={k.id} className="flex items-center justify-between gap-4 py-3"><span className="min-w-0"><b className="block" translate="no">{k.device}</b><span className="text-sm text-muted">{k.used ? `Last used on ${day(k.used)}` : `Added on ${day(k.at)}`}</span></span><button type="button" disabled={a.busy} onClick={() => a.run(async () => setList((await removePasskey(k.id)).passkeys))} className="shrink-0 font-semibold text-danger underline underline-offset-4">Remove</button></li>)}</ul>}
      {can && <button type="button" disabled={a.busy} onClick={() => a.run(async () => setList((await addPasskey()).passkeys))} className={`${btn.primary} mt-4`}>{a.busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Fingerprint className="h-4 w-4" />} <span>Turn it on for this device</span></button>}
      {can && <p className="mt-3 text-sm text-muted">Only on a device that is yours. Everyone who can unlock it can log in.</p>}
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
    </section>
  )
}

function YourData() {
  const { logout } = useAuth()
  const navigate = useNavigate()
  const [closing, setClosing] = useState(false)
  const a = useAction()
  return (
    <section className="rounded-3xl bg-surface p-6 ring-1 ring-line">
      <h2 className="text-xl font-bold tracking-tight">Your data</h2>
      <p className="mt-1 text-sm text-muted">Download everything Yaluwo holds about you, or close your account.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button disabled={a.busy} onClick={() => a.run(async () => {
          const data = await get('/me/export')
          const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
          Object.assign(document.createElement('a'), { href: url, download: 'yaluwo-my-data.json' }).click()
          setTimeout(() => URL.revokeObjectURL(url), 10000)
        })} className={btn.ghost}><Download className="h-4 w-4" /> Download my data</button>
        {!closing && <button onClick={() => setClosing(true)} className={`${btn.ghost} text-danger`}>Close my account</button>}
      </div>
      {closing && (
        <div className="mt-4 rounded-2xl bg-surface-2 p-4">
          <p className="font-semibold">Close your account for good?</p>
          <p className="mt-1 text-sm text-muted">Your login, profile, quiz and contacts are removed now. Payment records stay without your name. Your ID photos are deleted automatically later. This cannot be undone.</p>
          <div className="mt-3 flex flex-wrap gap-2"><button onClick={() => setClosing(false)} className={btn.ghost}>Keep my account</button><button disabled={a.busy} onClick={() => a.run(async () => { await post('/me/close-account'); await logout(); navigate('/') })} className="inline-flex items-center gap-2 rounded-2xl bg-danger px-6 py-3 font-semibold text-white dark:text-black">Close it for good</button></div>
        </div>
      )}
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
    </section>
  )
}

export default function Security() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const config = useConfig()
  const [f, setF] = useState({ current: '', next: '', confirm: '', code: '' })
  const [done, setDone] = useState(false)
  const a = useAction()
  const out = useAction()
  const min = config?.settings?.[user.isAdmin ? 'accounts.admin_password_min' : 'accounts.password_min'] ?? 10

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 pb-16 pt-28">
      <div className="flex items-start gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand"><ShieldCheck className="h-6 w-6" /></span>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Security</h1>
          <p className="mt-1 text-muted">Nobody at Yaluwo can see your password, not even the admin.</p>
        </div>
      </div>

      <section className="rounded-3xl bg-surface p-6 ring-1 ring-line">
        <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight"><KeyRound className="h-5 w-5" /> Change password</h2>
        {done ? (
          <Notice tone="success" className="mt-4">Password changed. Your other devices were logged out, and we sent an email with a "This wasn't me" link.</Notice>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); a.run(async () => { await post('/auth/password/change', { ...f, code: f.code || undefined }); setDone(true) }) }} className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Current password" error={a.fields.current} className="sm:col-span-2"><input type="password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} className={input} autoComplete="current-password" /></Field>
            <Field label="New password" hint={`${min}+ characters, not one of your last 5`}><input type="password" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} className={input} autoComplete="new-password" /></Field>
            <Field label="Type it again" error={a.fields.confirm}><input type="password" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} className={input} autoComplete="new-password" /></Field>
            {user.twoStep && <Field label="Authenticator code" error={a.fields.code}><input value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} inputMode="numeric" className={input} /></Field>}
            {a.error && <Notice tone="danger" className="sm:col-span-2">{a.error}</Notice>}
            <div className="sm:col-span-2"><button disabled={a.busy} className={btn.primary}>{a.busy && <Loader2 className="h-4 w-4 animate-spin" />} Change password</button></div>
          </form>
        )}
      </section>

      {!user.isAdmin && <DeviceLogin />}

      <section className="rounded-3xl bg-surface p-6 ring-1 ring-line">
        <h2 className="mb-4 flex items-center gap-2 text-xl font-bold tracking-tight"><Smartphone className="h-5 w-5" /> Two-step login</h2>
        <TwoStep />
      </section>

      <section className="rounded-3xl bg-surface p-6 ring-1 ring-line">
        <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight"><LogOut className="h-5 w-5" /> Devices</h2>
        <p className="mt-1 text-sm text-muted">Logged in somewhere you don't recognise? End every session, including this one.</p>
        {out.error && <Notice tone="danger" className="mt-3">{out.error}</Notice>}
        <button onClick={() => out.run(async () => { await post('/auth/sessions/revoke-all'); await logout(); navigate(user.isAdmin ? '/admin/login' : '/login') })} className={`${btn.ghost} mt-4`}>Log out of all devices</button>
      </section>

      {!user.isAdmin && <PhoneCheck />}
      {!user.isAdmin && <YourData />}
    </div>
  )
}
