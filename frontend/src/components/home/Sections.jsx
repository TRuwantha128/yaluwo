import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BadgeCheck, CalendarDays, CarFront, MapPin, Plus, Search } from 'lucide-react'
import { btn } from '../ui'
import InstallButton from '../InstallButton'
import { TourButton } from '../Tour'
import { TryDemo } from '../../demo/Demo'
import TripCard from '../TripCard'
import { NEXT_MONTHS } from '../../lib/format'
import { countryName, everyCountry, placeAt } from '../../lib/globe'
import { useSeen, useWiki } from '../../lib/wiki'
import { Credit, WorldPhoto } from '../WorldPhoto'
import { PLACE_BY_ID } from '../../lib/places'
import { settingOf, useConfig } from '../../config/useConfig'

const NONE = []
// ---------- Open trips, with the search that used to sit in the hero ----------
function TripSearch() {
  const navigate = useNavigate()
  const [country, setCountry] = useState('')
  const list = useMemo(everyCountry, [])
  const [month, setMonth] = useState('')
  const submit = (e) => {
    e.preventDefault()
    const params = new URLSearchParams()
    if (country) params.set('country', country)
    if (month) params.set('month', month)
    navigate(`/trips?${params}`)
  }
  const field = 'w-full appearance-none bg-transparent font-semibold outline-none'
  return (
    <form onSubmit={submit} className="grid gap-1 rounded-3xl bg-surface p-2 ring-1 ring-line sm:grid-cols-[1.4fr_1fr_auto]">
      <label className="flex items-center gap-3 rounded-2xl px-4 py-2.5 hover:bg-surface-2">
        <MapPin className="h-5 w-5 shrink-0 text-brand" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-xs font-medium text-muted">Where to</span>
          <select value={country} onChange={(e) => setCountry(e.target.value)} className={field}>
            <option value="">Any country</option>
            {list.map((c) => <option key={c.cc} value={c.cc} translate="no">{countryName(c)}</option>)}
          </select>
        </span>
      </label>
      <label className="flex items-center gap-3 rounded-2xl px-4 py-2.5 hover:bg-surface-2">
        <CalendarDays className="h-5 w-5 shrink-0 text-brand" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-xs font-medium text-muted">When</span>
          <select value={month} onChange={(e) => setMonth(e.target.value)} className={field}>
            <option value="">Any time</option>
            {NEXT_MONTHS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </span>
      </label>
      <button type="submit" className={`${btn.primary} !py-3.5`}><Search className="h-5 w-5" /> Find trips</button>
    </form>
  )
}

const white = 'inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 font-semibold text-night hover:bg-[#eef2f4]'
const NEXT = [placeAt('TR.cappadocia')]
export function OpenTrips({ trips, loading, error }) {
  const [ref, seen] = useSeen('600px')
  const { data } = useWiki(seen ? NEXT : NONE)
  const photo = data?.[NEXT[0].title]?.photo
  return (
    <section ref={ref} className="wrap py-20 md:py-28">
      <div className="grid items-end gap-8 lg:grid-cols-[1fr_1.1fr]">
        <h2 className="max-w-[14ch] text-[clamp(2.1rem,4.4vw,3.6rem)]">Join a group that is already going</h2>
        <TripSearch />
      </div>
      <div className="mt-12">
        {error ? (
          <p className="rounded-3xl bg-surface p-6 text-muted ring-1 ring-line">Trips can't be loaded right now. {error}</p>
        ) : !loading && trips.length === 0 ? (
          <div className="sky sky-wait relative isolate flex min-h-80 flex-col justify-end overflow-hidden rounded-4xl p-6 md:min-h-[26rem] md:p-10">
            {photo && <span className="absolute inset-0 -z-10"><WorldPhoto photo={photo} banner /></span>}
            <span aria-hidden="true" className="photo-shade absolute inset-0 -z-10" />
            <h3 className="text-3xl font-bold tracking-tight md:text-5xl">No open trips yet</h3><p className="mt-2 max-w-[46ch] text-lg">Be the first: choose a country, make a group trip and invite people.</p>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4"><Link to="/trips/new" className={white}><Plus className="h-4 w-4" /> <span>Create a trip</span></Link>{photo && <Credit photo={photo} className="truncate text-white" />}</div>
          </div>
        ) : (
          <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {trips.slice(0, 6).map((t) => <TripCard key={t.id} trip={t} />)}
            {!loading && trips.length % 3 > 0 && trips.length < 6 && (
              <div className={`sky sky-wait relative isolate flex min-h-72 flex-col justify-end overflow-hidden rounded-3xl p-6 md:p-8 ${trips.length % 3 === 1 ? 'lg:col-span-2' : ''}`}>
                {photo && <span className="absolute inset-0 -z-10"><WorldPhoto photo={photo} large /></span>}
                <span aria-hidden="true" className="photo-shade absolute inset-0 -z-10" />
                <h3 className="max-w-[18ch] text-3xl font-bold tracking-tight md:text-4xl">Your trip could be the next one here</h3>
                <p className="mt-2 max-w-[46ch]">Choose a country and a date. It is free, and you decide who comes.</p>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-4"><Link to="/trips/new" className={white}><Plus className="h-4 w-4" /> <span>Create a trip</span></Link>{photo && <Credit photo={photo} className="truncate text-white" />}</div>
              </div>
            )}
          </div>
        )}
      </div>
      {trips.length > 6 && <Link to="/trips" className={`${btn.ghost} mt-10`}>See all {trips.length} trips</Link>}
    </section>
  )
}

// ---------- The country where Yaluwo has its own vans and drivers ----------
export function OwnVans() {
  const photo = PLACE_BY_ID['nine-arch'].photos[0]
  return (
    <section id="own-vans" className="wrap scroll-mt-20">
      <div className="grid overflow-hidden rounded-4xl bg-surface-2 lg:grid-cols-2">
        <img src={photo.src} alt="" loading="lazy" className="h-64 w-full object-cover lg:h-full" />
        <div className="p-6 sm:p-10 lg:py-14">
          <CarFront className="h-9 w-9 text-brand" strokeWidth={1.6} />
          <h2 className="mt-4 text-[clamp(1.75rem,3.2vw,2.6rem)]">Sri Lanka has Yaluwo vans</h2>
          <p className="mt-3 max-w-xl text-lg leading-relaxed">We start with our own drivers, guides, rooms and shared payment in one country. Tell us which country should be next.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/places" className={btn.primary}>Look at Sri Lanka</Link>
            <Link to="/places#plan" className={btn.ghost}>Plan a route on the map</Link>
            <Link to="/world#vote" className={btn.ghost}>Vote for your country</Link>
          </div>
        </div>
      </div>
    </section>
  )
}

// ---------- For drivers ----------
export function ForDrivers() {
  const config = useConfig()
  const commission = settingOf(config, 'fees.commission_pct', null)
  return (
    <section id="partners" className="scroll-mt-20 bg-surface-2 py-20 md:py-28">
      <div className="wrap grid items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <h2 className="text-[clamp(1.75rem,3.2vw,2.6rem)]">Drive with Yaluwo and earn on the way home too</h2>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted">For drivers in Sri Lanka. Register your vehicle once, then send offers on trips near you. The group has already paid Yaluwo before you start the engine.</p>
          <Link to="/signup?role=DRIVER" className={`${btn.primary} mt-8`}>Drive with Yaluwo</Link>
        </div>
        <ul className="divide-y divide-line rounded-3xl bg-surface">
          {[
            ['Payment is certain', 'The whole group pays before the trip is confirmed.'],
            ['Your price, inside a fair range', `Offer ${settingOf(config, 'rates.band_min_pct', 70)}% to ${settingOf(config, 'rates.band_max_pct', 130)}% of the suggested price for each route.`],
            commission != null && ['One clear commission', `${commission}% of the booking, shown before you send an offer. Nothing else is taken.`],
            ['A badge worth earning', `Keep an average above ${settingOf(config, 'quality.badge_min_avg', 4.5)} over ${settingOf(config, 'quality.badge_min_reviews', 5)} reviews to become a Trusted Driver.`],
          ].filter(Boolean).map(([title, text]) => (
            <li key={title} className="flex gap-4 p-6">
              <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
              <div><p className="font-bold">{title}</p><p className="mt-1 text-muted">{text}</p></div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

// ---------- The last question of the page, on a wide photo ----------
const LAST = [placeAt('PE.machu-picchu')]
export function Closing() {
  const [ref, seen] = useSeen('600px')
  const { data } = useWiki(seen ? LAST : NONE)
  const photo = data?.[LAST[0].title]?.photo
  return (
    <section ref={ref} className="wrap">
      <div className="sky sky-wait relative isolate flex min-h-[30rem] flex-col items-center justify-center overflow-hidden rounded-4xl px-6 py-16 text-center md:min-h-[38rem]">
        {photo && <span className="absolute inset-0 -z-10"><WorldPhoto photo={photo} banner /></span>}
        <span aria-hidden="true" className="absolute inset-0 -z-10 bg-black/45" />
        <h2 className="max-w-[12ch] text-[clamp(2.6rem,7vw,6rem)] !leading-[1]">Who are you taking with you?</h2>
        <div className="mt-9 flex flex-wrap justify-center gap-3"><Link to="/trips/new" className="inline-flex items-center gap-2 rounded-2xl bg-white px-7 py-4 text-lg font-semibold text-night hover:bg-[#eef2f4]"><Plus className="h-5 w-5" /> <span>Create a trip</span></Link><Link to="/trips" className="inline-flex items-center rounded-2xl bg-black/45 px-7 py-4 text-lg font-semibold text-white ring-1 ring-inset ring-white/60 hover:bg-black/70">Find trips</Link></div>
        {photo && <Credit photo={photo} className="absolute bottom-4 start-5 max-w-[90%] truncate text-white" />}
      </div>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3"><TryDemo /> <TourButton /> <InstallButton /></div>
    </section>
  )
}
