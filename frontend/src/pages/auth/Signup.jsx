import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, Car, Check, Eye, EyeOff, Hotel, Loader2, MapPinned, Mountain, ScanFace, Users, Waves } from 'lucide-react'
import AuthShell from './AuthShell'
import { get, post } from '../../api/client'
import { useAuth } from '../../auth/AuthProvider'
import { useConfig } from '../../config/useConfig'
import { Field, Notice, input, useAction } from '../../components/form'
import { btn } from '../../components/ui'
import { COUNTRIES, COUNTRY, nameOf } from '../../lib/world'
import CodeBoxes, { CodeSent } from '../../components/CodeBoxes'

// One contact (email or mobile) confirmed with a 6-digit code
function CodeField({ channel, label, type, placeholder, value, onChange, proof, onProof }) {
  const [sent, setSent] = useState(null) // { minutes, demoCode }
  const [code, setCode] = useState('')
  const [wait, setWait] = useState(0)
  const a = useAction()
  useEffect(() => {
    if (wait <= 0) return
    const t = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  const send = () =>
    a.run(async () => {
      const r = await post('/auth/otp/send', { channel, target: value, purpose: 'REGISTER' })
      setSent(r)
      setCode('')
      setWait(30)
    })
  const verify = (c) =>
    a.run(async () => {
      const r = await post('/auth/otp/verify', { channel, target: value, purpose: 'REGISTER', code: c })
      onProof(r.proof)
    })
  const valid = channel === 'EMAIL' ? /^\S+@\S+\.\S+$/.test(value) : value.replace(/\D/g, '').length >= 9

  return (
    <div>
      <Field label={label}>
        <div className="flex gap-2">
          <input type={type} value={value} disabled={Boolean(proof)} onChange={(e) => { onChange(e.target.value); setSent(null) }} placeholder={placeholder} className={input} autoComplete={channel === 'EMAIL' ? 'email' : 'tel'} />
          {proof ? (
            <span className="inline-flex h-12 shrink-0 items-center gap-1.5 rounded-2xl bg-[color-mix(in_oklab,var(--success)_14%,var(--surface))] px-4 text-sm font-semibold text-success">
              <Check className="h-4 w-4" /> Confirmed
            </span>
          ) : (
            <button type="button" onClick={send} disabled={a.busy || !valid || (sent && wait > 0)} className={`${btn.ghost} h-12 shrink-0 !px-4 text-sm`}>
              {a.busy && !sent ? <Loader2 className="h-4 w-4 animate-spin" /> : sent ? (wait > 0 ? `Send again in ${wait}s` : 'Send again') : 'Send code'}
            </button>
          )}
        </div>
      </Field>
      {sent && !proof && (
        <div className="mt-3 rounded-2xl bg-surface-2 p-4">
          <div className="mb-3"><CodeSent sent={{ ...sent, channel }} target={value} onUse={(c) => { setCode(c); verify(c) }} /></div>
          <CodeBoxes autoFocus value={code} onChange={setCode} onComplete={verify} label={`Code sent to ${value}`} />
          {a.busy && <p className="mt-2 flex items-center gap-2 text-sm text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Checking</p>}
        </div>
      )}
      {a.error && <p className="mt-2 text-sm font-medium text-danger" role="alert">{a.error}</p>}
    </div>
  )
}

const ROLES = [
  { id: null, title: 'Traveller', text: 'Create trips and join other people', Icon: Users },
  { id: 'DRIVER', title: 'Driver with my own vehicle', text: 'Get trip requests and send offers', Icon: Car },
  { id: 'FLEET', title: 'Fleet or rental company', text: 'Many vehicles and drivers', Icon: MapPinned },
  { id: 'SUPPLIER', title: 'Hotel, restaurant or village host', text: 'Rooms, set menus, home meals and craft visits', Icon: Hotel },
  { id: 'GUIDE', title: 'Tour guide', text: 'SLTDA-licensed guides: offer days or site visits', Icon: Mountain },
  { id: 'ACTIVITY', title: 'Activity provider', text: 'Safaris, surf lessons, whale watching, classes', Icon: Waves },
]
const STEPS = ['Contact', 'About you', 'Your role', 'Agree', 'ID check']

function strength(pw, min) {
  let n = 0
  if (pw.length >= min) n++
  if (pw.length >= min + 4) n++
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) n++
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) n++
  return n
}

export default function Signup() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { login, setMode } = useAuth()
  const config = useConfig()
  const phoneCode = config?.signup?.phoneCode ?? true
  const [step, setStep] = useState(0)
  const [show, setShow] = useState(false)
  const [f, setF] = useState({ email: '', phone: '', emailProof: null, phoneProof: null, fullName: '', gender: '', dateOfBirth: '', nationality: COUNTRY[params.get('from')?.toUpperCase()] ? params.get('from').toUpperCase() : 'LK', password: '', confirm: '', partnerRole: ROLES.some((r) => r.id && r.id === params.get('role')) ? params.get('role') : null, accept: false, face: false })
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v }))
  // Partners work in Sri Lanka only; the server asks for the same
  const local = /^(0|\+?94)\d{9}$/.test(f.phone.replace(/[\s-]/g, ''))
  const a = useAction()
  // A friend's link: kept while the person looks around before signing up
  const [invite] = useState(() => {
    try {
      const code = params.get('invite') ?? sessionStorage.getItem('yaluwo.invite')
      if (code) sessionStorage.setItem('yaluwo.invite', code)
      return code && code.length <= 16 ? code : null
    } catch {
      return params.get('invite')
    }
  })
  const [friend, setFriend] = useState('')
  useEffect(() => { if (!local && f.partnerRole && step === 2) setF((x) => ({ ...x, partnerRole: null })) }, [local, f.partnerRole, step])
  useEffect(() => { if (invite) get(`/invites/${invite}`).then((r) => setFriend(r.name)).catch(() => null) }, [invite])
  const min = config?.settings?.['accounts.password_min'] ?? 10
  const minAge = config?.settings?.['accounts.min_age'] ?? 18
  const legal = Object.fromEntries((config?.legal ?? []).map((p) => [p.slug, p.version]))
  const phoneOk = f.phone.replace(/\D/g, '').length >= 9

  const canNext = [
    f.emailProof && (phoneCode ? f.phoneProof : phoneOk),
    f.fullName.trim().length >= 3 && f.gender && f.dateOfBirth && f.password.length >= min && f.password === f.confirm,
    local || !f.partnerRole,
    f.accept,
  ][step]

  const submit = () =>
    a.run(async () => {
      const session = await post('/auth/register', {
        fullName: f.fullName, email: f.email, phone: f.phone, password: f.password, emailProof: f.emailProof, phoneProof: f.phoneProof,
        gender: f.gender, dateOfBirth: f.dateOfBirth, nationality: f.nationality, partnerRole: f.partnerRole, invite,
        accept: { terms: legal.terms ?? 1, privacy: legal.privacy ?? 1, community: legal.community ?? 1 },
      })
      login(session)
      if (f.partnerRole) setMode('partner')
      // Straight into the camera: the ID check is the last step of signing up
      navigate(`/verify?welcome=1${f.face ? '&face=1' : ''}`)
    })
  // A field the server rejected: go back to the step that holds it
  useEffect(() => {
    if (a.fields.email || a.fields.phone) setStep(0)
    else if (a.fields.fullName || a.fields.dateOfBirth || a.fields.password) setStep(1)
  }, [a.fields])

  const s = strength(f.password, min)
  return (
    <AuthShell title="Create your account" text="Anyone can browse. Joining or hosting a trip needs a verified account.">
      {friend && <p className="mb-6 rounded-2xl bg-brand-soft px-4 py-3 font-semibold">{friend} invited you to Yaluwo</p>}
      <ol className="mb-8 flex gap-1.5" aria-label="Steps">
        {STEPS.map((label, i) => (
          <li key={label} className="flex-1" aria-current={i === step ? 'step' : undefined}>
            <span className={`block h-1.5 rounded-full ${i < step ? 'bg-brand' : i === step ? 'bg-brand' : 'bg-line'}`} />
            <span className={`mt-2 hidden text-xs font-semibold sm:block ${i === step ? 'text-ink' : 'text-muted'}`}>{label}</span>
          </li>
        ))}
      </ol>
      <AnimatePresence mode="wait">
        <motion.div key={step} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.2 }} className="space-y-5">
          {step === 0 && (
            <>
              <CodeField channel="EMAIL" label="Email" type="email" placeholder="you@example.com" value={f.email} onChange={set('email')} proof={f.emailProof} onProof={set('emailProof')} />
              {phoneCode ? (
                <CodeField channel="SMS" label="Mobile number" type="tel" placeholder="077 123 4567" value={f.phone} onChange={set('phone')} proof={f.phoneProof} onProof={set('phoneProof')} />
              ) : (
                <Field label="Mobile number" hint="for trip-day contact" error={a.fields.phone}>
                  <input type="tel" value={f.phone} onChange={set('phone')} placeholder="077 123 4567" className={input} autoComplete="tel" />
                </Field>
              )}
            </>
          )}
          {step === 0 && <p className="text-sm text-muted">From another country? Use your own mobile number and start with + and your country code, like +49 or +91.</p>}
          {step === 1 && (
            <>
              <Field label="Full name" hint="as on your NIC or passport" error={a.fields.fullName}>
                <input value={f.fullName} onChange={set('fullName')} className={input} autoComplete="name" />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Gender" hint="checked with your ID">
                  <select value={f.gender} onChange={set('gender')} className={input}>
                    <option value="">Choose</option>
                    <option value="FEMALE">Woman</option>
                    <option value="MALE">Man</option>
                  </select>
                </Field>
                <Field label="Date of birth" hint={`${minAge}+`} error={a.fields.dateOfBirth}>
                  <input type="date" value={f.dateOfBirth} onChange={set('dateOfBirth')} className={input} max={new Date().toISOString().slice(0, 10)} />
                </Field>
              </div>
              <Field label="Nationality" hint={f.nationality === 'LK' ? undefined : 'checked with your passport'}>
                <select value={f.nationality} onChange={set('nationality')} className={input}>
                  <option value="LK">Sri Lankan (NIC)</option>
                  {[...COUNTRIES].sort((x, y) => nameOf(x).localeCompare(nameOf(y))).map((c) => <option key={c.cc} value={c.cc} translate="no">{nameOf(c)}</option>)}
                  <option value="XX">Other country (passport)</option>
                </select>
              </Field>
              <Field label="Password" hint={`at least ${min} characters`} error={a.fields.password}>
                <div className="relative">
                  <input type={show ? 'text' : 'password'} value={f.password} onChange={set('password')} className={`${input} pr-12`} autoComplete="new-password" />
                  <button type="button" onClick={() => setShow(!show)} className="absolute right-1.5 top-1.5 grid h-9 w-9 place-items-center rounded-xl text-muted hover:bg-surface-2" aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                </div>
                {f.password && (
                  <div className="mt-2 flex items-center gap-2" aria-live="polite">
                    <div className="flex flex-1 gap-1">{[1, 2, 3, 4].map((n) => <span key={n} className={`h-1 flex-1 rounded-full ${n <= s ? (s <= 1 ? 'bg-danger' : s <= 2 ? 'bg-accent' : 'bg-success') : 'bg-line'}`} />)}</div>
                    <span className="text-xs font-medium text-muted">{f.password.length < min ? `${min - f.password.length} more to go` : ['', 'Okay', 'Good', 'Strong', 'Very strong'][s]}</span>
                  </div>
                )}
              </Field>
              <Field label="Type it again" error={f.confirm && f.confirm !== f.password ? 'Does not match' : ''}>
                <input type={show ? 'text' : 'password'} value={f.confirm} onChange={set('confirm')} className={input} autoComplete="new-password" />
              </Field>
            </>
          )}
          {step === 2 && (
            <div className="space-y-2">
              <p className="text-muted">Everyone is a traveller. You can also be one kind of partner, and switch between the two in the menu.</p>
              {!local && <Notice>Your mobile number is from another country, so you join as a traveller. Yaluwo drivers, guides and hosts work only in Sri Lanka and need a Sri Lankan mobile number. <Link to="/world" className="font-semibold underline">Vote for your country</Link></Notice>}
              {ROLES.filter((r) => local || !r.id).map((r) => (
                <button
                  key={r.title}
                  type="button"
                  aria-pressed={f.partnerRole === r.id}
                  onClick={() => set('partnerRole')(r.id)}
                  className={`flex w-full items-center gap-4 rounded-2xl p-4 text-left ring-1 transition ${f.partnerRole === r.id ? 'bg-brand-soft ring-2 ring-brand' : 'bg-surface ring-line hover:ring-ink/40'}`}
                >
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-surface-2"><r.Icon className="h-5 w-5 text-brand" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{r.id ? `Traveller and ${r.title.toLowerCase()}` : r.title}</span>
                    <span className="block text-sm text-muted">{r.text}</span>
                  </span>
                  {f.partnerRole === r.id && <Check className="h-5 w-5 text-brand" />}
                </button>
              ))}
            </div>
          )}
          {step === 3 && (
            <>
              <label className="flex items-start gap-3 rounded-2xl bg-surface p-4 ring-1 ring-line">
                <input type="checkbox" checked={f.accept} onChange={(e) => set('accept')(e.target.checked)} className="mt-1 h-5 w-5 accent-[var(--brand)]" />
                <span>
                  I agree to the{' '}
                  <Link to="/legal/terms" target="_blank" className="font-semibold text-brand underline">terms of use</Link>, the{' '}
                  <Link to="/legal/privacy" target="_blank" className="font-semibold text-brand underline">privacy notice</Link> and the{' '}
                  <Link to="/legal/community" target="_blank" className="font-semibold text-brand underline">community guidelines</Link>. Payments for booked services go only through Yaluwo.
                </span>
              </label>
              <label className="flex items-start gap-3 rounded-2xl bg-surface p-4 ring-1 ring-line">
                <input type="checkbox" checked={f.face} onChange={(e) => set('face')(e.target.checked)} className="mt-1 h-5 w-5 accent-[var(--brand)]" />
                <span><b>Check my ID automatically (about a minute).</b> Yaluwo may compare my face with the photo on my ID by computer. It runs on Yaluwo's own server and no face data is kept, only the result. <span className="text-muted">Leave this off and a person compares them, within {config?.settings?.['accounts.verification_hours'] ?? 24} hours.</span></span>
              </label>
              <div className="flex gap-4 rounded-2xl bg-brand-soft p-5">
                <ScanFace className="h-9 w-9 shrink-0 text-brand" strokeWidth={1.5} />
                <p><b>Next, the camera turns on.</b> It photographs your face and {f.nationality === 'LK' ? 'both sides of your NIC' : 'your passport'} by itself. Have {f.nationality === 'LK' ? 'the card' : 'it'} in your hand.</p>
              </div>
            </>
          )}
        </motion.div>
      </AnimatePresence>
      {a.error && <Notice tone="danger" className="mt-5">{a.error}</Notice>}
      <div className="mt-8 flex items-center justify-between gap-3">
        {step > 0 ? (
          <button type="button" onClick={() => setStep(step - 1)} className={btn.ghost}>
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
        ) : (
          <Link to="/login" className="font-semibold text-brand hover:underline">I already have an account</Link>
        )}
        {step < 3 ? (
          <button type="button" disabled={!canNext} onClick={() => setStep(step + 1)} className={btn.primary}>Continue</button>
        ) : (
          <button type="button" disabled={!canNext || a.busy} onClick={submit} className={btn.accent}>
            {a.busy && <Loader2 className="h-4 w-4 animate-spin" />} Create account
          </button>
        )}
      </div>
    </AuthShell>
  )
}
