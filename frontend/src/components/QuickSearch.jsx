import { tr } from '../i18n/runtime.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, MapPin, MessageCircleQuestion, Search } from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import { helper } from '../helper/store'
import { DISTRICTS, DISTRICT_BY_ID, coverOf, districtUrl, placeUrl, searchPlaces } from '../lib/places'

export const openSearch = () => window.dispatchEvent(new Event('yaluwo:search'))

const PAGES = [
  ['Find trips', '/trips', 'join group open'], ['Create a trip', '/trips/new', 'plan new start organise'], ['Plan a route on the map', '/places#plan', 'draw road'], ['All destinations', '/places', 'places map districts'], ['Look around the world', '/world', 'world country countries abroad foreign flag map photos'], ['Guess the country', '/world/guess', 'game quiz play photos'], ['Book a flight (test)', '/flights', 'plane ticket buy airline fly test demo'], ['Share a van from the airport', '/airport-van', 'airport flight land arrival taxi transfer katunayake cmb'], ['My first day in Sri Lanka', '/first-day', 'visa eta sim card money plug scam arrive airport bus first'], ['Trips to other countries', '/trips?country=AWAY', 'abroad flight foreign country'], ['My world list', '/world/list', 'dream list heart saved countries'],
  ['Translate Yaluwo', '/translate', 'language translate languages add german french sprache langue'], ['Regular trips', '/regular', 'regular every week weekly friday repeat again'], ['Groups for offices and clubs', '/groups', 'group company office school class club family private closed batch'],
  ['Empty vans going home', '/vans', 'empty van deal cheap return driver discount'], ['My trip alerts', '/trips#alerts', 'alert notify new trips message'],
  ['Poya days and festivals', '/calendar', 'poya holiday calendar festival perahera vesak long weekend'], ['Roads today', '/roads', 'road flood landslide closed traffic rain'], ['Get the app', '/app', 'install phone android iphone home screen download'], ['My travel stamps', '/me/stamps', 'districts visited badges collect passport'], ['Help near me', '/help-near', 'hospital police pharmacy doctor emergency sick accident ambulance medicine'], ['Ready-made trips', '/ready', 'route idea plan itinerary start days weekend template'], ['Village and craft visits', '/makers', 'craft shop souvenir mask pottery batik cooking village family local'], ['Emergency card', '/card', 'blood group allergy allergies medicine doctor illness medical diabetes'], ['What sharing saves', '/impact', 'impact co2 green environment'],
  ['Stays and food', '/stays', 'hotel room restaurant eat'], ['Find a guide', '/guides', 'guide licensed sltda tour'], ['Plan for a budget', '/budget', 'budget money cheap price'], ['The hill train', '/train', 'train railway ella kandy nanu oya timetable nine arch'], ['Food and temples', '/taste', 'food eat dish spicy temple dress clothes manners'], ['Phrases with sound', '/phrases', 'sinhala tamil language speak words translate'], ['Activities', '/experiences', 'tour safari surf'], ['Help', '/help', 'support refund problem contact'],
]
const MINE = [['My trips', '/me', 'bookings'], ['Messages', '/messages', 'chat'], ['Payments and refunds', '/me/payments', 'money receipt slip'], ['My ID check', '/verify', 'nic verify passport licence'], ['Student group', '/me/profile#campus', 'university campus student batch email'], ['Profile and travel quiz', '/me/profile', 'photo bio emergency'], ['Login, security and data', '/settings/security', 'password two-step delete']]

// Ctrl K (or Cmd K): one box for every page, place and question
export default function QuickSearch() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const box = useRef(null)
  const [q, setQ] = useState('')
  const [at, setAt] = useState(0)
  useEffect(() => {
    const open = () => { setQ(''); setAt(0); if (!box.current.open) box.current.showModal() }
    const key = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); open() }
    }
    window.addEventListener('yaluwo:search', open)
    window.addEventListener('keydown', key)
    return () => { window.removeEventListener('yaluwo:search', open); window.removeEventListener('keydown', key) }
  }, [])
  const rows = useMemo(() => {
    const w = q.trim().toLowerCase()
    const pages = [...PAGES, ...(user ? MINE : [['Log in', '/login', 'account'], ['Sign up', '/signup', 'register account']])].filter(([t, , k]) => !w || `${t} ${k}`.toLowerCase().includes(w))
    if (!w) return pages.map(([title, to]) => ({ title, to, Icon: ArrowRight }))
    const places = searchPlaces(w, 6).map((p) => ({ title: p.name, sub: DISTRICT_BY_ID[p.district].name, to: placeUrl(p), photo: coverOf(p)?.sm, Icon: MapPin }))
    const districts = DISTRICTS.filter((d) => d.name.toLowerCase().startsWith(w) || tr(d.name).startsWith(w)).map((d) => ({ title: `${d.name} District`, to: districtUrl(d.id), Icon: MapPin }))
    return [...places, ...districts, ...pages.map(([title, to]) => ({ title, to, Icon: ArrowRight })), { title: `Ask: ${q.trim()}`, ask: q.trim(), Icon: MessageCircleQuestion }]
  }, [q, user])
  const go = (r) => {
    if (!r) return
    box.current.close()
    r.ask ? helper.open(r.ask) : navigate(r.to)
  }
  const key = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const next = (at + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length
      setAt(next)
      document.getElementById(`qs-${next}`)?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'Enter') {
      e.preventDefault()
      go(rows[at])
    }
  }
  return (
    <dialog ref={box} aria-label="Search everything" onClick={(e) => e.target === box.current && box.current.close()} className="mx-auto mt-[12vh] w-[min(38rem,calc(100vw-1.5rem))] rounded-3xl bg-surface p-0 text-ink shadow-[0_30px_90px_-20px_rgba(0,0,0,0.5)] ring-1 ring-line backdrop:bg-black/45" data-lenis-prevent>
      <div className="flex items-center gap-3 border-b border-line px-5">
        <Search className="h-5 w-5 shrink-0" />
        <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setAt(0) }} onKeyDown={key} role="combobox" aria-expanded="true" aria-controls="qs-list" aria-activedescendant={`qs-${at}`} aria-label="Search pages and places" placeholder="A place, a page or a question" className="h-16 w-full bg-transparent text-lg outline-none placeholder:text-muted" />
      </div>
      <ul id="qs-list" role="listbox" aria-label="Results" className="max-h-[52vh] overflow-y-auto p-2">
        {rows.map((r, i) => (
          <li key={r.title + i} id={`qs-${i}`} role="option" aria-selected={i === at} onMouseMove={() => setAt(i)} onClick={() => go(r)} className={`flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 ${i === at ? 'bg-brand-soft' : ''}`}>
            {r.photo ? <img src={r.photo} alt="" className="h-9 w-9 rounded-lg object-cover" /> : <span className="grid h-9 w-9 place-items-center rounded-lg bg-surface-2"><r.Icon className="h-4 w-4" /></span>}
            <span className="min-w-0 flex-1 truncate font-semibold">{r.title}</span>{r.sub && <span className="text-sm text-muted">{r.sub}</span>}
          </li>
        ))}
      </ul>
    </dialog>
  )
}
