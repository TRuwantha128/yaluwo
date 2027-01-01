import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { animate, useReducedMotion } from 'motion/react'
import { ArrowRight, Check, Heart, Info, Search, X } from 'lucide-react'
import { tr } from '../i18n/runtime.js'
import { THEMES } from '../data/worldThemes'
import { COUNTRY, SIDES, countryUrl, nameOf, placeKey, searchWorld, worldPlaceUrl } from '../lib/world'
import { myWorld, useMyWorld } from '../lib/myWorld'
import { PlaceCover } from './places'
import { PLACE_BY_ID, placeUrl } from '../lib/places'
import { btn } from './ui'
import { isLite } from '../lib/lite'

const FLAGS = import.meta.glob('/node_modules/flag-icons/flags/4x3/*.svg', { query: '?no-inline', import: 'default', eager: true })
export function Flag({ cc, className = 'w-8' }) {
  return <img src={FLAGS[`/node_modules/flag-icons/flags/4x3/${cc.toLowerCase()}.svg`]} alt="" width="40" height="30" loading="lazy" className={`aspect-[4/3] shrink-0 rounded-[3px] object-cover ring-1 ring-line ${className}`} />
}

// Where trips really happen: said on every page of the world part
export function OnlyHere({ className = '' }) {
  return (
    <p className={`flex gap-3 rounded-3xl bg-brand-soft px-5 py-4 ${className}`}>
      <Info className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
      <span><b>The world is here to explore. Trips are in Sri Lanka.</b> <span>Shared trips, drivers, guides, rooms and payments on Yaluwo work only in Sri Lanka.</span></span>
    </p>
  )
}

const small = (p) => p.url?.replace(/\/960px-/, '/500px-')
export function WorldPhoto({ photo, alt = '', large = false, eager = false, className = '' }) {
  const [state, setState] = useState('')
  return <img src={large && !isLite() ? photo.url : small(photo)} alt={alt} width={photo.w} height={photo.h} loading={eager ? 'eager' : 'lazy'} decoding="async" referrerPolicy="no-referrer-when-downgrade" onLoad={() => setState('ok')} onError={() => setState('bad')} className={`h-full w-full object-cover transition-opacity duration-500 ${state === 'ok' ? 'opacity-100' : 'opacity-0'} ${className}`} />
}
// The licence asks for the name of the person who took the photo
export function Credit({ photo, className = '' }) {
  return (
    <p translate="no" className={`text-xs ${className}`}>
      <span translate="yes">Photo:</span> <a href={photo.page} target="_blank" rel="noreferrer" className="underline underline-offset-2">{photo.by}</a>, {photo.licenceUrl ? <a href={photo.licenceUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">{photo.licence}</a> : photo.licence}
    </p>
  )
}

export function SaveButton({ place, full = false, className = '' }) {
  const on = useMyWorld().includes(placeKey(place))
  return (
    <button type="button" aria-pressed={on} onClick={() => myWorld.toggle(place)} className={full ? `${btn.ghost} ${className}` : `grid h-11 w-11 place-items-center rounded-full bg-white text-night shadow-sm transition hover:bg-[#f0f4f5] ${className}`}>
      <Heart className={`h-5 w-5 ${on ? 'fill-[#c0283f] text-[#c0283f]' : ''}`} />
      {full ? <span>{on ? 'On my world list' : 'Add to my world list'}</span> : <span className="sr-only">{on ? `Take ${place.name} off my world list` : `Add ${place.name} to my world list`}</span>}
    </button>
  )
}

// One place in the world. info comes from Wikipedia and may still be on its way.
export function WorldCard({ place, info, waiting, showCountry = false, eager = false }) {
  const c = COUNTRY[place.cc]
  return (
    <article className="group relative">
      <Link to={worldPlaceUrl(place)} className="block">
        <div className={`relative aspect-[4/3] overflow-hidden rounded-3xl bg-surface-2 ${waiting ? 'animate-pulse' : ''}`}>
          {info?.photo ? <WorldPhoto photo={info.photo} eager={eager} className="group-hover:scale-[1.03] motion-reduce:transform-none" /> : !waiting && <span className="absolute inset-0 grid place-items-center"><Flag cc={place.cc} className="w-20" /></span>}
        </div>
        <h3 className="mt-3 font-bold sm:mt-3.5 sm:text-lg leading-snug group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4"><span translate="no">{info?.name ?? place.name}</span></h3>
        {showCountry ? <p className="mt-1 flex items-center gap-2 text-muted"><Flag cc={c.cc} className="w-5" /> <span translate="no">{nameOf(c)}</span></p> : <p className="text-muted">{THEMES[place.theme].label}</p>}
        {!showCountry && info?.text && <p translate="no" lang={info.own ? undefined : 'en'} className="mt-1 line-clamp-3 text-muted max-sm:hidden">{info.text}</p>}
      </Link>
      {info?.photo && <Credit photo={info.photo} className="mt-2 truncate text-muted" />}
      <SaveButton place={place} className="absolute right-2 top-2 sm:right-3 sm:top-3" />
    </article>
  )
}

// A place of ours that feels the same
export function SameHere({ place, theme, line }) {
  return (
    <Link to={placeUrl(place)} className="group block">
      <span className="relative block aspect-[4/3] overflow-hidden rounded-3xl"><PlaceCover place={place} alt="" /></span>
      <span className="mt-3 block font-bold sm:mt-3.5 sm:text-lg leading-snug group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">{place.name}</span>
      <span className="mt-1 block text-muted max-sm:text-sm">{line ?? THEMES[theme].line}</span>
    </Link>
  )
}
export const placesLike = (theme, n = 4) => THEMES[theme].like.map((id) => PLACE_BY_ID[id]).filter(Boolean).slice(0, n)

// One box for 196 countries and a thousand places
export function WorldSearch() {
  const [q, setQ] = useState('')
  const found = useMemo(() => searchWorld(q), [q])
  const navigate = useNavigate()
  const go = (x) => (x.p ? worldPlaceUrl(x.p) : countryUrl(x.c.cc))
  return (
    <form role="search" className="relative z-10 max-w-2xl" onSubmit={(e) => { e.preventDefault(); if (found[0]) navigate(go(found[0])) }}>
      <Search className="pointer-events-none absolute left-5 top-5 h-5 w-5 text-muted" />
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a country or a famous place" placeholder="Japan, Paris, Machu Picchu…" autoComplete="off" className="h-[3.75rem] w-full rounded-2xl bg-surface pl-13 pr-5 text-lg ring-1 ring-line outline-none placeholder:text-muted focus:ring-2 focus:ring-brand" />
      {q.trim().length > 1 && (
        <ul className="absolute inset-x-0 top-[4.25rem] max-h-[60vh] overflow-y-auto rounded-2xl bg-surface p-2 shadow-[0_24px_60px_-16px_rgba(11,43,54,0.35)] ring-1 ring-line" data-lenis-prevent>
          {found.map((x) => <li key={x.p ? placeKey(x.p) : x.c.cc}><Link to={go(x)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-surface-2 focus-visible:bg-surface-2"><Flag cc={x.c.cc} /><span className="min-w-0 flex-1 truncate font-semibold" translate="no">{x.p ? x.p.name : nameOf(x.c)}</span><span className="text-sm text-muted">{x.p ? <span translate="no">{nameOf(x.c)}</span> : SIDES.find(([s]) => s === x.c.side)[1]}</span></Link></li>)}
          {!found.length && <li className="px-3 py-3 text-muted">Nothing with this name. Try the country.</li>}
        </ul>
      )}
    </form>
  )
}

const WORLD = [25, 18, 950, 440]
const VIEWS = { AS: [545, 92, 372, 240], EU: [425, 48, 200, 126], AF: [400, 158, 300, 268], NA: [110, 28, 320, 242], SA: [200, 240, 270, 232], OC: [800, 232, 200, 210] }

// The drawing (about 60 KB) loads when a map is on the screen
export function useMap() {
  const [map, setMap] = useState(null)
  useEffect(() => { let on = true; import('../data/worldMap.json').then((m) => on && setMap(m.default)); return () => { on = false } }, [])
  return map
}

// The map of every country. Mouse: click opens. Finger: the first tap shows the name, the card opens it.
// Keyboards and screen readers use the search and the list under it, so the drawing is one picture for them.
export function WorldMap({ side = null, hot = null, onHot, marked = [], className = '' }) {
  const map = useMap()
  const reduce = useReducedMotion()
  const navigate = useNavigate()
  const svg = useRef(null)
  const view = useRef(WORLD)
  const [unit, setUnit] = useState(1)
  const [touched, setTouched] = useState(null)
  useEffect(() => {
    const from = view.current
    const to = VIEWS[side] ?? WORLD
    const set = (k) => { view.current = from.map((v, i) => v + (to[i] - v) * k); svg.current?.setAttribute('viewBox', view.current.join(' ')) }
    setUnit(to[2] / 950)
    if (reduce) { set(1); return }
    const a = animate(0, 1, { duration: 0.55, ease: [0.3, 0, 0.1, 1], onUpdate: set })
    return () => a.stop()
  }, [side, reduce, map])
  const tip = useRef(null)
  const [over, setOver] = useState(false)
  const follow = (e) => {
    if (e.pointerType !== 'mouse' || !tip.current) return
    const r = e.currentTarget.getBoundingClientRect()
    tip.current.style.left = `${Math.min(e.clientX - r.left + 14, r.width - 220)}px`
    tip.current.style.top = `${e.clientY - r.top + 18}px`
  }
  const finger = useRef(false)
  const press = (cc) => {
    if (!finger.current) return navigate(countryUrl(cc))
    setTouched(cc)
    onHot?.(cc)
  }
  const shown = touched ?? hot
  const c = shown === 'LK' ? { cc: 'LK', name: 'Sri Lanka' } : COUNTRY[shown]
  const fill = (cc) => (cc === shown ? 'var(--accent)' : cc === 'LK' ? 'var(--accent)' : marked.includes(cc) ? 'var(--brand)' : 'var(--brand-ui)')
  const on = (cc) => ({ onPointerEnter: (e) => { if (e.pointerType === 'mouse') { setTouched(null); onHot?.(cc) } }, onClick: () => press(cc) })
  return (
    <div className={`relative ${className}`} onPointerDown={(e) => { finger.current = e.pointerType !== 'mouse' }} onPointerLeave={(e) => e.pointerType === 'mouse' && onHot?.(null)} onPointerMove={follow}>
      <svg ref={svg} viewBox={WORLD.join(' ')} role="img" aria-label="Map of the world. Every country is also in the list below." className="h-full w-full" onPointerEnter={(e) => setOver(e.pointerType === 'mouse')} onPointerLeave={() => setOver(false)}>
        {map && (
          <>
            <path d={map.plain} fill="var(--line)" />
            {Object.entries(map.map).map(([cc, { d }]) => <path key={cc} d={d} {...on(cc)} fill={fill(cc)} fillOpacity={cc === shown || cc === 'LK' || marked.includes(cc) ? 1 : 0.3} stroke="var(--bg)" strokeWidth={0.5 * unit} strokeLinejoin="round" className="cursor-pointer transition-[fill,fill-opacity] duration-150" />)}
            {/* Small countries get a dot, or nobody could touch them */}
            {Object.entries(map.dots).filter(([cc]) => { const b = map.map[cc]?.b; return !b || Math.max(b[2] - b[0], b[3] - b[1]) < 11 * unit || ['MV', 'SC', 'TO', 'WS', 'MH', 'FM', 'PW', 'KI', 'TV', 'NR', 'FJ', 'MU', 'KM', 'CV', 'ST'].includes(cc) }).map(([cc, [x, y]]) => (
              <g key={cc} {...on(cc)} className="cursor-pointer">
                <circle cx={x} cy={y} r={6.5 * unit} fill="transparent" />
                <circle cx={x} cy={y} r={(cc === 'LK' ? 3.6 : 2.3) * unit} fill={fill(cc)} stroke="var(--bg)" strokeWidth={0.7 * unit} />
              </g>
            ))}
          </>
        )}
      </svg>
      <div ref={tip} aria-hidden="true" className={`pointer-events-none absolute left-0 top-0 z-10 flex items-center gap-2 rounded-xl bg-ink px-3 py-2 font-semibold text-bg ${over && c ? '' : 'hidden'}`}>{c && <><Flag cc={c.cc} className="w-6" /><span translate="no">{c.cc === 'LK' ? tr('Sri Lanka') : nameOf(c)}</span></>}</div>
      <div className="mt-3 flex min-h-14 items-center justify-between gap-3" aria-live="polite">
        {c ? (
          <Link to={countryUrl(c.cc)} className="flex items-center gap-3 rounded-2xl bg-surface px-3 py-2 ring-1 ring-line hover:ring-brand">
            <Flag cc={c.cc} /><span><b className="block" translate="no">{c.cc === 'LK' ? tr('Sri Lanka') : nameOf(c)}</b><span className="block text-sm text-muted" translate="no">{c.cc === 'LK' ? tr('Our home: trips are here') : c.places.slice(0, 2).map((p) => p.name).join(', ')}</span></span><ArrowRight className="h-4 w-4" />
          </Link>
        ) : <p className="text-sm text-muted">Point at a country, or tap it.</p>}
      </div>
    </div>
  )
}

// A part of the same drawing with pins: one country, or one place
export function PinMap({ cc, pins = [], className = '', label }) {
  const map = useMap()
  if (!map) return <div className={`rounded-3xl bg-surface-2 ${className}`} />
  const spots = pins.length ? pins.map((p) => p.at(map)) : [map.dots[cc]]
  const [x0, x1] = [Math.min(...spots.map((s) => s[0])), Math.max(...spots.map((s) => s[0]))]
  const [y0, y1] = [Math.min(...spots.map((s) => s[1])), Math.max(...spots.map((s) => s[1]))]
  const b = map.map[cc]?.b
  // A whole country when it is one piece of land; else around its places
  const whole = b && b[2] - b[0] < 120
  const box = whole ? [Math.min(x0, b[0]), Math.min(y0, b[1]), Math.max(x1, b[2]), Math.max(y1, b[3])] : [x0, y0, x1, y1]
  const w = Math.max(26, (box[2] - box[0]) * 1.5, (box[3] - box[1]) * 2)
  const h = w * 0.72
  const [cx, cy] = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2]
  const u = w / 100
  return (
    <div className={`overflow-hidden rounded-3xl bg-surface-2 ${className}`}>
      <svg viewBox={`${cx - w / 2} ${cy - h / 2} ${w} ${h}`} preserveAspectRatio="xMidYMid slice" role="img" aria-label={label} className="h-full w-full">
        <path d={map.plain} fill="var(--line)" />
        {Object.entries(map.map).map(([k, { d }]) => <path key={k} d={d} fill="var(--brand-ui)" fillOpacity={k === cc ? 0.5 : 0.14} stroke="var(--bg)" strokeWidth={0.35 * u} strokeLinejoin="round" />)}
        {spots.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={1.9 * u} fill="var(--accent)" stroke="var(--bg)" strokeWidth={0.6 * u} />)}
      </svg>
    </div>
  )
}

// Large photos with their photographers
export function PhotoView({ photos, at, setAt, name }) {
  const box = useRef(null)
  useEffect(() => { if (at !== null && !box.current.open) box.current.showModal() }, [at])
  const go = (d) => setAt((i) => (i + d + photos.length) % photos.length)
  const p = at === null ? null : photos[at]
  return (
    <dialog ref={box} aria-label={`${name}, photos`} onClose={() => setAt(null)} onKeyDown={(e) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1) }} className="m-0 h-dvh max-h-none w-screen max-w-none bg-black p-0 text-white backdrop:bg-black" data-lenis-prevent>
      {p && (
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between p-4 font-semibold"><span><span translate="no">{name}</span> <span translate="no">{at + 1} / {photos.length}</span></span><button type="button" onClick={() => box.current.close()} className="grid h-11 w-11 place-items-center rounded-full bg-white/15 hover:bg-white/25"><X className="h-5 w-5" /><span className="sr-only">Close</span></button></div>
          <div className="relative min-h-0 flex-1"><img key={p.file} src={p.url} alt={p.caption || name} className="absolute inset-0 m-auto max-h-full max-w-full object-contain" /></div>
          <div className="flex flex-wrap items-end justify-between gap-4 p-4">
            <div className="max-w-2xl">{p.caption && <p translate="no" lang="en" className="mb-1">{p.caption}</p>}<Credit photo={p} className="!text-sm" /></div>
            {photos.length > 1 && <div className="flex gap-2"><button type="button" onClick={() => go(-1)} className="h-11 rounded-xl bg-white/15 px-4 font-semibold hover:bg-white/25">Back</button><button type="button" onClick={() => go(1)} className="h-11 rounded-xl bg-white/15 px-4 font-semibold hover:bg-white/25">Next</button></div>}
          </div>
        </div>
      )}
    </dialog>
  )
}
export const Chip = ({ on, children, ...rest }) => <button type="button" aria-pressed={on} className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 font-semibold ring-1 ring-inset transition ${on ? 'bg-brand text-on-brand ring-brand' : 'bg-surface ring-line hover:ring-brand'}`} {...rest}>{on && <Check className="h-4 w-4" />}{children}</button>
