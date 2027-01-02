import { formatDate } from '../i18n/dates.js'
import { VOICE, tr } from '../i18n/runtime.js'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowUp, Check, MessageCircleQuestion, Mic, Phone, Plus, RotateCcw, Volume2, X } from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import { useConfig } from '../config/useConfig'
import { tripPicks, usePickedKeys } from '../hooks/useTripPicks'
import { DISTRICT_BY_ID, coverOf, placeUrl } from '../lib/places'
import { rs, dateRange } from '../lib/format'
import SeasonBar from '../components/SeasonBar'
import { btn } from '../components/ui'
import { STARTERS, answer } from './answer'
import { helper, useHelper } from './store'
import { useVoice } from './useVoice'

const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window
// Reads an answer aloud; pressing again stops it
function speak(text) {
  const s = window.speechSynthesis
  if (s.speaking) return s.cancel()
  s.speak(Object.assign(new SpeechSynthesisUtterance(tr(text)), { lang: VOICE }))
}
const dayName = (d, i) => (i === 0 ? 'Today' : formatDate(new Date(d), { weekday: 'short' }))

function PlaceRow({ place }) {
  const on = usePickedKeys().has(`yaluwo:${place.id}`)
  const photo = coverOf(place)
  return (
    <li className="flex items-center gap-3 py-2">
      <Link to={placeUrl(place)} className="group flex min-w-0 flex-1 items-center gap-3">
        <span className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl bg-surface-2">{photo && <img src={photo.sm} alt="" className="h-full w-full object-cover" />}</span>
        <span className="min-w-0"><span className="block truncate font-semibold group-hover:underline">{place.name}</span><span className="block truncate text-sm text-muted">{DISTRICT_BY_ID[place.district].name}</span></span>
      </Link>
      <button onClick={() => tripPicks.toggle(place)} aria-pressed={on} aria-label={on ? `Remove ${place.name} from your route` : `Add ${place.name} to your route`} className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${on ? 'bg-accent text-on-accent' : 'bg-surface-2 hover:bg-line'}`}>{on ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}</button>
    </li>
  )
}

function RouteBlock({ stops }) {
  const navigate = useNavigate()
  const use = (to) => {
    tripPicks.set(stops.map((s) => ({ ...s.place, nights: s.nights })))
    if (window.innerWidth < 768 || to !== '/places#plan') helper.close()
    navigate(to)
  }
  return (
    <div className="mt-3">
      <ol className="border-s-2 border-brand ps-4">
        {stops.map((s, i) => (
          <li key={s.place.id + i} className="relative pb-3 last:pb-0">
            <span className="absolute -start-[1.42rem] top-1.5 h-2.5 w-2.5 rounded-full bg-brand ring-4 ring-surface" />
            <p className="font-semibold">{s.place.name} <span className="font-normal text-muted">{i === 0 && !s.nights ? 'start' : s.nights ? s.nights === 1 ? '1 night' : `${s.nights} nights` : ''}</span></p>
            {s.see?.length > 0 && <p className="text-sm text-muted">Close by: {s.see.map((p, n) => <span key={p.id}>{n > 0 && ', '}<Link to={placeUrl(p)} className="underline underline-offset-2 hover:text-ink">{p.name}</Link></span>)}</p>}
          </li>
        ))}
      </ol>
      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={() => use('/places#plan')} className={`${btn.primary} !px-4 !py-2 text-sm`}>Show on the map</button>
        <button onClick={() => use('/trips/new?from=picks')} className={`${btn.ghost} !px-4 !py-2 text-sm`}>Create this trip</button>
      </div>
    </div>
  )
}

const HELLO = { from: 'helper', text: 'Ask about a place, a route, a price, the weather, open trips or your own trip.', chips: STARTERS }

function Answer({ m, ask, latest }) {
  return (
    <div className="max-w-full">
      {m.article && <p className="font-bold">{m.article.title}</p>}
      <p className="whitespace-pre-line leading-relaxed">{m.article ? m.article.body : m.text}</p>
      {m.tel && <div className="mt-3 grid gap-2">{m.tel.map(([label, no]) => <a key={no} href={`tel:${no}`} className="flex items-center gap-3 rounded-2xl bg-danger px-4 py-3 font-semibold text-white dark:text-night"><Phone className="h-5 w-5" /> {label}: {no}</a>)}</div>}
      {m.weather?.map((x) => (
        <div key={x.place.id} className="mt-3">
          {m.weather.length > 1 && <p className="mb-1 text-sm font-semibold">{x.place.name}</p>}
          <ul className="grid grid-cols-4 gap-2 text-center">{x.days.map((d, i) => <li key={d.date} className="rounded-2xl bg-surface-2 px-1 py-2.5 text-sm"><span className="block text-muted">{dayName(d.date, i)}</span><b className="block text-base">{d.max}°</b><span className="block text-xs text-muted">{d.rain}% rain</span></li>)}</ul>
        </div>
      ))}
      {m.season && <SeasonBar place={m.season} className="mt-3" />}
      {m.route && <RouteBlock stops={m.route} />}
      {m.places?.length > 0 && <ul className="mt-2 divide-y divide-line">{m.places.map((p) => <PlaceRow key={p.id} place={p} />)}</ul>}
      {m.near?.length > 0 && <><p className="mt-2 text-sm font-semibold text-muted">Close by</p><ul className="divide-y divide-line">{m.near.map((p) => <PlaceRow key={p.id} place={p} />)}</ul></>}
      {m.trips?.length > 0 && <ul className="mt-2 divide-y divide-line">{m.trips.map((t) => <li key={t.id}><Link to={`/trips/${t.id}`} className="flex justify-between gap-3 py-2.5 hover:underline"><span className="min-w-0"><b className="block truncate">{t.title}</b><span className="text-sm text-muted">{dateRange(t.startDate, t.stops)}, {t.seatsLeft} seats left</span></span>{t.price && <b className="shrink-0">{rs(Math.round(t.price))}</b>}</Link></li>)}</ul>}
      {m.links?.length > 0 && <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1">{m.links.map(([label, to]) => <Link key={to + label} to={to} className="font-semibold text-brand underline underline-offset-4">{label}</Link>)}</p>}
      {canSpeak && m !== HELLO && <button onClick={() => speak(m.article ? `${m.article.title}. ${m.article.body}` : m.text)} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><Volume2 className="h-4 w-4" /> Listen</button>}
      {m.ai && <p className="mt-2 text-sm text-muted">Written by an AI model. Check anything important before you travel.</p>}
      {latest && m.chips?.length > 0 && <Chips items={m.chips} ask={ask} className="mt-4" />}
    </div>
  )
}

export function Chips({ items, ask, className = '' }) {
  return <div className={`flex flex-wrap gap-2 ${className}`}>{items.map((c) => <button key={c} type="button" onClick={() => ask(c)} className="rounded-full px-3.5 py-2 text-start text-sm font-medium ring-1 ring-inset ring-line hover:bg-surface-2">{c}</button>)}</div>
}


export default function HelperPanel() {
  const { open, ask: waiting } = useHelper()
  const { user } = useAuth()
  const config = useConfig()
  const { pathname } = useLocation()
  const [messages, setMessages] = useState([HELLO])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const list = useRef(null)
  const box = useRef(null)
  const now = useRef(messages)
  now.current = messages

  const ask = async (question) => {
    const q = question.trim()
    if (!q || busy) return
    setText('')
    setMessages((m) => [...m, { from: 'me', text: q }])
    setBusy(true)
    let a
    try {
      const said = now.current.slice(1)
      a = await answer(q, { user, config, last: said.findLast((m) => m.from === 'helper'), history: said.filter((m) => m.text).map((m) => ({ role: m.from === 'me' ? 'user' : 'assistant', text: m.text.slice(0, 900) })) })
    } catch (e) {
      a = { text: `That did not work: ${e.message} Try again in a minute.` }
    }
    setMessages((m) => [...m, { from: 'helper', ...a }])
    setBusy(false)
  }
  const voice = useVoice((t, done) => (done ? ask(t) : setText(t)))

  // A question asked from another part of the site
  useEffect(() => {
    if (!open || !waiting) return
    helper.taken()
    ask(waiting.text)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, waiting])
  useEffect(() => {
    // Bring the newest question to the top so the answer reads from its first line
    const el = list.current
    const mine = el?.querySelectorAll('[data-me]')
    if (mine?.length) el.scrollTo({ top: mine[mine.length - 1].offsetTop - 16, behavior: 'smooth' })
  }, [messages.length, busy])
  useEffect(() => {
    if (!open) return
    if (window.innerWidth >= 768) box.current?.focus()
    const esc = (e) => e.key === 'Escape' && helper.close()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [open])
  // On a phone the panel covers the page, so following a link closes it
  useEffect(() => {
    if (window.innerWidth < 768) helper.close()
  }, [pathname])

  // The home page opens with its own question box, so the button waits until that is out of sight
  const [past, setPast] = useState(false)
  useEffect(() => {
    const look = () => setPast(window.scrollY > 500)
    look()
    window.addEventListener('scroll', look, { passive: true })
    return () => window.removeEventListener('scroll', look)
  }, [])
  // Screens with their own buttons at the bottom
  const quiet = /^\/(trips\/new|trips\/[^/]+\/(edit|pass)|verify|pay|messages)/.test(pathname)
  const lift = user && !user.isAdmin ? 'bottom-[5.25rem] md:bottom-6' : 'bottom-4 md:bottom-6'
  return (
    <>
      {!open && !quiet && (pathname !== '/' || past) && (
        <button onClick={() => helper.open()} className={`print:hidden fixed end-4 z-[56] flex h-14 items-center gap-2 rounded-full bg-brand px-4 font-semibold text-on-brand shadow-[0_10px_30px_-8px_rgba(11,43,54,0.5)] hover:bg-brand-strong md:end-6 ${lift}`} aria-label="Ask Yaluwo a question">
          <MessageCircleQuestion className="h-6 w-6" /> <span className="hidden pe-1 md:inline">Ask</span>
        </button>
      )}
      <AnimatePresence>
        {open && (
          <motion.section
            role="dialog"
            aria-label="Ask Yaluwo"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.18 }}
            data-lenis-prevent
            className="fixed inset-0 z-[70] flex flex-col bg-surface text-ink md:inset-auto md:bottom-6 md:end-6 md:h-[min(42rem,calc(100vh-7rem))] md:w-[26rem] md:rounded-3xl md:shadow-[0_24px_70px_-16px_rgba(11,43,54,0.45)] md:ring-1 md:ring-line"
          >
            <header className="flex items-center gap-1 border-b border-line py-3 ps-5 pe-3">
              <p className="flex-1 text-lg font-bold">Ask Yaluwo</p>
              {messages.length > 1 && <button onClick={() => setMessages([HELLO])} className="grid h-10 w-10 place-items-center rounded-full hover:bg-surface-2" aria-label="Start again"><RotateCcw className="h-4 w-4" /></button>}
              <button onClick={helper.close} className="grid h-10 w-10 place-items-center rounded-full hover:bg-surface-2" aria-label="Close"><X className="h-5 w-5" /></button>
            </header>
            <div ref={list} className="relative min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5" aria-live="polite">
              {messages.map((m, i) => (m.from === 'me'
                ? <p key={i} data-me className="ms-auto w-fit max-w-[85%] rounded-3xl rounded-ee-md bg-brand-soft px-4 py-2.5">{m.text}</p>
                : <Answer key={i} m={m} ask={ask} latest={i === messages.length - 1} />))}
              {busy && <p className="animate-pulse text-muted">Looking it up</p>}
            </div>
            <form onSubmit={(e) => { e.preventDefault(); ask(text) }} className="border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <div className="flex items-center gap-1 rounded-2xl bg-surface-2 p-1 ps-4 focus-within:outline-2 focus-within:outline-brand">
                <input ref={box} value={text} onChange={(e) => setText(e.target.value)} maxLength={600} placeholder={voice.listening ? 'Listening' : 'Type your question'} aria-label="Your question" className="h-11 min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted" />
                {voice.can && <button type="button" onClick={voice.toggle} aria-pressed={voice.listening} aria-label="Speak your question" className={`grid h-10 w-10 place-items-center rounded-lg ${voice.listening ? 'bg-accent text-on-accent' : 'hover:bg-line'}`}><Mic className="h-5 w-5" /></button>}
                <button disabled={!text.trim() || busy} aria-label="Ask" className="grid h-10 w-10 place-items-center rounded-lg bg-brand text-on-brand disabled:opacity-40"><ArrowUp className="h-5 w-5" /></button>
              </div>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  )
}
