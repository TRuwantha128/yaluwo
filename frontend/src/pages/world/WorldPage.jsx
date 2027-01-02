import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Gamepad2, ArrowRight, ChevronDown, Heart, Shuffle } from 'lucide-react'
import PageHero from '../../components/PageHero'
import { Chip, Flag, OnlyHere, WorldCard, WorldMap, WorldSearch, placesLike } from '../../components/World'
import VoteBox from './VoteBox'
import { Notice } from '../../components/form'
import { btn } from '../../components/ui'
import { THEMES } from '../../data/worldThemes'
import { COUNTRIES, SIDES, countryUrl } from '../../lib/world'
import { countryName, everyCountry } from '../../lib/globe'
import { useMyWorld } from '../../lib/myWorld'
import { placeUrl } from '../../lib/places'
import { useSeen, useWiki } from '../../lib/wiki'
import { useIsland } from '../../lib/where'

const FEELINGS = ['mountain', 'beach', 'ruins', 'temple', 'wildlife', 'falls', 'train', 'island', 'fort', 'lake', 'forest', 'desert', 'town', 'city', 'tea', 'cave']
const ALL = COUNTRIES.flatMap((c) => c.places)
const SHOWN = 8
// One place from each country, other ones every day and with every press
function pick(theme, turn) {
  const seen = new Set()
  const list = ALL.filter((p) => p.theme === theme && !seen.has(p.cc) && seen.add(p.cc))
  const start = (Math.floor(Date.now() / 864e5) * 3 + turn * SHOWN) % list.length
  return Array.from({ length: Math.min(SHOWN, list.length) }, (_, i) => list[(start + i) % list.length])
}

function Feelings({ island }) {
  const [theme, setTheme] = useState('mountain')
  const [turn, setTurn] = useState(0)
  const list = useMemo(() => pick(theme, turn), [theme, turn])
  const [ref, seen] = useSeen()
  const { data, error, retry } = useWiki(seen ? list : [])
  return (
    <section ref={ref} className="wrap mt-20">
      <h2 className="text-3xl font-bold tracking-tight md:text-4xl">What do you feel like?</h2>
      <p className="mt-2 max-w-[60ch] text-lg text-muted">{island ? 'Choose a feeling. See it around the world, and where Sri Lanka has it too.' : 'Choose a feeling and see where in the world you find it.'}</p>
      <div role="group" aria-label="Feelings" tabIndex={0} className="scrollbar-none -mx-5 mt-6 flex gap-2 overflow-x-auto px-5 py-1 md:mx-0 md:flex-wrap md:px-0">{FEELINGS.map((t) => <Chip key={t} on={t === theme} onClick={() => { setTheme(t); setTurn(0) }}>{THEMES[t].label}</Chip>)}</div>
      {error && <Notice tone="warning" className="mt-6">The photos could not be loaded. <button type="button" onClick={retry} className="font-semibold underline">Try again</button></Notice>}
      <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 lg:grid-cols-4">{list.map((p) => <WorldCard key={`${p.cc}${p.id}`} place={p} info={data?.[p.title]} waiting={!data && !error} showCountry />)}</div>
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
        <button type="button" onClick={() => setTurn(turn + 1)} className={btn.ghost}><Shuffle className="h-4 w-4" /> Show others</button>
        <p><span className="text-muted">{THEMES[theme].line}</span> {island && placesLike(theme, 2).map((p) => <Link key={p.id} to={placeUrl(p)} className="me-4 font-semibold text-brand underline underline-offset-4">{p.name}</Link>)}</p>
      </div>
    </section>
  )
}

export default function WorldPage() {
  const [params] = useSearchParams()
  const island = useIsland()
  const [side, setSide] = useState(() => SIDES.find(([s]) => s === params.get('side'))?.[0] ?? null)
  const [hot, setHot] = useState(null)
  const [wide] = useState(() => window.matchMedia('(min-width: 768px)').matches)
  const mine = useMyWorld()
  const marked = useMemo(() => [...new Set(mine.map((k) => k.slice(0, 2)))], [mine])
  const sides = SIDES.filter(([s]) => !side || s === side).map(([s, label]) => [label, everyCountry().filter((c) => c.side === s)])
  return (
    <div className="pb-20">
      <PageHero photo="NZ.milford-sound" title="Look around the whole world" text="Every country, with its regions, famous places and photos. Choose one and make a group trip.">
        <WorldSearch />
      </PageHero>
      <section className="wrap mt-8">
        <div role="group" aria-label="Part of the world" tabIndex={0} className="scrollbar-none -mx-5 flex gap-2 overflow-x-auto px-5 py-1 md:mx-0 md:px-0">
          <Chip on={!side} onClick={() => setSide(null)}>Whole world</Chip>
          {SIDES.map(([s, label]) => <Chip key={s} on={side === s} onClick={() => { setSide(s); setHot(null) }}>{label}</Chip>)}
        </div>
        <div className="mt-4 rounded-4xl bg-surface-2 p-3 md:p-6"><WorldMap side={side} hot={hot} onHot={setHot} marked={marked} className="[&>svg]:aspect-[19/10] md:[&>svg]:aspect-[19/9]" /></div>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <OnlyHere className="flex-1 basis-80" />
          <Link to="/world/guess" className={btn.ghost}><Gamepad2 className="h-4 w-4" /> <span>Guess the country</span></Link>
          <Link to="/world/list" className={btn.ghost}><Heart className="h-4 w-4" /> <span>My world list</span> {mine.length > 0 && <span translate="no">{mine.length}</span>}</Link>
        </div>
      </section>
      <Feelings island={island} />
      <section className="wrap mt-20">
        <h2 className="text-3xl font-bold tracking-tight md:text-4xl">All countries</h2>
        {sides.map(([label, list]) => (
          <details key={`${label}${side}`} open={wide || Boolean(side)} className="group/side mt-4 border-b border-line pb-4 md:mt-8 md:border-0 md:pb-0">
            <summary className="flex cursor-pointer list-none items-center justify-between rounded-xl py-1 [&::-webkit-details-marker]:hidden"><h3 className="text-xl font-bold">{label}</h3><span className="flex items-center gap-2 text-muted"><span>{`${list.length} countries`}</span><ChevronDown className="h-5 w-5 transition group-open/side:rotate-180" /></span></summary>
            <ul className="mt-4 grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-4">{list.map((c) => <li key={c.cc}><Link to={countryUrl(c.cc)} onMouseEnter={() => setHot(c.cc)} className="group flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-surface-2"><Flag cc={c.cc} /><span className="min-w-0 flex-1 font-semibold" translate="no">{countryName(c)}</span><ArrowRight className="h-4 w-4 text-muted opacity-0 group-hover:opacity-100" /></Link></li>)}</ul>
          </details>
        ))}
        <p className="mt-8 max-w-[75ch] text-sm text-muted">This page has the members of the United Nations and four more places that people look for. The map only helps to find a country. It is not a statement about borders. Photos and texts come from Wikipedia and Wikimedia Commons.</p>
      </section>
      <section id="vote" className="wrap mt-20 scroll-mt-24"><VoteBox /></section>
    </div>
  )
}
