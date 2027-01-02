import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BadgeCheck, CalendarDays, CarFront, Handshake, Landmark, MapPin, Plus, ScanFace, Search } from 'lucide-react'
import { SectionTitle, btn } from '../ui'
import TripCard from '../TripCard'
import { NEXT_MONTHS } from '../../lib/format'
import { countryName, everyCountry } from '../../lib/globe'
import { PLACE_BY_ID } from '../../lib/places'
import { settingOf, useConfig } from '../../config/useConfig'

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

export function OpenTrips({ trips, loading, error }) {
  return (
    <section className="wrap py-20 md:py-28">
      <div className="grid items-end gap-8 lg:grid-cols-[1fr_1.1fr]">
        <SectionTitle title="Join a group that is already going" />
        <TripSearch />
      </div>
      <div className="mt-12">
        {error ? (
          <p className="rounded-3xl bg-surface p-6 text-muted ring-1 ring-line">Trips can't be loaded right now. {error}</p>
        ) : !loading && trips.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-5 rounded-3xl bg-surface-2 p-6 sm:p-8">
            <div><h3 className="text-2xl font-bold">No open trips yet</h3><p className="mt-1 text-muted">Be the first: choose a country, make a group trip and invite people.</p></div>
            <Link to="/trips/new" className={btn.primary}><Plus className="h-4 w-4" /> <span>Create a trip</span></Link>
          </div>
        ) : (
          <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {trips.slice(0, 6).map((t) => <TripCard key={t.id} trip={t} />)}
          </div>
        )}
      </div>
      {trips.length > 6 && <Link to="/trips" className={`${btn.ghost} mt-10`}>See all {trips.length} trips</Link>}
    </section>
  )
}

// ---------- How a trip works, for someone who has never used Yaluwo ----------
export function HowItWorks() {
  const steps = [
    { title: 'Choose a country and your places', text: 'Add the places in order, and the nights in each. You see the distance and the days straight away.' },
    { title: 'Fill the seats', text: 'Publish the trip. Travellers who like the route ask to join, and you choose. Everyone has passed an ID and live selfie check.' },
    { title: 'Agree how you travel', text: 'In Sri Lanka you book one of our checked drivers. In every other country the group agrees on the same flight and hotel, and takes the trains and buses there.' },
    { title: 'Pay only your share', text: 'In Sri Lanka everyone pays their share to Yaluwo. In other countries everyone buys their own ticket, and Yaluwo counts who owes whom for dinners and taxis.' },
  ]
  return (
    <section id="how" className="scroll-mt-20 py-20 md:py-28">
      <div className="wrap grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-20">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <SectionTitle title="How a trip works" text="From an idea to the road, in four steps." />
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/signup" className={btn.primary}>Create a free account</Link>
            <Link to="/trips/new" className={btn.ghost}>Create a trip</Link>
          </div>
        </div>
        <ol className="divide-y divide-line border-y border-line">
          {steps.map((s, i) => (
            <li key={s.title} className="grid grid-cols-[2.5rem_1fr] gap-4 py-7 sm:grid-cols-[4rem_1fr]">
              <span className="text-3xl font-bold leading-none text-brand">{i + 1}</span>
              <div><h3 className="text-xl font-bold">{s.title}</h3><p className="mt-2 max-w-[56ch] leading-relaxed text-muted">{s.text}</p></div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

// ---------- The country where Yaluwo has its own vans and drivers ----------
export function OwnVans() {
  const photo = PLACE_BY_ID['nine-arch'].photos[0]
  return (
    <section id="own-vans" className="wrap scroll-mt-20">
      <div className="grid overflow-hidden rounded-4xl bg-brand-soft lg:grid-cols-2">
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

// ---------- What Yaluwo never skips ----------
export function Promises() {
  const config = useConfig()
  const items = [
    { Icon: ScanFace, title: 'A real person behind every seat', text: `Joining, hosting and driving need an ID and a live selfie taken in the app. Your face is compared with your ID photo, and our team looks at every check that is not certain.` },
    { Icon: Landmark, title: 'Your money waits with Yaluwo', text: `When you book one of our drivers, you pay Yaluwo, not a stranger. Drivers are paid ${settingOf(config, 'money.payout_ready_hours', 24)} hours after the trip ends, once nobody has opened a dispute.` },
    { Icon: Handshake, title: 'Nothing is booked until it is accepted', text: `A driver must accept your request within ${settingOf(config, 'partners.reply_hours', 24)} hours. If someone drops out, the seat reopens and every share is worked out again.` },
  ]
  return (
    <section id="safety" className="wrap scroll-mt-20 py-20 md:py-28">
      <SectionTitle title="Three things Yaluwo never skips" />
      <div className="mt-10 grid gap-10 md:grid-cols-3 md:gap-8">
        {items.map(({ Icon, title, text }) => (
          <div key={title}>
            <Icon className="h-9 w-9 text-brand" strokeWidth={1.6} />
            <h3 className="mt-4 text-xl font-bold">{title}</h3>
            <p className="mt-2 leading-relaxed text-muted">{text}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

// ---------- For drivers ----------
export function ForDrivers() {
  const config = useConfig()
  const commission = settingOf(config, 'fees.commission_pct', null)
  return (
    <section id="partners" className="scroll-mt-20 bg-brand-soft py-20 md:py-28">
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
