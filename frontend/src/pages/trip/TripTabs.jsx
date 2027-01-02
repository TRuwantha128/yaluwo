import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { ArrowRight, Camera, Map, Sun, Users, Wallet } from 'lucide-react'
import { abroadTrip } from '../../lib/abroad'
import { rs } from '../../lib/format'

const TABS = [['today', 'Today', Sun], ['plan', 'Plan', Map], ['group', 'Group', Users], ['money', 'Money', Wallet], ['photos', 'Photos', Camera]]
const EMPTY = { today: 'Nothing to do right now.', group: 'Nothing to decide right now. The people and the chat are here too.', money: 'No money to talk about yet.', photos: 'Photos and the trip story start when the trip starts.' }
// Links in messages point at a part of the page, like #pay. This says which tab holds it.
const PARTS = {
  today: ['ready', 'requests', 'private', 'meeting', 'gather', 'checkin', 'safe', 'live', 'roads', 'lost', 'review', 'again', 'repeat'],
  plan: ['flights', 'hotels', 'before', 'booking', 'services', 'guide', 'rain', 'way'],
  group: ['dates', 'polls', 'seats', 'rooms', 'meals', 'packing'],
  money: ['costs', 'goal', 'pay', 'banks', 'expenses', 'tickets'],
  photos: ['story'],
}
export const tabOf = (part) => Object.keys(PARTS).find((t) => PARTS[t].includes(part)) ?? null

// The open tab. Panels stay alive after the first visit, so a half-written answer is not lost.
export function useTripTab(id, ready) {
  const { hash, key } = useLocation()
  const [tab, set] = useState(() => tabOf(hash.slice(1)) ?? 'today')
  const [opened, setOpened] = useState(() => new Set(['today', tab]))
  const setTab = (t) => { set(t); setOpened((o) => (o.has(t) ? o : new Set([...o, t]))) }
  useEffect(() => {
    const open = (e) => { const t = tabOf(e.detail); if (t) setTab(t) }
    window.addEventListener('yaluwo:part', open)
    return () => window.removeEventListener('yaluwo:part', open)
  }, [])
  const last = useRef(id)
  useEffect(() => {
    const part = hash.slice(1)
    if (!tabOf(part) && last.current !== id) setTab('today')
    last.current = id
    if (!ready || !tabOf(part)) return
    setTab(tabOf(part))
    // Panels load their own data, so the part may come a moment later
    let tries = 0
    const look = setInterval(() => {
      const el = document.getElementById(part)
      if (el?.getClientRects().length) { clearInterval(look); setTimeout(() => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 150 }), 300) } else if (++tries > 30) clearInterval(look)
    }, 120)
    return () => clearInterval(look)
  }, [id, hash, key, ready])
  return [tab, setTab, opened]
}

// What this person has to do now, when it is in another tab
export function NextStep({ trip, mine }) {
  const owes = trip.status === 'PAYMENT_DUE' && Number(trip.myMoney?.balance) > 0
  const [to, title, text] = abroadTrip(trip) ? (trip.status === 'BOOKING' ? ['flights', 'Get your flight', 'Take the same flight as the others, then mark that you have the ticket.'] : ['OPEN', 'FULL'].includes(trip.status) ? ['flights', 'Look for a flight together', 'Compare first. Buy only after the group is locked.'] : []) : owes ? ['pay', `Pay your share: ${rs(trip.myMoney.balance)}`, 'The trip is confirmed when everyone has paid.'] : mine && trip.status === 'BOOKING' ? ['booking', 'Book a driver', 'Choose an offer, then ask everyone to pay.'] : []
  if (!to) return null
  return <a href={`#${to}`} onClick={() => window.dispatchEvent(new CustomEvent('yaluwo:part', { detail: to }))} className="flex items-center justify-between gap-4 rounded-3xl bg-brand p-6 text-on-brand hover:bg-brand-strong"><span><b className="block text-xl">{title}</b><span>{text}</span></span><ArrowRight className="h-6 w-6 shrink-0" /></a>
}

export default function TripTabs({ parts, tab, setTab, opened }) {
  const bar = useRef(null)
  const choose = (t) => {
    setTab(t)
    // Far down the page: start the new tab at its top
    const top = bar.current.parentElement.getBoundingClientRect().top + window.scrollY - 80
    if (window.scrollY > top) window.scrollTo({ top })
  }
  const key = (e) => {
    const i = TABS.findIndex(([t]) => t === tab)
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: TABS.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    const next = TABS[(to + TABS.length) % TABS.length][0]
    choose(next)
    document.getElementById(`tab-${next}`).focus()
  }
  return (
    <div className="min-w-0">
      <div ref={bar} role="tablist" aria-label="Parts of the trip" onKeyDown={key} className="sticky top-[calc(var(--nav)+0.25rem)] z-30 mb-6 grid grid-cols-5 gap-1 rounded-2xl bg-surface p-1 shadow-[0_8px_24px_-14px_rgba(11,43,54,0.35)] ring-1 ring-line">
        {TABS.map(([t, label, Icon]) => (
          <button key={t} id={`tab-${t}`} type="button" role="tab" aria-selected={t === tab} aria-controls={`part-${t}`} tabIndex={t === tab ? 0 : -1} onClick={() => choose(t)} className={`flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-xs font-semibold transition sm:flex-row sm:gap-2 sm:text-base ${t === tab ? 'bg-brand text-on-brand' : 'hover:bg-surface-2'}`}><Icon className="h-[1.1rem] w-[1.1rem] shrink-0" /><span className="max-w-full truncate">{label}</span></button>
        ))}
      </div>
      {TABS.map(([t]) => (
        <div key={t} id={`part-${t}`} role="tabpanel" aria-labelledby={`tab-${t}`} tabIndex={-1} hidden={t !== tab} className="outline-none">
          {opened.has(t) && <><div className="peer space-y-6">{parts[t]}</div>{EMPTY[t] && <p className="hidden rounded-3xl bg-surface-2 p-6 text-muted peer-empty:block">{EMPTY[t]}</p>}</>}
        </div>
      ))}
    </div>
  )
}
