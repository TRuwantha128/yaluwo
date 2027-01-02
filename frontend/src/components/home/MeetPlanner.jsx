import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, Plane, Plus, Share2, X } from 'lucide-react'
import { btn } from '../ui'
import { Flag, useMap } from '../World'
import { Credit, WorldPhoto } from '../WorldPhoto'
import { THEMES } from '../../data/worldThemes'
import { countryName, countryOf, everyCountry, urlOf } from '../../lib/globe'
import { countryUrl, pinAt } from '../../lib/world'
import { useWiki } from '../../lib/wiki'
import { MOST, flight, meetIn, spotOf } from '../../lib/meet'
import { tr } from '../../i18n/runtime.js'

const WISHES = ['beach', 'mountain', 'city', 'ruins', 'wildlife', 'island', 'temple', 'falls']
const RAY = (i) => (i % 2 ? 'var(--ray)' : 'var(--ray-2)')

// The map of the whole world with one line for each friend. The list beside it says the same in words.
function FriendsMap({ from, to, onPick, results }) {
  const map = useMap()
  const pin = (cc) => pinAt(map, ...spotOf(cc))
  return (
    <svg viewBox="25 18 950 425" role="img" aria-label="Map with a line from each friend to the country where you meet" className="block aspect-[950/425] w-full">
      {map && (
        <>
          <path d={map.plain} fill="var(--surface)" />
          {Object.entries(map.map).map(([cc, { d }]) => <path key={cc} d={d} fill={cc === to ? 'var(--ray)' : from.includes(cc) ? 'var(--ray-2)' : 'var(--ray-2)'} fillOpacity={cc === to ? 0.95 : from.includes(cc) ? 0.62 : 0.17} stroke="var(--sky)" strokeWidth="0.6" strokeLinejoin="round" className="transition-[fill,fill-opacity] duration-300" />)}
          {results.filter((x) => x.c.cc !== to).map(({ c }) => { const [x, y] = pin(c.cc); return <circle key={c.cc} cx={x} cy={y} r="4" fill="var(--sky)" stroke="var(--ray)" strokeWidth="1.6" className="cursor-pointer" onClick={() => onPick(c.cc)} /> })}
          {to && from.map((cc, i) => { const d = flight(cc, to, (a, b) => pinAt(map, a, b)); return <g key={`${cc}${to}`} fill="none" strokeLinecap="round" stroke={RAY(i)}><path d={d} strokeWidth="6" opacity="0.16" /><path d={d} pathLength="1" className="fly" style={{ animationDelay: `${i * 0.12}s` }} strokeWidth="1.9" /></g> })}
          {from.map((cc, i) => { const [x, y] = pin(cc); return <g key={cc}><circle cx={x} cy={y} r="5" fill="var(--sky)" stroke={RAY(i)} strokeWidth="2" /><circle cx={x} cy={y} r="1.8" fill="#fff" /></g> })}
          {to && (() => { const [x, y] = pin(to); return <g><circle cx={x} cy={y} r="24" fill="none" stroke="var(--ray)" strokeWidth="1.6" className="ping" /><circle cx={x} cy={y} r="8" fill="var(--ray)" opacity="0.4" /><circle cx={x} cy={y} r="3.6" fill="#fff" /></g> })()}
        </>
      )}
    </svg>
  )
}

// Friends live in different countries. Which country is a fair journey for everyone?
export default function MeetPlanner({ start = ['BR', 'DE', 'JP'], as: H = 'h2', onChange }) {
  const [from, setFrom] = useState(start)
  const [wish, setWish] = useState('')
  const [picked, setPicked] = useState(null)
  const [copied, setCopied] = useState(false)
  const all = useMemo(everyCountry, [])
  const results = useMemo(() => meetIn(from, wish), [from, wish])
  const best = results.find((x) => x.c.cc === picked) ?? results[0]
  const place = best && (best.c.places.find((p) => wish && p.theme === wish) ?? best.c.places[0])
  const { data } = useWiki(useMemo(() => (place?.cc ? [place] : []), [place]))
  const info = place?.cc ? data?.[place.title] : null
  const change = (list) => { setFrom(list); setPicked(null); setCopied(false); onChange?.(list) }
  const share = async () => {
    const url = `${window.location.origin}/meet?from=${from.join(',')}`
    if (navigator.share) return navigator.share({ url }).catch(() => null)
    await navigator.clipboard?.writeText(url).then(() => setCopied(true)).catch(() => null)
  }
  const field = 'h-12 w-full rounded-2xl bg-surface px-4 font-semibold text-ink outline-none ring-1 ring-inset ring-line focus:ring-2 focus:ring-brand'
  const name = best && countryName(best.c)
  // Two columns on a large screen. On a phone everything is in one line: friends, map, list, answer.
  const column = 'contents lg:flex lg:min-w-0 lg:flex-col lg:gap-8'
  return (
    <div className="flex flex-col gap-8 lg:grid lg:grid-cols-[23rem_1fr] lg:gap-x-12 xl:grid-cols-[26rem_1fr]">
      <div className={column}>
      <div className="order-1">
        <H className={H === 'h1' ? 'text-[clamp(2.3rem,5vw,4.2rem)]' : 'text-[clamp(2.1rem,4.4vw,3.6rem)]'}>Where can we meet?</H>
        <p className="mt-4 text-lg text-muted">Your friends live far from each other. Say where, and see which countries are a fair journey for everyone.</p>
        <ul className="mt-7 flex flex-wrap gap-2" aria-label="Where your friends live">
          {from.map((cc) => <li key={cc} className="flex items-center gap-2 rounded-full bg-surface-2 py-1.5 ps-3 pe-1.5 font-semibold"><Flag cc={cc} className="w-6" /><span translate="no">{countryName(countryOf(cc))}</span><button type="button" onClick={() => change(from.filter((x) => x !== cc))} className="grid h-8 w-8 place-items-center rounded-full hover:bg-surface"><X className="h-4 w-4" /><span className="sr-only">{`Take ${countryName(countryOf(cc))} away`}</span></button></li>)}
        </ul>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          {from.length < MOST && <label className="text-sm font-semibold text-muted"><span>Add a friend from</span><select value="" onChange={(e) => e.target.value && change([...from, e.target.value])} className={`${field} mt-1.5`} translate="no"><option value="">{tr('Choose a country')}</option>{all.filter((c) => !from.includes(c.cc)).map((c) => <option key={c.cc} value={c.cc}>{countryName(c)}</option>)}</select></label>}
          <label className="text-sm font-semibold text-muted"><span>We want to see</span><select value={wish} onChange={(e) => { setWish(e.target.value); setPicked(null) }} className={`${field} mt-1.5`}><option value="">Everything</option>{WISHES.map((t) => <option key={t} value={t}>{THEMES[t].label}</option>)}</select></label>
        </div>
      </div>
        {best && (<ol className="order-3 grid gap-2" aria-label="Fair countries to meet in">
            {results.map((x, i) => (
              <li key={x.c.cc}><button type="button" aria-pressed={x === best} onClick={() => setPicked(x.c.cc)} className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-start ring-1 ring-inset transition ${x === best ? 'bg-surface-2 ring-2 ring-accent' : 'ring-line hover:bg-surface'}`}>
                <b className="w-5 text-lg tabular-nums" translate="no">{i + 1}</b><Flag cc={x.c.cc} className="w-8" /><b className="min-w-0 flex-1" translate="no">{countryName(x.c)}</b><span className="text-end text-sm text-muted">{`up to ${x.longest} h`}</span>
              </button></li>
            ))}
          </ol>)}
      </div>
      <div className={column}>
      <div className="min-w-0 order-2 max-lg:-mx-3"><FriendsMap from={from} to={best?.c.cc} results={results} onPick={setPicked} /></div>
        {best ? (<div className="order-4 grid items-center gap-6 md:grid-cols-[1fr_1.15fr]" aria-live="polite">
            <div>
              <Link to={urlOf(place)} className="group relative block aspect-[4/3] overflow-hidden rounded-3xl bg-surface-2">
                {place.photos?.[0] ? <img src={place.photos[0].sm} alt="" className="h-full w-full object-cover" /> : info?.photo ? <WorldPhoto key={info.photo.file} photo={info.photo} /> : <span className="absolute inset-0 grid place-items-center"><Flag cc={best.c.cc} className="w-24" /></span>}
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-4 pt-14 text-lg font-bold text-white group-hover:underline" translate={place.cc ? 'no' : undefined}>{info?.name ?? place.name}</span>
              </Link>
              {info?.photo && <Credit photo={info.photo} className="mt-2 truncate text-muted" />}
            </div>
            <div>
              <h3 className="text-2xl font-bold md:text-3xl"><span>{`Meet in ${name}`}</span></h3>
              <ul className="mt-5 space-y-3">
                {from.map((cc, i) => <li key={cc} className="grid grid-cols-[1.75rem_1fr_auto] items-center gap-3"><Flag cc={cc} className="w-7" /><span className="h-2.5 overflow-hidden rounded-full bg-surface"><span className="block h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.max(4, (best.hours[i] / Math.max(12, best.longest)) * 100)}%`, background: RAY(i) }} /></span><span className="font-semibold tabular-nums">{best.hours[i] ? <span>{`${best.hours[i]} h`}</span> : <span>At home</span>}</span></li>)}
              </ul>
              <p className="mt-4 text-sm text-muted">Hours in the air on a straight line, about. With a change of plane it is longer.</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to={`/trips/new?country=${best.c.cc}`} className={btn.primary}><Plane className="h-4 w-4" /> <span>Make a group trip here</span></Link>
                <Link to={countryUrl(best.c.cc)} className={btn.ghost}><span>See the country</span> <ArrowRight className="h-4 w-4" /></Link>
                <button type="button" onClick={share} className={btn.ghost}>{copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />} <span>{copied ? 'Link copied' : 'Send to friends'}</span></button>
              </div>
            </div>
          </div>) : <p className="order-4 flex items-center gap-3 rounded-3xl bg-surface p-6 text-lg"><Plus className="h-6 w-6 shrink-0 text-brand" /> <span>{from.length < 2 ? 'Add at least two countries where friends live.' : 'No country fits this. Choose something else to see.'}</span></p>}
      </div>
    </div>
  )
}
