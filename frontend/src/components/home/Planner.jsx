import About from '../About'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowDown, ArrowUp, Clock, List, Map as MapIcon, MapPin, Minus, Plus, Route, Trash2, Users, X, Wand2 } from 'lucide-react'
import LiveMap from '../../maps/Map'
import PlaceSearch from '../../maps/PlaceSearch'
import { useRoadRoute } from '../../maps/useRoadRoute'
import { routeLine } from '../../lib/polyline'
import { DISTRICT_BY_ID, FEATURED, KIND_LABELS, PLACE_BY_ID, PLACES, placeUrl } from '../../lib/places'
import { PickButton } from '../places'
import { pickKey, picksToStops, tripPicks, useTripPicks } from '../../hooks/useTripPicks'
import { settingOf, useConfig } from '../../config/useConfig'
import { rs, tripDays, nightsText } from '../../lib/format'
import { btn } from '../ui'
import { input } from '../form'
import { DayList } from '../DayPlan'
import { buildDays } from '../../lib/dayplan'
import { shorterOrder } from '../../lib/optimise'
import { understand } from '../../helper/understand'
import { planRoute } from '../../helper/planner'

// The home page is the product: a real map of Sri Lanka and a route you can build on it
// before signing up. Stops are the same "picks" the destination pages use, so a place
// chosen anywhere on the site is already on this route.
const STARTERS = [
  { title: 'Hill country', stops: ['kandy', 'nuwara', 'ella'] },
  { title: 'South coast', stops: ['galle', 'unawatuna', 'mirissa', 'tangalle'] },
  { title: 'Ancient cities', stops: ['dambulla', 'sigiriya', 'polonnaruwa'] },
]
// Best known places first: when photos would overlap on the map, these keep theirs
const BEST = [...FEATURED.map((p) => p?.id), 'ella', 'kandy', 'anuradhapura', 'colombo', 'nuwara', 'jaffna-fort', 'wilpattu', 'polonnaruwa', 'pasikudah', 'baobab', 'koneswaram']
const rank = (p) => (BEST.includes(p.id) ? BEST.indexOf(p.id) : 99)
const PLACES_SHOWN = [...PLACES].sort((a, b) => a.name.localeCompare(b.name))
const PINS = PLACES.filter((p) => p.photos?.[0]).sort((a, b) => rank(a) - rank(b)).map((p) => ({ id: p.id, name: p.name, lat: p.lat, lng: p.lng, photo: p.photos[0].sm }))
const hm = (min) => (min < 60 ? `${min} min` : min % 60 ? `${Math.floor(min / 60)} h ${`${min % 60} min`}` : `${min / 60} h`)

// "5 days, hills and one beach" becomes a route, from Yaluwo's own places
function Describe({ onPlan }) {
  const [text, setText] = useState('')
  const [note, setNote] = useState('')
  const submit = (e) => {
    e.preventDefault()
    const u = understand(text)
    if (!u.days && !u.interests.length && !u.places.length && !u.coast) return setNote('Say how many days you have, or what you like: hills, beach, temples, safari.')
    const plan = planRoute(u)
    onPlan(plan)
    setNote(`${plan.days} days from ${plan.stops[0].place.name}. Change anything below.`)
  }
  return (
    <form onSubmit={submit}>
      <label className="block font-semibold" htmlFor="describe">Describe the trip and get a route</label>
      <div className="mt-2 flex gap-2">
        <input id="describe" value={text} onChange={(e) => setText(e.target.value)} placeholder="5 days, hills and one beach" maxLength={300} className={`${input} flex-1`} />
        <button disabled={text.trim().length < 3} className={`${btn.primary} !px-4 !py-2`}>Draw it</button>
      </div>
      {note && <p className="mt-2 text-sm text-muted" role="status">{note}</p>}
    </form>
  )
}

function PlaceCard({ place, onClose }) {
  const picks = useTripPicks()
  const on = picks.some((x) => x.key === pickKey(place))
  const photo = place.photos?.[0]
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }} className="pointer-events-auto relative flex w-full max-w-lg gap-4 rounded-3xl bg-surface p-3 shadow-[0_16px_40px_-12px_rgba(11,43,54,0.5)] ring-1 ring-line">
      {photo && <img src={photo.sm} alt="" className="hidden h-auto w-32 shrink-0 rounded-2xl object-cover sm:block" />}
      <div className="min-w-0 flex-1 py-1 pr-9">
        <p className="text-lg font-bold leading-snug">{place.name}</p>
        <p className="text-sm text-muted">{DISTRICT_BY_ID[place.district].name}</p>
        <p className="mt-1 line-clamp-2 text-sm">{place.about}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button onClick={() => tripPicks.toggle(place)} className={`${on ? btn.ghost : btn.primary} !px-4 !py-2 text-sm`}>{on ? 'Remove from route' : <><Plus className="h-4 w-4" /> <span>Add to route</span></>}</button>
          <Link to={placeUrl(place)} className={`${btn.ghost} !px-4 !py-2 text-sm`}>Details</Link>
        </div>
      </div>
      <button onClick={onClose} className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-surface-2 hover:bg-line" aria-label="Close"><X className="h-4 w-4" /></button>
    </motion.div>
  )
}

export default function Planner() {
  const navigate = useNavigate()
  const config = useConfig()
  const picks = useTripPicks()
  const [seats, setSeats] = useState(4)
  const [open, setOpen] = useState(null) // the place whose card is showing
  const [kind, setKind] = useState('all')
  const [asList, setAsList] = useState(false)
  const stops = useMemo(() => picksToStops(picks), [picks])
  const { route, loading, error } = useRoadRoute(stops, { seats })
  const line = useMemo(() => (stops.length > 1 ? routeLine(route, stops) : null), [route, stops])
  const shorter = useMemo(() => shorterOrder(picks), [picks])
  const [before, setBefore] = useState(null)
  const best = route?.prices?.[0]
  const maxGroup = settingOf(config, 'trips.max_group', 30)

  const usePlan = (plan) => {
    tripPicks.set(plan.stops.map((s) => ({ ...s.place, nights: s.nights })))
  }

  const shown = kind === 'all' ? PLACES_SHOWN : PLACES_SHOWN.filter((p) => p.kind === kind)
  const pins = useMemo(() => PINS.filter((p) => kind === 'all' || PLACE_BY_ID[p.id].kind === kind), [kind])

  return (
    <section id="plan" className="mt-16 scroll-mt-[var(--nav)] bg-surface-2 py-10 md:mt-24 md:py-14">
      <div className="wrap">
        <h2 className="text-[clamp(1.75rem,3.2vw,2.6rem)]">Draw your route</h2>
        <p className="mt-2 max-w-2xl text-lg text-muted">See the real road distance and what each friend would pay.</p>

        <div className="mt-7 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
          {/* The map has its own space: nothing covers the island */}
          <div className="lg:sticky lg:top-[calc(var(--nav)+1rem)] lg:col-start-2 lg:row-start-1">
            <div className="flex items-center gap-3">
              <div role="group" aria-label="Show on the map" className="scrollbar-none flex min-w-0 flex-1 gap-2 overflow-x-auto py-0.5">
                {[['all', 'All places'], ...Object.entries(KIND_LABELS)].map(([k, label]) => <button key={k} aria-pressed={kind === k} onClick={() => { setKind(k); setOpen(null) }} className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${kind === k ? 'bg-ink text-bg' : 'bg-surface ring-1 ring-inset ring-line hover:bg-bg'}`}>{label}</button>)}
              </div>
              <button onClick={() => setAsList(!asList)} className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-surface px-4 py-2 text-sm font-semibold ring-1 ring-inset ring-line hover:bg-bg">{asList ? <><MapIcon className="h-4 w-4" /> <span>Map</span></> : <><List className="h-4 w-4" /> <span>List</span></>}</button>
            </div>
            <div className="relative mt-3 h-[min(68svh,34rem)] min-h-[22rem] overflow-hidden rounded-3xl bg-surface lg:h-[clamp(24rem,calc(100svh-var(--nav)-6rem),48rem)]">
              {asList ? (
                <ul className="h-full divide-y divide-line overflow-y-auto px-4" data-lenis-prevent aria-label="Places">
                  {shown.map((p) => (
                    <li key={p.id} className="flex items-center gap-4 py-3">
                      <span className="h-14 w-16 shrink-0 overflow-hidden rounded-2xl bg-surface-2">{p.photos[0] && <img src={p.photos[0].sm} alt="" loading="lazy" className="h-full w-full object-cover" />}</span>
                      <span className="min-w-0 flex-1"><Link to={placeUrl(p)} className="block font-semibold hover:underline">{p.name}</Link><span className="text-sm text-muted">{DISTRICT_BY_ID[p.district].name}</span></span>
                      <PickButton place={p} size="sm" className="ring-1 ring-inset ring-line" />
                    </li>
                  ))}
                </ul>
              ) : (
                <>
                  <LiveMap stops={stops} line={line} places={pins} picked={picks.map((p) => p.id).filter(Boolean)} onPlaceClick={(p) => setOpen(PLACE_BY_ID[p.id])} intro label="Map of Sri Lanka. The List button shows the same places as a list." padding={{ top: 52, bottom: 40, left: 40, right: 60 }} className="h-full" />
                  <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex justify-center">
                    <AnimatePresence>{open && <PlaceCard key={open.id} place={open} onClose={() => setOpen(null)} />}</AnimatePresence>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="rounded-3xl bg-surface p-5 sm:p-6 lg:col-start-1 lg:row-start-1">
          <div className="space-y-5">
            <Describe onPlan={usePlan} />

            <PlaceSearch onSelect={(p) => tripPicks.add(p)} placeholder={stops.length ? 'Add the next stop' : 'Where does the trip start?'} />

            {stops.length === 0 ? (
              <div>
                <p className="text-sm font-semibold">Or start from a route people love</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {STARTERS.map((r) => (
                    <button key={r.title} onClick={() => tripPicks.set(r.stops.map((id) => PLACE_BY_ID[id]).filter(Boolean))} className="rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-inset ring-line hover:bg-surface-2">{r.title}</button>
                  ))}
                </div>
                <p className="mt-4 flex items-start gap-2 text-sm text-muted"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" /> Every photo on the map is a place. Tap one to see it and add it. The dots become photos when you zoom in.</p>
              </div>
            ) : (
              <ol className="space-y-1">
                {picks.map((p, i) => {
                  const leg = route?.legs?.[i - 1]
                  return (
                    <li key={p.key}>
                      {i > 0 && <p className="ml-[13px] border-l-2 border-dotted border-line py-1 pl-6 text-xs text-muted">{leg ? `${Math.round(leg.km)} km, ${hm(leg.minutes)}` : loading ? 'Finding the road' : ''}</p>}
                      <div className="flex items-center gap-3">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-on-brand">{i + 1}</span>
                        <span className="min-w-0 flex-1 truncate font-semibold">{p.name}</span>
                        {i > 0 && (
                          <span className="flex items-center gap-1 text-sm" title="Nights here">
                            <button onClick={() => tripPicks.setNights(p.key, (p.nights ?? 1) - 1)} className="grid h-7 w-7 place-items-center rounded-lg hover:bg-surface-2" aria-label={`One night fewer in ${p.name}`}><Minus className="h-3.5 w-3.5" /></button>
                            <span className="w-14 text-center">{nightsText(p.nights ?? 1)}</span>
                            <button onClick={() => tripPicks.setNights(p.key, (p.nights ?? 1) + 1)} className="grid h-7 w-7 place-items-center rounded-lg hover:bg-surface-2" aria-label={`One more night in ${p.name}`}><Plus className="h-3.5 w-3.5" /></button>
                          </span>
                        )}
                        <span className="flex text-muted">
                          {i > 0 && <button onClick={() => tripPicks.move(i, -1)} className="grid h-7 w-6 place-items-center hover:text-ink" aria-label={`Move ${p.name} earlier`}><ArrowUp className="h-3.5 w-3.5" /></button>}
                          {i < picks.length - 1 && <button onClick={() => tripPicks.move(i, 1)} className="grid h-7 w-6 place-items-center hover:text-ink" aria-label={`Move ${p.name} later`}><ArrowDown className="h-3.5 w-3.5" /></button>}
                          <button onClick={() => tripPicks.remove(p.key)} className="grid h-7 w-6 place-items-center hover:text-danger" aria-label={`Remove ${p.name}`}><Trash2 className="h-3.5 w-3.5" /></button>
                        </span>
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}

            {shorter && (
              <button onClick={() => { setBefore(picks); tripPicks.reorder(shorter.stops.map((p) => p.key)) }} className="flex w-full items-center gap-3 rounded-2xl bg-accent-soft px-4 py-3 text-left ring-1 ring-accent/30 hover:ring-accent">
                <Wand2 className="h-5 w-5 shrink-0 text-accent" />
                <span><b className="block">Use a shorter order</b><span className="text-sm">The same places, about {shorter.saved} km less driving.</span></span>
              </button>
            )}
            {before && !shorter && before.length === picks.length && <p className="text-sm text-muted">Shorter order used. <button onClick={() => { tripPicks.reorder(before.map((p) => p.key)); setBefore(null) }} className="font-semibold text-brand hover:underline">Undo</button></p>}

            {stops.length === 1 && <p className="rounded-2xl bg-surface-2 px-4 py-3 text-sm text-muted">Add one more stop to see the road, the distance and the price.</p>}

            {stops.length > 1 && (
              <div className="rounded-3xl bg-brand-soft p-5">
                {error ? (
                  <p className="text-sm text-muted">The route can't be worked out right now. {error}</p>
                ) : (
                  <>
                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
                      <span className="inline-flex items-center gap-1.5"><Route className="h-4 w-4 text-brand" /> <b className="text-ink">{route ? Math.round(route.totalKm) : '…'}</b> km</span>
                      <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4 text-brand" /> <b className="text-ink">{route ? hm(route.totalMinutes) : '…'}</b> driving</span>
                      <span><b className="text-ink">{tripDays(stops)}</b> days</span>
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-2 text-sm font-semibold"><Users className="h-4 w-4 text-brand" /> People</span>
                      <span className="flex items-center gap-1 rounded-xl bg-surface p-1">
                        <button onClick={() => setSeats(Math.max(2, seats - 1))} disabled={seats <= 2} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-surface-2 disabled:opacity-30" aria-label="Fewer people"><Minus className="h-4 w-4" /></button>
                        <span className="w-8 text-center font-semibold" aria-live="polite">{seats}</span>
                        <button onClick={() => setSeats(Math.min(maxGroup, seats + 1))} disabled={seats >= maxGroup} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-surface-2 disabled:opacity-30" aria-label="More people"><Plus className="h-4 w-4" /></button>
                      </span>
                    </div>
                    {best ? (
                      <div className="mt-4 border-t border-ink/15 pt-4">
                        <p className="text-sm text-muted">Each person pays about</p>
                        <p className="text-4xl font-semibold tracking-[-0.04em] text-brand" aria-live="polite">{rs(Math.round(best.perPersonWithFee))}</p><About rs={best.perPersonWithFee} />
                        <p className="mt-1 text-sm text-muted">{best.name} for the whole route, {rs(Math.round(best.total))} split {seats} ways, booking fee included.</p>
                      </div>
                    ) : route ? (
                      <p className="mt-4 text-sm text-muted">No vehicle on the rate card takes {seats} people. Try a smaller group.</p>
                    ) : null}
                    {route && <p className="mt-3 text-xs text-muted">{route.source === 'GOOGLE' ? 'Distance from Google Maps.' : route.source === 'OSM' ? 'Road distance from OpenStreetMap. Drive times are estimates.' : 'Distance is a straight-line estimate: the road service did not answer.'} Drivers may offer {settingOf(config, 'rates.band_min_pct', 70)}% to {settingOf(config, 'rates.band_max_pct', 130)}% of the suggested price.</p>}
                  </>
                )}
              </div>
            )}

            {stops.length > 1 && route && (
              <details className="rounded-3xl bg-surface-2 p-5">
                <summary className="cursor-pointer font-semibold">See it day by day</summary>
                <div className="mt-4"><DayList days={buildDays({ stops, legs: route.legs })} /></div>
              </details>
            )}

            {stops.length > 1 && (
              <div className="flex gap-2">
                <button onClick={() => navigate('/trips/new?from=picks')} className={`${btn.accent} flex-1`}>Create this trip</button>
                <button onClick={() => tripPicks.clear()} className={`${btn.ghost} !px-4`}>Clear</button>
              </div>
            )}
            <p className="text-sm text-muted">Know what you can spend? <Link to="/budget" className="font-semibold text-brand underline-offset-4 hover:underline">Plan for a budget</Link></p>
            <p className="-mt-3 text-sm text-muted">Rather join one? <Link to="/trips" className="font-semibold text-brand underline-offset-4 hover:underline">See the trips that are open</Link></p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
