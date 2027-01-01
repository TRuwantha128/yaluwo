import InstallButton from '../InstallButton'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUp, Mic, Search } from 'lucide-react'
import { PickButton } from '../places'
import { FEATURED, DISTRICT_BY_ID, placeUrl } from '../../lib/places'
import { findPlaces } from '../../helper/answer'
import { understand } from '../../helper/understand'
import { planRoute } from '../../helper/planner'
import { helper } from '../../helper/store'
import { tr } from '../../i18n/runtime.js'
import { TourButton } from '../Tour'
import { TryDemo } from '../../demo/Demo'
import { useVoice } from '../../helper/useVoice'

// The first screen is a question. The photos under it are the answer, and change while you type.
const START = FEATURED.filter((p) => p?.photos.length)
const TRY = ['Quiet beaches in March', 'Elephants', 'Trains and tea', 'Temples near Kandy', '5 days, hills and one beach']

export default function AskHero() {
  const [text, setText] = useState('')
  const voice = useVoice((t, done) => { setText(t); if (done) helper.open(t) })
  const found = useMemo(() => {
    if (text.trim().length < 3) return []
    const u = understand(text)
    // "5 days, hills and one beach": the stops of a real route, with what is close to each
    if (u.days) {
      const stops = planRoute(u).stops.slice(1)
      return [...new Set([...stops.map((x) => x.place), ...stops.flatMap((x) => x.see)])].filter((p) => p.photos.length)
    }
    const named = u.places.filter((p) => p.photos.length)
    return [...named, ...findPlaces(u, 12).filter((p) => p.photos.length && !named.includes(p))]
  }, [text])
  const shown = found.length ? found : START

  return (
    <section className="pt-[calc(var(--nav)+clamp(1.25rem,5vh,3.5rem))]">
      <div className="wrap">
        <h1 className="max-w-[17ch] text-[clamp(2.4rem,6vw,4.9rem)] !leading-[1.02]">Where in Sri Lanka do you want to go?</h1>
        <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) helper.open(text) }} className="mt-7 flex max-w-3xl items-center gap-2 rounded-3xl bg-surface p-2 pl-4 ring-2 ring-ink focus-within:ring-brand sm:pl-5">
          <Search className="h-6 w-6 shrink-0" />
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={300} aria-label="Describe where you want to go" placeholder="A place or an idea" className="h-12 min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-muted" />
          {voice.can && <button type="button" onClick={voice.toggle} aria-pressed={voice.listening} aria-label="Speak" className={`hidden h-12 w-12 shrink-0 place-items-center rounded-2xl sm:grid ${voice.listening ? 'bg-accent text-on-accent' : 'hover:bg-surface-2'}`}><Mic className="h-5 w-5" /></button>}
          <button aria-label="Ask" className="flex h-12 shrink-0 items-center gap-2 rounded-2xl bg-brand px-3.5 font-semibold text-on-brand hover:bg-brand-strong sm:px-5"><span className="hidden sm:inline">Ask</span><ArrowUp className="h-5 w-5 sm:hidden" /></button>
        </form>
        <div className="scrollbar-none mx-[-20px] mt-4 flex gap-2 overflow-x-auto px-[20px] sm:mx-0 sm:flex-wrap sm:px-0">
          {TRY.map((t) => <button key={t} onClick={() => setText(text === tr(t) ? '' : tr(t))} aria-pressed={text === tr(t)} className={`shrink-0 rounded-full px-4 py-2 font-medium ring-1 ring-inset ${text === tr(t) ? 'bg-ink text-bg ring-ink' : 'ring-line hover:bg-surface-2'}`}>{t}</button>)}
        </div>
        <p className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2"><TryDemo /><TourButton /> <InstallButton /> <span className="text-muted">See a whole trip with sample people. No account needed.</span></p>
      </div>

      <ul className="scrollbar-none mt-8 flex snap-x scroll-pl-[var(--edge)] gap-4 overflow-x-auto px-[var(--edge)] pb-2" aria-label={found.length ? `Places for ${text}` : 'Places to start with'}>
        {shown.map((p, i) => (
          <li key={p.id} className="relative w-[min(72vw,19rem)] shrink-0 snap-start">
            <Link to={placeUrl(p)} className="group block">
              <img src={p.photos[0].sm} alt={p.name} loading={i < 4 ? 'eager' : 'lazy'} className="h-[clamp(16rem,42vh,25rem)] w-full rounded-3xl object-cover" style={{ backgroundColor: p.photos[0].c }} />
              <span className="mt-3 block truncate text-lg font-bold group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">{p.name}</span>
              <span className="block text-muted">{DISTRICT_BY_ID[p.district].name}</span>
            </Link>
            <PickButton place={p} size="sm" className="absolute right-3 top-3" />
          </li>
        ))}
      </ul>
    </section>
  )
}
