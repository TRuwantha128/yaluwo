import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Clock, X } from 'lucide-react'
import { get } from '../api/client'
import { useAuth } from '../auth/AuthProvider'
import { btn } from './ui'

const KEY = 'yaluwo.firststeps'
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {} } catch { return {} } }
const write = (x) => { try { localStorage.setItem(KEY, JSON.stringify({ ...read(), ...x })) } catch { /* it comes back next time */ } }

// What a new traveller does first. It goes away when everything is done.
export default function FirstSteps({ className = '' }) {
  const { user, mode } = useAuth()
  const [s, setS] = useState(null)
  const [gone, setGone] = useState(() => read().gone === true)
  const show = user && !user.isAdmin && mode !== 'partner' && !gone
  useEffect(() => { if (show) get('/me/first-steps').then(setS).catch(() => null) }, [show])
  if (!show || !s) return null
  const steps = [
    { title: 'Confirm your email', done: s.email },
    { title: 'Show your ID', text: 'A photo of your ID and a short selfie. Then others know you are real.', done: s.id === 'DONE', wait: s.id === 'WAITING', to: '/verify', button: 'Start the ID check' },
    { title: 'Find a trip or make your own', text: 'Ask to join a group, or plan a route and let others join you.', done: s.trip, to: '/trips', button: 'Find a trip', also: ['/trips/new', 'Create a trip'] },
    { title: 'Invite a friend', text: 'The organiser sees that you know each other.', done: s.friend || read().invited === true, to: '/me/profile#invite', button: 'Get my invite link', mark: true },
  ]
  const n = steps.filter((x) => x.done).length
  if (n === steps.length) return null
  const next = steps.findIndex((x) => !x.done && !x.wait)
  return (
    <section aria-labelledby="first-steps" className={`rounded-3xl bg-brand-soft p-5 sm:p-7 ${className}`}>
      <div className="flex items-start justify-between gap-4">
        <div><h2 id="first-steps" className="text-2xl font-bold tracking-tight">{`Welcome, ${user.firstName}`}</h2><p className="mt-1">{`${n} of ${steps.length} steps done`}</p></div>
        <button onClick={() => { write({ gone: true }); setGone(true) }} aria-label="Hide these steps" title="Hide these steps" className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-surface"><X className="h-5 w-5" /></button>
      </div>
      <ol className="mt-5 grid gap-2">
        {steps.map((x, i) => (
          <li key={x.title} className={`flex gap-4 rounded-2xl p-4 ${i === next ? 'bg-surface ring-1 ring-line' : ''}`}>
            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold ${x.done ? 'bg-success text-white dark:text-black' : i === next ? 'bg-brand text-on-brand' : 'bg-surface ring-1 ring-inset ring-line'}`}>{x.done ? <Check className="h-4 w-4" /> : x.wait ? <Clock className="h-4 w-4" /> : i + 1}</span>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="font-bold">{x.title}{x.done && <span className="sr-only"> (done)</span>}</p>
              {x.wait && <p className="mt-0.5 text-sm">The Yaluwo team is checking it. You get an email.</p>}
              {!x.done && !x.wait && x.text && <p className="mt-0.5 text-sm">{x.text}</p>}
              {!x.done && !x.wait && x.to && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link to={x.to} onClick={() => x.mark && write({ invited: true })} className={i === next ? btn.primary : btn.ghost}>{x.button}</Link>
                  {x.also && <Link to={x.also[0]} className={btn.ghost}>{x.also[1]}</Link>}
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
