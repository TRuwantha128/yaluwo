import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowUp, MessageCircleQuestion, Mic, Search } from 'lucide-react'
import InstallButton from '../InstallButton'
import { TourButton } from '../Tour'
import { TryDemo } from '../../demo/Demo'
import { Chip, Flag, WorldCard } from '../World'
import { THEMES } from '../../data/worldThemes'
import { helper } from '../../helper/store'
import { useVoice } from '../../helper/useVoice'
import { SIDES, around, countryName, searchGlobe } from '../../lib/globe'
import { useWiki } from '../../lib/wiki'
import PlaceTile from './PlaceTile'
import WorldFilm from './WorldFilm'

const FEELINGS = ['beach', 'mountain', 'wildlife', 'ruins', 'temple', 'island', 'city', 'train', 'falls']

// The first screen asks one question and shows the whole world. No country comes first: the visitor chooses.
export default function GlobeHero() {
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const [theme, setTheme] = useState(null)
  const voice = useVoice((t) => setText(t))
  const found = useMemo(() => searchGlobe(text, 7), [text])
  const places = useMemo(() => around(theme), [theme])
  const { data, error } = useWiki(useMemo(() => places.filter((p) => p.cc), [places]))
  const submit = (e) => { e.preventDefault(); if (found[0]) navigate(found[0].to); else if (text.trim()) helper.open(text) }

  return (
    <section className="pt-[var(--nav)]">
      <div className="relative z-10">
        <WorldFilm />
        <div className="wrap pointer-events-none relative z-20 flex min-h-[min(38rem,calc(100svh-var(--nav)-2.5rem))] flex-col pb-52 pt-8 md:min-h-[clamp(30rem,calc(100svh-var(--nav)-9rem),46rem)] md:justify-center md:py-12">
          <h1 className="max-w-[13ch] text-[clamp(2.4rem,5.6vw,4.9rem)] !leading-[1.02] text-white [&:lang(ta)]:max-w-none [&:lang(ta)]:text-[clamp(1.8rem,3.5vw,3.2rem)] [&:lang(ta)]:!leading-[1.3] md:[&:lang(ta)]:max-w-[50vw]">Where do you want to go?</h1>
          <form role="search" onSubmit={submit} className="pointer-events-auto relative mt-6 max-w-xl md:mt-8 md:w-[min(36rem,48vw)]">
            <div className="flex items-center gap-2 rounded-3xl bg-surface p-2 ps-4 focus-within:ring-4 focus-within:ring-accent sm:ps-5">
              <Search className="h-6 w-6 shrink-0" />
              <input value={text} onChange={(e) => setText(e.target.value)} maxLength={300} autoComplete="off" aria-label="Find a country or a place" placeholder="A country or a place" className="h-12 min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-muted" />
              {voice.can && <button type="button" onClick={voice.toggle} aria-pressed={voice.listening} aria-label="Speak" className={`hidden h-12 w-12 shrink-0 place-items-center rounded-2xl sm:grid ${voice.listening ? 'bg-accent text-on-accent' : 'hover:bg-surface-2'}`}><Mic className="h-5 w-5" /></button>}
              <button aria-label="Search" className="flex h-12 shrink-0 items-center gap-2 rounded-2xl bg-brand px-3.5 font-semibold text-on-brand hover:bg-brand-strong sm:px-5"><span className="hidden sm:inline">Search</span><ArrowUp className="h-5 w-5 sm:hidden" /></button>
            </div>
            {text.trim().length > 1 && (
              <ul className="absolute inset-x-0 top-[4.75rem] max-h-[60vh] overflow-y-auto rounded-3xl bg-surface p-2 shadow-[0_24px_60px_-16px_rgba(11,43,54,0.35)] ring-1 ring-line" data-lenis-prevent>
                {found.map((x) => <li key={x.to}><Link to={x.to} className="flex items-center gap-3 rounded-2xl px-3 py-2.5 hover:bg-surface-2 focus-visible:bg-surface-2"><Flag cc={x.c.cc} /><span className="min-w-0 flex-1 truncate font-semibold" translate="no">{x.name}</span><span className="text-sm text-muted">{x.p ? <span translate="no">{countryName(x.c)}</span> : SIDES.find(([s]) => s === x.c.side)[1]}</span></Link></li>)}
                <li><button type="button" onClick={() => helper.open(text)} className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-start hover:bg-surface-2"><MessageCircleQuestion className="h-6 w-6 shrink-0 text-brand" /><span>{`Ask Yaluwo: ${text.trim()}`}</span></button></li>
              </ul>
            )}
          </form>
        </div>
      </div>
      <div className="wrap">
        <div role="group" aria-label="Feelings" tabIndex={0} className="scrollbar-none mx-[-20px] mt-5 flex gap-2 overflow-x-auto px-[20px] py-1 sm:mx-0 sm:flex-wrap sm:px-0">
          <Chip on={!theme} onClick={() => setTheme(null)}>Famous places</Chip>
          {FEELINGS.map((t) => <Chip key={t} on={theme === t} onClick={() => setTheme(t)}>{THEMES[t].label}</Chip>)}
        </div>
      </div>

      <ul key={theme ?? 'all'} className="scrollbar-none mt-7 flex snap-x scroll-pl-[var(--edge)] gap-4 overflow-x-auto px-[var(--edge)] pb-2 sm:gap-5" aria-label="Places around the world" tabIndex={0}>
        {places.map((p, i) => (
          <li key={p.id} className="w-[min(74vw,20rem)] shrink-0 snap-start">{p.cc ? <WorldCard place={p} info={data?.[p.title]} waiting={!data && !error} showCountry eager={i < 4} as="h2" /> : <PlaceTile place={p} eager={i < 4} />}</li>
        ))}
      </ul>
      <p className="wrap mt-7 flex flex-wrap items-center gap-x-4 gap-y-2"><TryDemo /><TourButton /> <InstallButton /> <span className="text-muted">See a whole trip with sample people. No account needed.</span></p>
    </section>
  )
}
