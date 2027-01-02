import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Check, ChevronDown, ChevronUp, FlaskConical, LogOut, Repeat } from 'lucide-react'
import { btn } from '../components/ui'
import { JAPAN_TRIP, LIVE_TRIP, OPEN_TRIP, demoDriver, demoOn, demoTeam, startDemo, stopDemo } from './flag'

// /demo: the address for a slide or a QR code. It opens the demo at once.
export function DemoStart({ side = null }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => { setFailed(!startDemo(side)) }, [side])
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
  ['japan', 'Fly to Japan with the group', `/trips/${JAPAN_TRIP}`, 'flights'],
  ['yen', 'Split a dinner that was paid in yen', `/trips/${JAPAN_TRIP}`, 'expenses'],
  ['card', 'Make a postcard', `/trips/${LIVE_TRIP}`, 'story'],
  ['talk', 'Plan a trip by talking', '/trips/new', 'talk'],
  ['seats', 'Give the front seat to Kavya', `/trips/${LIVE_TRIP}`, 'seats'],
  ['replay', 'Watch the trip again', `/trips/${LIVE_TRIP}/summary`, 'replay'],
  ['roads', 'See a warning on your road', `/trips/${LIVE_TRIP}`, 'roads'],
  ['whatsapp', 'Send the meeting point by WhatsApp', `/trips/${OPEN_TRIP}`, 'meeting'],
  ['regular', 'Trips that go every week', '/regular', null],
  ['group', 'A closed group for an office', '/groups/DEMO-OFFICE', null],
  ['year', 'Poya days and festivals', '/calendar', null],
  ['impact', 'What sharing saves', '/impact', null],
]
const TEAM_THINGS = [
  ['today', 'What has to be done today', '/admin', null],
  ['id', 'Check an ID against a live photo', '/admin/verifications/2', null],
  ['slip', 'Match a bank slip', '/admin/payments?tab=slips', null],
  ['payout', 'Pay the drivers', '/admin/payments?tab=ready', null],
  ['dispute', 'Decide a dispute', '/admin/disputes', null],
  ['numbers', 'Growth and money', '/admin/numbers', null],
  ['launch', 'What is missing before real money', '/admin/launch', null],
  ['staff', 'Staff and what they may see', '/admin/staff', null],
  ['audit', 'The log that nobody can edit', '/admin/audit', null],
]

const DRIVER_THINGS = [
  ['day', 'Tick the people who got in', '/partner/today', null],
  ['money', 'What you keep this month', '/partner', null],
  ['week', 'Sell the same road every week', '/partner/empty', null],
  ['regular', 'What travellers see', '/regular', null],
]
// Goes with the visitor through the demo: what to try, and the way out
export default function DemoBar() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(() => window.innerWidth >= 768)
  const [done, setDone] = useState([])
  // Somebody who works on the page does not need the list: it folds up
  useEffect(() => {
    if (!demoOn() || !open) return
    const fold = (e) => { if (e.target.closest?.('main, header') && !e.target.closest('aside[aria-label=Demo]')) setOpen(false) }
    document.addEventListener('click', fold)
    document.addEventListener('focusin', fold)
    return () => { document.removeEventListener('click', fold); document.removeEventListener('focusin', fold) }
  }, [open])
  if (!demoOn()) return null
  const team = demoTeam()
  const driver = demoDriver()
  const go = ([id, , to, part]) => {
    setDone((d) => [...new Set([...d, id])])
    setOpen(false) // out of the way of the page
    if (pathname !== to) navigate(to)
    if (!part) return
    // The part of the page is there once the trip has loaded
    let tries = 0
    const look = setInterval(() => {
      window.dispatchEvent(new CustomEvent('yaluwo:part', { detail: part })) // the trip page opens the right tab
      const el = document.getElementById(part)
      if (el?.getClientRects().length) {
        clearInterval(look)
        setTimeout(() => window.scrollTo({ top: document.getElementById(part).getBoundingClientRect().top + window.scrollY - 160, behavior: 'auto' }), 350)
      } else if (++tries > 30) clearInterval(look)
    }, 150)
  }
  return (
    <aside aria-label="Demo" className={`fixed bottom-[5.25rem] start-4 z-[55] rounded-3xl bg-ink text-bg shadow-[0_16px_48px_-12px_rgba(11,43,54,0.5)] md:bottom-6 md:start-6 print:hidden ${open ? 'w-[min(20rem,calc(100vw-2rem))]' : ''} ${team && pathname.startsWith('/admin') ? '!bottom-4 lg:!bottom-6 lg:!start-auto lg:!end-6' : ''}`}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-3 rounded-3xl px-4 py-3 text-start">
        <FlaskConical className="h-5 w-5 shrink-0" />
        <span className="min-w-0 flex-1"><b className="block">{team && open ? 'Demo: the Yaluwo team' : driver && open ? 'Demo: the driver' : 'Demo'}</b>{open && <span className="block text-sm">Sample people, no real money. Nothing is saved.</span>}</span>
        {open ? <ChevronDown className="h-5 w-5" /> : <ChevronUp className="h-5 w-5" />}
      </button>
      {open && (
        <div data-lenis-prevent className="max-h-[min(34rem,calc(100vh-13rem))] overflow-y-auto px-2 pb-3">
          <ul>{(team ? TEAM_THINGS : driver ? DRIVER_THINGS : THINGS).map((t) => (
            <li key={t[0]}><button onClick={() => go(t)} className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-start text-[0.94rem] font-medium hover:bg-bg/15"><span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ring-1 ring-bg/60 ${done.includes(t[0]) ? 'bg-bg text-ink' : ''}`}>{done.includes(t[0]) && <Check className="h-3.5 w-3.5" />}</span><span>{t[1]}</span></button></li>
          ))}</ul>
          <div className="mt-2 flex flex-wrap items-center gap-2 px-2">
            <button onClick={() => startDemo(team || driver ? null : 'team')} className="inline-flex items-center gap-1.5 rounded-2xl px-3 py-2 text-sm font-semibold ring-1 ring-bg/60 hover:bg-bg/15"><Repeat className="h-4 w-4" /> <span>{team || driver ? 'See the traveller side' : 'See the team side'}</span></button>
            {!team && !driver && <button onClick={() => startDemo('driver')} className="inline-flex items-center gap-1.5 rounded-2xl px-3 py-2 text-sm font-semibold ring-1 ring-bg/60 hover:bg-bg/15"><Repeat className="h-4 w-4" /> <span>See the driver side</span></button>}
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
