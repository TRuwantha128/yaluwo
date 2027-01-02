import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, Plane, Share2, X } from 'lucide-react'
import { btn } from '../ui'
import { Flag, useMap } from '../World'
import { Credit, WorldPhoto } from '../WorldPhoto'
import { THEMES } from '../../data/worldThemes'
import { countryName, countryOf, everyCountry } from '../../lib/globe'
import { countryUrl, pinAt } from '../../lib/world'
import { useWiki } from '../../lib/wiki'
import { MOST, flight, meetIn, spotOf } from '../../lib/meet'
import { useMyCountry } from '../../lib/where'
import { tr } from '../../i18n/runtime.js'

const WISHES = ['beach', 'mountain', 'city', 'ruins', 'wildlife', 'island', 'temple', 'falls']
const NOBODY = []
const ASK = ['Where do you live?', 'Where does your friend live?']
const RAY = (i) => (i % 2 ? 'var(--accent)' : 'var(--brand)')

// The map of the whole world with one line for each friend. The list beside it says the same in words.
function FriendsMap({ from, to, onPick, onAdd, results }) {
  const map = useMap()
  const pin = (cc) => pinAt(map, ...spotOf(cc))
  return (
    <svg viewBox="25 18 950 425" role="img" aria-label="Map with a line from each friend to the country where you meet" className="block aspect-[950/425] w-full">
      {map && (
        <>
          <path d={map.plain} fill="var(--line)" />
          {Object.entries(map.map).map(([cc, { d }]) => <path key={cc} d={d} fill="var(--brand)" fillOpacity={cc === to ? 1 : from.includes(cc) ? 0.5 : 0.14} stroke="var(--surface-2)" strokeWidth="0.6" strokeLinejoin="round" onClick={onAdd && !from.includes(cc) ? () => onAdd(cc) : undefined} className={`transition-[fill,fill-opacity] duration-300 ${onAdd ? 'cursor-pointer hover:[fill-opacity:0.35]' : ''}`} />)}
          {results.filter((x) => x.c.cc !== to).map(({ c }) => { const [x, y] = pin(c.cc); return <circle key={c.cc} cx={x} cy={y} r="4" fill="var(--surface)" stroke="var(--accent)" strokeWidth="1.6" className="cursor-pointer" onClick={() => onPick(c.cc)} /> })}
          {to && from.map((cc, i) => { const d = flight(cc, to, (a, b) => pinAt(map, a, b)); return <g key={`${cc}${to}`} fill="none" strokeLinecap="round" stroke={RAY(i)}><path d={d} strokeWidth="6" opacity="0.16" /><path d={d} pathLength="1" className="fly" style={{ animationDelay: `${i * 0.12}s` }} strokeWidth="1.9" /></g> })}
          {from.map((cc, i) => { const [x, y] = pin(cc); return <g key={cc}><circle cx={x} cy={y} r="5" fill="var(--surface)" stroke={RAY(i)} strokeWidth="2" /><circle cx={x} cy={y} r="1.8" fill="#fff" /></g> })}
          {to && (() => { const [x, y] = pin(to); return <g><circle cx={x} cy={y} r="24" fill="none" stroke="var(--accent)" strokeWidth="1.6" className="ping" /><circle cx={x} cy={y} r="8" fill="var(--accent)" opacity="0.4" /><circle cx={x} cy={y} r="3.6" fill="#fff" /></g> })()}
        </>
      )}
    </svg>
  )
}

// Friends live in different countries. Which country is a fair journey for everyone?
export default function MeetPlanner({ start = null, as: H = 'h2', onChange }) {
  const home = useMyCountry()
  const [list, setList] = useState(start)
  // Somebody who is logged in does not have to say where they live
  const from = useMemo(() => list ?? (home ? [home] : NOBODY), [list, home])
  const [wish, setWish] = useState('')
  const [picked, setPicked] = useState(null)
  const [copied, setCopied] = useState(false)
  const all = useMemo(everyCountry, [])
  const results = useMemo(() => meetIn(from, wish), [from, wish])
  const best = results.find((x) => x.c.cc === picked) ?? results[0]
  const placeOf = (c) => c.places.find((p) => wish && p.theme === wish) ?? c.places[0]
  const { data } = useWiki(useMemo(() => results.map((x) => placeOf(x.c)).filter((p) => p.cc), [results])) // eslint-disable-line react-hooks/exhaustive-deps
  const change = (next) => { setList(next); setPicked(null); setCopied(false); onChange?.(next) }
  const share = async () => {
    const url = `${window.location.origin}/meet?from=${from.join(',')}`
    if (navigator.share) return navigator.share({ url }).catch(() => null)
    await navigator.clipboard?.writeText(url).then(() => setCopied(true)).catch(() => null)
  }
  const field = 'h-12 w-full rounded-2xl bg-surface px-4 font-semibold text-ink outline-none ring-1 ring-inset ring-line focus:ring-2 focus:ring-brand'
  const name = best && countryName(best.c)
  return (
    <div>
      <div className="grid items-center gap-x-12 gap-y-8 lg:grid-cols-[24rem_1fr] xl:grid-cols-[27rem_1fr]">
        <div>
          <H className={H === 'h1' ? 'text-[clamp(2.3rem,5vw,4.2rem)]' : 'text-[clamp(2.1rem,4.4vw,3.6rem)] [&:lang(ta)]:text-[clamp(1.9rem,2.9vw,2.6rem)]'}>Where can we meet?</H>
          <p className="mt-4 text-lg text-muted">Your friends live far from each other. Say where, and see which countries are a fair journey for everyone.</p>
          {from.length > 0 && <ul className="mt-6 flex flex-wrap gap-2" aria-label="Where your friends live">
            {from.map((cc) => <li key={cc} className="flex items-center gap-2 rounded-full bg-surface py-1 ps-3 pe-1 font-semibold ring-1 ring-inset ring-line"><Flag cc={cc} className="w-6" /><span translate="no">{countryName(countryOf(cc))}</span><button type="button" onClick={() => change(from.filter((x) => x !== cc))} className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-surface-2"><X className="h-4 w-4" /><span className="sr-only">{`Take ${countryName(countryOf(cc))} away`}</span></button></li>)}
          </ul>}
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {from.length < MOST && <label className="text-sm font-semibold"><span>{ASK[from.length] ?? 'Add one more friend'}</span><select value="" onChange={(e) => e.target.value && change([...from, e.target.value])} className={`${field} mt-1.5`} translate="no"><option value="">{tr('Choose a country')}</option>{all.filter((c) => !from.includes(c.cc)).map((c) => <option key={c.cc} value={c.cc}>{countryName(c)}</option>)}</select></label>}
            {from.length > 1 && <label className="text-sm font-semibold"><span>We want to see</span><select value={wish} onChange={(e) => { setWish(e.target.value); setPicked(null) }} className={`${field} mt-1.5`}><option value="">Everything</option>{WISHES.map((t) => <option key={t} value={t}>{THEMES[t].label}</option>)}</select></label>}
          </div>
        </div>
        <div className="min-w-0 overflow-hidden rounded-4xl bg-surface-2 p-3 md:p-6"><FriendsMap from={from} to={best?.c.cc} results={results} onPick={setPicked} onAdd={from.length < 2 ? (cc) => countryOf(cc) && change([...from, cc]) : null} />{from.length < 2 && <p className="px-3 pb-2 pt-3 text-muted">{from.length ? 'Now add a friend. Then you see where to meet.' : 'Choose your country in the list, or press it on the map.'}</p>}</div>
      </div>

      {best ? (
        <>
          <ol className="scrollbar-none -mx-5 mt-10 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 pt-1 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0" aria-label="Fair countries to meet in">
            {results.map((x) => {
              const place = placeOf(x.c)
              const photo = place.cc ? data?.[place.title]?.photo : null
              const on = x === best
              return (
                <li key={x.c.cc} className="w-[58vw] max-w-64 shrink-0 snap-start lg:w-auto lg:max-w-none">
                  <button type="button" aria-pressed={on} onClick={() => setPicked(x.c.cc)} className="group block w-full text-start">
                    <span className={`relative block aspect-[4/5] overflow-hidden rounded-3xl bg-surface-2 transition ${on ? 'ring-4 ring-brand ring-offset-2 ring-offset-bg' : ''}`}>{place.photos?.[0] ? <img src={place.photos[0].sm} alt="" className="h-full w-full object-cover" /> : photo ? <WorldPhoto key={photo.file} photo={photo} large className="transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none" /> : <span className="absolute inset-0 grid place-items-center"><Flag cc={x.c.cc} className="w-20" /></span>}</span>
                    <span className="mt-3 flex items-center gap-2 text-lg font-bold"><Flag cc={x.c.cc} className="w-6" /> <span className="min-w-0 truncate" translate="no">{countryName(x.c)}</span></span>
                    <span className="block text-muted">{`up to ${x.longest} h`}</span>
                  </button>
                  {photo && <Credit photo={photo} className="mt-1 truncate text-muted" />}
                </li>
              )
            })}
          </ol>
          <div className="mt-8 grid items-end gap-x-12 gap-y-7 rounded-4xl bg-surface p-6 ring-1 ring-line md:p-9 lg:grid-cols-2" aria-live="polite">
            <div>
              <h3 className="text-2xl font-bold tracking-tight md:text-3xl"><span>{`Meet in ${name}`}</span></h3>
              <ul className="mt-5 space-y-3">
                {from.map((cc, i) => <li key={cc} className="grid grid-cols-[1.75rem_1fr_auto] items-center gap-3"><Flag cc={cc} className="w-7" /><span className="h-2.5 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${Math.max(3, (best.hours[i] / Math.max(12, best.longest)) * 100)}%` }} /></span><span className="min-w-14 text-end font-semibold tabular-nums">{best.hours[i] ? <span>{`${best.hours[i]} h`}</span> : <span>At home</span>}</span></li>)}
              </ul>
            </div>
            <div>
              <p className="text-muted">Hours in the air on a straight line, about. With a change of plane it is longer.</p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link to={`/trips/new?country=${best.c.cc}`} className={btn.primary}><Plane className="h-4 w-4" /> <span>Make a group trip here</span></Link>
                <Link to={countryUrl(best.c.cc)} className={btn.ghost}><span>See the country</span> <ArrowRight className="h-4 w-4" /></Link>
                <button type="button" onClick={share} className={btn.ghost}>{copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />} <span>{copied ? 'Link copied' : 'Send to friends'}</span></button>
              </div>
            </div>
          </div>
        </>
      ) : from.length > 1 && <p className="mt-10 rounded-4xl bg-surface-2 p-6 text-lg md:p-9">No country fits this. Choose something else to see.</p>}
    </div>
  )
}
