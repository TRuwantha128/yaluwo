import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BadgeCheck, CalendarDays, Handshake, Landmark, MapPin, ScanFace, Search } from 'lucide-react'
import { SectionTitle, btn } from '../ui'
import TripCard from '../TripCard'
import EmptyTrips from '../EmptyTrips'
import { NEXT_MONTHS } from '../../lib/format'
import { PLACES } from '../../lib/places'
import { settingOf, useConfig } from '../../config/useConfig'

const SORTED_PLACES = [...PLACES].sort((a, b) => a.name.localeCompare(b.name))

// ---------- Open trips, with the search that used to sit in the hero ----------
function TripSearch() {
  const navigate = useNavigate()
  const [place, setPlace] = useState('')
  const [month, setMonth] = useState('')
  const submit = (e) => {
    e.preventDefault()
    const params = new URLSearchParams()
    if (place) params.set('place', place)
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
          <select value={place} onChange={(e) => setPlace(e.target.value)} className={field}>
            <option value="">Anywhere in Sri Lanka</option>
            {SORTED_PLACES.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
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
          <EmptyTrips />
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
  const config = useConfig()
  const steps = [
    { title: 'Draw your route', text: 'Add the places and the nights on the map. The road distance and a fair price appear straight away.' },
    { title: 'Fill the seats', text: 'Publish the trip. Travellers who like the route ask to join, and you choose. Everyone has passed an ID and live selfie check.' },
    { title: 'Book a driver', text: `Registered drivers send offers for your exact route, within ${settingOf(config, 'rates.band_min_pct', 70)}% to ${settingOf(config, 'rates.band_max_pct', 130)}% of the suggested price. Nothing is booked until you accept.` },
    { title: 'Pay only your share', text: `Each person pays their own share to Yaluwo. The driver is paid ${settingOf(config, 'money.payout_ready_hours', 24)} hours after the trip ends.` },
  ]
  return (
    <section id="how" className="scroll-mt-20 bg-surface-2 py-20 md:py-28">
      <div className="wrap grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-20">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <SectionTitle title="How a trip works" text="From an idea to the road, in four steps." />
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/signup" className={btn.primary}>Create a free account</Link>
            <Link to="/#plan" className={btn.ghost}>Start with the map</Link>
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

// ---------- What Yaluwo never skips ----------
export function Promises() {
  const config = useConfig()
  const items = [
    { Icon: ScanFace, title: 'A real person behind every seat', text: `Joining, hosting and driving need an ID and a live selfie taken in the app. Your face is compared with your ID photo, and our team looks at every check that is not certain.` },
    { Icon: Landmark, title: 'Your money waits with Yaluwo', text: `You pay Yaluwo, not a stranger. Drivers are paid ${settingOf(config, 'money.payout_ready_hours', 24)} hours after the trip ends, once nobody has opened a dispute.` },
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
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted">Register your vehicle once, then send offers on trips near you. The group has already paid Yaluwo before you start the engine.</p>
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
