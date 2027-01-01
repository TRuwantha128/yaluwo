import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { GraduationCap } from 'lucide-react'
import { del, get, post } from '../api/client'
import { useAuth } from '../auth/AuthProvider'
import { formatDate } from '../i18n/dates.js'
import CodeBoxes from './CodeBoxes'
import { Field, Notice, input, useAction } from './form'
import { btn } from './ui'

export function useCampus() {
  const { user } = useAuth()
  const [c, setC] = useState(null)
  useEffect(() => { if (user && !user.isAdmin) get('/me/campus').then(setC).catch(() => null) }, [user])
  return [c, setC]
}

// A student confirms the university's own email address with a code
export default function CampusCard() {
  const [c, setC] = useCampus()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(null)
  const [code, setCode] = useState('')
  const a = useAction()
  if (!c) return null
  const on = c.mine && !c.mine.expired
  const check = (v) => a.run(async () => {
    try { setC(await post('/me/campus/verify', { email, code: v })); setSent(null); setEmail('') } finally { setCode('') }
  })
  return (
    <section id="campus" className="scroll-mt-24 rounded-3xl bg-surface p-6 ring-1 ring-line">
      <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight"><GraduationCap className="h-6 w-6 text-brand" /> <span>Student group</span></h2>
      {on ? (
        <>
          <p className="mt-3 text-lg font-bold">{c.mine.name}</p>
          <p className="mt-1 text-muted">{`Confirmed until ${formatDate(new Date(c.mine.until), { day: 'numeric', month: 'long', year: 'numeric' })}. You see the trips of your university, and you can make a trip only for it.`}</p>
          <div className="mt-4 flex flex-wrap gap-2"><Link to="/trips/new" className={btn.primary}>Create a trip</Link><button disabled={a.busy} onClick={() => a.run(async () => setC(await del('/me/campus')))} className={btn.ghost}>Leave this group</button></div>
        </>
      ) : sent ? (
        <div className="mt-4">
          <p>{`We sent a code to ${email}. Write it here.`}</p>
          <div className="mt-4"><CodeBoxes value={code} onChange={setCode} onComplete={check} label="6-digit code" autoFocus /></div>
          {sent.demoCode && <p className="mt-3 text-sm">{`Test code: ${sent.demoCode}`}</p>}
          <p className="mt-3 text-sm text-muted">No email after two minutes? Look in the spam folder.</p>
          <button onClick={() => { setSent(null); setCode(''); a.setError('') }} className={`${btn.ghost} mt-4`}>Use another address</button>
        </div>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); a.run(async () => setSent(await post('/me/campus/send', { email }))) }}>
          <p className="mt-1 text-muted">{c.mine?.expired ? 'A year is over. Confirm your university email again to stay in the group.' : 'Confirm the email address that your university gave you. Then you can join and make trips only for your university.'}</p>
          <Field label="University email" error={a.fields.email} className="mt-4 max-w-md"><input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@stu.cmb.ac.lk" className={input} /></Field>
          <button disabled={a.busy || !email.includes('@')} className={`${btn.primary} mt-4`}>Send me a code</button>
          <details className="mt-4 text-sm"><summary className="cursor-pointer font-semibold">{`${c.campuses.length} universities are on the list`}</summary><ul className="mt-2 columns-1 gap-6 text-muted sm:columns-2">{c.campuses.map((x) => <li key={x.id}>{x.name}</li>)}</ul></details>
          <p className="mt-3 text-sm text-muted">We do not keep the address, only the name of the university. It does not replace the ID check.</p>
        </form>
      )}
      {a.error && <Notice tone="danger" className="mt-4">{a.error}</Notice>}
    </section>
  )
}

// Someone with the link, but from another place
export function CampusGate({ campus, code }) {
  const { user } = useAuth()
  return (
    <div className="wrap max-w-2xl pb-24 pt-32">
      <GraduationCap className="h-10 w-10 text-brand" />
      <h1 className="mt-4 text-[clamp(2rem,5vw,3.2rem)]">This trip is for one university</h1>
      <p className="mt-4 text-lg"><b>{campus.name}</b></p>
      <p className="mt-2 text-lg text-muted">Are you a student there? Confirm your university email, then open this link again.</p>
      <div className="mt-6 flex flex-wrap gap-2">
        {user ? <Link to="/me/profile#campus" className={btn.primary}>Confirm my university email</Link> : <Link to={`/login?next=/trips/${code}`} className={btn.primary}>Log in</Link>}
        <Link to="/trips" className={btn.ghost}>See other trips</Link>
      </div>
    </div>
  )
}
