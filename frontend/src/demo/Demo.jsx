import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Check, ChevronDown, ChevronUp, FlaskConical, LogOut } from 'lucide-react'
import { btn } from '../components/ui'
import { LIVE_TRIP, OPEN_TRIP, demoOn, startDemo, stopDemo } from './flag'

// /demo: the address for a slide or a QR code. It opens the demo at once.
export function DemoStart() {
  const [failed, setFailed] = useState(false)
  useEffect(() => { setFailed(!startDemo()) }, [])
  return (
    <div className="mx-auto max-w-xl px-5 pb-20 pt-36">
      <h1 className="text-3xl">{failed ? 'The demo cannot open here' : 'Opening the demo'}</h1>
      {failed && <p className="mt-3 text-lg text-muted">This browser blocks storage for websites. Try a normal window, not a private one.</p>}
    </div>
  )
}

const THINGS = [
  ['live', 'See your friends on the live map', `/trips/${LIVE_TRIP}`, 'live'],
  ['checkin', 'Check people in at the meeting point', `/trips/${LIVE_TRIP}`, 'checkin'],
  ['safe', 'Set a safety check for your family', `/trips/${LIVE_TRIP}`, 'safe'],
  ['polls', 'Vote on the plan for tomorrow', `/trips/${LIVE_TRIP}`, 'polls'],
  ['expenses', 'Split the cost of a lunch', `/trips/${LIVE_TRIP}`, 'expenses'],
  ['join', 'Accept a new person, book a driver and pay', `/trips/${OPEN_TRIP}`, 'requests'],
  ['talk', 'Plan a trip by talking', '/trips/new', 'talk'],
  ['colour', 'Look around: places, trains, phrases', '/places', null],
]

// Goes with the visitor through the demo: what to try, and the way out
export default function DemoBar() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(() => window.innerWidth >= 768)
  const [done, setDone] = useState([])
  if (!demoOn()) return null
  const go = ([id, , to, part]) => {
    setDone((d) => [...new Set([...d, id])])
    setOpen(false) // out of the way of the page
    if (pathname !== to) navigate(to)
    if (!part) return
    // The part of the page is there once the trip has loaded
    let tries = 0
    const look = setInterval(() => {
      const el = document.getElementById(part)
      if (el) {
        clearInterval(look)
        setTimeout(() => window.scrollTo({ top: document.getElementById(part).getBoundingClientRect().top + window.scrollY - 100, behavior: 'auto' }), 350)
      } else if (++tries > 30) clearInterval(look)
    }, 150)
  }
  return (
    <aside aria-label="Demo" className={`fixed bottom-[5.25rem] left-4 z-[55] rounded-3xl bg-ink text-bg shadow-[0_16px_48px_-12px_rgba(11,43,54,0.5)] md:bottom-6 md:left-6 print:hidden ${open ? 'w-[min(20rem,calc(100vw-2rem))]' : ''}`}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-3 rounded-3xl px-4 py-3 text-left">
        <FlaskConical className="h-5 w-5 shrink-0" />
        <span className="min-w-0 flex-1"><b className="block">Demo</b>{open && <span className="block text-sm">Sample people, no real money. Nothing is saved.</span>}</span>
        {open ? <ChevronDown className="h-5 w-5" /> : <ChevronUp className="h-5 w-5" />}
      </button>
      {open && (
        <div className="px-2 pb-3">
          <ul>{THINGS.map((t) => (
            <li key={t[0]}><button onClick={() => go(t)} className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-[0.94rem] font-medium hover:bg-bg/15"><span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ring-1 ring-bg/60 ${done.includes(t[0]) ? 'bg-bg text-ink' : ''}`}>{done.includes(t[0]) && <Check className="h-3.5 w-3.5" />}</span><span>{t[1]}</span></button></li>
          ))}</ul>
          <div className="mt-2 flex flex-wrap items-center gap-2 px-2">
            <button onClick={() => stopDemo('/signup')} className="rounded-2xl bg-bg px-4 py-2 text-sm font-semibold text-ink">Create my account</button>
            <button onClick={() => stopDemo('/')} className="inline-flex items-center gap-1.5 rounded-2xl px-3 py-2 text-sm font-semibold hover:bg-bg/15"><LogOut className="h-4 w-4" /> <span>Leave</span></button>
          </div>
        </div>
      )}
    </aside>
  )
}

export function TryDemo({ className = '' }) {
  if (demoOn()) return null
  return <Link to="/demo" className={`${btn.ghost} ${className}`}><FlaskConical className="h-4 w-4" /> <span>Try the demo</span></Link>
}
