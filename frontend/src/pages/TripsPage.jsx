import { useSearchParams } from 'react-router-dom'
import { Link } from 'react-router-dom'
import { Globe, Accessibility, ArrowRight, CalendarDays, CarFront, GraduationCap, PlaneLanding, Plus, Route, Search, ShieldCheck, X } from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import { btn } from '../components/ui'
import TripCard from '../components/TripCard'
import EmptyTrips from '../components/EmptyTrips'
import PageHero from '../components/PageHero'
import { tr } from '../i18n/runtime.js'
import { Chip } from '../components/Flag'
import { COUNTRY, nameOf } from '../lib/world'
import { useTrips } from '../hooks/useTrips'
import { useConfig } from '../config/useConfig'
import { NEXT_MONTHS } from '../lib/format'
import TripAlerts from '../components/TripAlerts'
import { TRIP_ACCESS } from '../lib/access'
import { useIsland } from '../lib/where'

const SORTS = {
  match: (a, b) => (b.match ?? -1) - (a.match ?? -1),
  soonest: (a, b) => (a.startDate || '9999').localeCompare(b.startDate || '9999'),
  newest: (a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')),
  cheapest: (a, b) => (a.price ?? Infinity) - (b.price ?? Infinity),
}

// What "women only" means on Yaluwo, in the list and on each trip
export function WomenNote({ hidden = false, className = '', children }) {
  return (
    <div className={`flex gap-4 rounded-3xl bg-brand-soft p-5 ${className}`}>
      <ShieldCheck className="h-6 w-6 shrink-0 text-brand" />
      <div>
        <p className="font-bold">Only women, and every ID is checked</p>
        <p className="mt-1 text-muted">The organiser and everyone who joins showed an ID and a selfie. The organiser still chooses who comes. The driver can be a man.</p>
        {hidden && <p className="mt-1 text-muted">Names and photos show after you log in as a woman with a checked ID.</p>}
        {children}
      </div>
    </div>
  )
}

export default function TripsPage() {
  const { user } = useAuth()
  const { trips, loading } = useTrips()
  const config = useConfig()
  const TAGS = config?.lists?.TRIP_TAG?.map((t) => t.label_en) ?? []
  const [params, setParams] = useSearchParams()
  const place = params.get('place') ?? ''
  const month = params.get('month') ?? ''
  const tag = params.get('tag') ?? ''
  const women = params.get('women') === '1'
  const access = params.get('access') ?? ''
  const campus = params.get('campus') === '1'
  const sort = params.get('sort') ?? 'soonest'
  const country = params.get('country') ?? ''
  const language = params.get('language') ?? ''
  const countries = [...new Set(trips.map((t) => t.country ?? 'LK'))]
  const spoken = [...new Set(trips.flatMap((t) => t.languages ?? []))].sort()

  const set = (key, value) => {
    const next = new URLSearchParams(params)
    value ? next.set(key, value) : next.delete(key)
    setParams(next, { replace: true })
  }

  const island = useIsland()
  const q = place.trim().toLowerCase()
  const results = trips
    .filter((t) => !q || t.title.toLowerCase().includes(q) || t.stops.some((s) => s.name.toLowerCase().includes(q)))
    .filter((t) => !month || t.startDate?.startsWith(month))
    .filter((t) => !tag || t.tags.includes(tag))
    .filter((t) => !women || t.womenOnly)
    .filter((t) => !access || t.access?.includes(access))
    .filter((t) => !campus || t.campus)
    .filter((t) => !country || (country === 'AWAY' ? (t.country ?? 'LK') !== 'LK' : (t.country ?? 'LK') === country))
    .filter((t) => !language || t.languages?.includes(language))
    .sort(SORTS[sort])

  const filtered = country || language || place || month || tag || women || access || campus

  return (
    <div className="pb-20">
      <PageHero photo="TR.cappadocia" title="Find a trip" text="Search by any place on the route, not just where it ends.">
      <div className="day grid gap-2 rounded-3xl bg-surface-2 p-2 md:grid-cols-[1.5fr_1fr_auto]">
        <label className="flex items-center gap-3 rounded-2xl bg-surface px-4">
          <Search className="h-5 w-5 text-muted" />
          <input aria-label="Place on the route" value={place} onChange={(e) => set('place', e.target.value)} placeholder={island ? 'Ella, Kandy, Mirissa…' : 'Kyoto, Cusco, Ella…'} className="h-12 w-full bg-transparent text-sm font-medium outline-none placeholder:text-muted" />
          {place && (
            <button onClick={() => set('place', '')} aria-label="Clear">
              <X className="h-4 w-4 text-muted" />
            </button>
          )}
        </label>
        <label className="flex items-center gap-3 rounded-2xl bg-surface px-4">
          <CalendarDays className="h-5 w-5 text-muted" />
          <select aria-label="Month" value={month} onChange={(e) => set('month', e.target.value)} className="h-12 w-full bg-transparent text-sm font-medium outline-none">
            <option value="">Any time</option>
            {NEXT_MONTHS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        <select aria-label="Order" value={sort} onChange={(e) => set('sort', e.target.value)} className="h-12 rounded-2xl bg-surface px-4 text-sm font-semibold outline-none">
          {trips.some((t) => t.match != null) && <option value="match">Best match first</option>}
          <option value="soonest">Soonest first</option>
          <option value="newest">Newest</option>
          <option value="cheapest">Cheapest</option>
        </select>
      </div>
      </PageHero>

      <div className="wrap">
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Country of the trip" className="flex flex-wrap gap-2">{[['', 'All trips'], ...(island ? [['LK', 'In Sri Lanka'], ['AWAY', 'Other countries']] : [])].map(([id, label]) => <Chip key={id} on={country === id} onClick={() => set('country', id)}>{label}</Chip>)}</div>
        {(countries.length > (island ? 2 : 1) || (country && !['LK', 'AWAY'].includes(country))) && <select aria-label="Country" value={COUNTRY[country] ? country : ''} onChange={(e) => set('country', e.target.value)} className="h-11 rounded-full bg-surface px-4 text-sm font-semibold ring-1 ring-inset ring-line" translate="no"><option value="">{tr('Choose a country')}</option>{[...new Set([...countries, country])].filter((c) => COUNTRY[c]).map((c) => <option key={c} value={c}>{nameOf(COUNTRY[c])}</option>)}</select>}
        {spoken.length > 0 && <select aria-label="Language of the group" value={language} onChange={(e) => set('language', e.target.value)} className="h-11 rounded-full bg-surface px-4 text-sm font-semibold ring-1 ring-inset ring-line"><option value="">Any language</option>{spoken.map((l) => <option key={l} value={l}>{l}</option>)}</select>}
        <Link to={`/trips/new${COUNTRY[country] ? `?country=${country}` : ''}`} className={`${btn.ghost} !py-2.5 md:ms-auto`}><Plus className="h-4 w-4" /> <span>Create a trip</span></Link>
      </div>
      {island && <div>
      <Link to="/airport-van" className="mt-4 flex items-center gap-3 rounded-3xl bg-brand-soft px-5 py-4 hover:underline"><PlaneLanding className="h-6 w-6 shrink-0 text-brand" /><span className="flex-1"><b>Share a van from the airport</b> <span className="text-muted">Find people who land when you do and go the same way.</span></span><ArrowRight className="h-5 w-5 shrink-0" /></Link>
      <Link to="/ready" className="mt-3 flex items-center gap-3 rounded-3xl bg-surface-2 px-5 py-4 hover:underline"><Route className="h-6 w-6 shrink-0 text-brand" /><span className="flex-1"><b>Ready-made trips</b> <span className="text-muted">Good routes. Choose a date and invite people.</span></span><ArrowRight className="h-5 w-5 shrink-0" /></Link>
      <Link to="/vans" className="mt-3 flex items-center gap-3 rounded-3xl bg-accent-soft px-5 py-4 hover:underline"><CarFront className="h-6 w-6 shrink-0 text-accent" /><span className="flex-1"><b>Empty vans going home</b> <span className="text-muted">The whole van for less, when a driver goes back alone.</span></span><ArrowRight className="h-5 w-5 shrink-0" /></Link>
      </div>}
      {!island && <Link to="/meet" className="mt-4 flex items-center gap-3 rounded-3xl bg-brand-soft px-5 py-4 hover:underline"><Globe className="h-6 w-6 shrink-0 text-brand" /><span className="flex-1"><b>Where can we meet?</b> <span className="text-muted">Friends in different countries find a fair place for everyone.</span></span><ArrowRight className="h-5 w-5 shrink-0 rtl:-scale-x-100" /></Link>}
      <div className="scrollbar-none mt-4 flex gap-2 overflow-x-auto pb-1">
        <button onClick={() => set('women', women ? '' : '1')} className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition ${women ? 'bg-ink text-bg' : 'bg-surface ring-1 ring-inset ring-line hover:bg-surface-2'}`}>
          <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4" /> <span>Women only</span></span>
        </button>
        {trips.some((t) => t.campus) && <button aria-pressed={campus} onClick={() => set('campus', campus ? '' : '1')} className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition ${campus ? 'bg-ink text-bg' : 'bg-surface ring-1 ring-inset ring-line hover:bg-surface-2'}`}><span className="inline-flex items-center gap-1.5"><GraduationCap className="h-4 w-4" /> <span>My university</span></span></button>}
        {TRIP_ACCESS.map(([k, label]) => (
          <button key={k} aria-pressed={access === k} onClick={() => set('access', access === k ? '' : k)} className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition ${access === k ? 'bg-ink text-bg' : 'bg-surface ring-1 ring-inset ring-line hover:bg-surface-2'}`}>
            <span className="inline-flex items-center gap-1.5"><Accessibility className="h-4 w-4" /> <span>{label}</span></span>
          </button>
        ))}
        {TAGS.map((t) => (
          <button key={t} onClick={() => set('tag', tag === t ? '' : t)} className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition ${tag === t ? 'bg-ink text-bg' : 'bg-surface ring-1 ring-inset ring-line hover:bg-surface-2'}`}>
            {t}
          </button>
        ))}
      </div>

      {women && (
        <WomenNote className="mt-5" hidden={results.some((t) => t.namesHidden)}>
          {(!user || user.gender === 'FEMALE') && (
            <p className="mt-4 flex flex-wrap gap-2">
              <Link to={user ? '/trips/new?women=1' : '/signup'} className={btn.primary}><Plus className="h-4 w-4" /> <span>Create a women-only trip</span></Link>
              {user && !user.verified && <Link to="/verify" className={btn.ghost}>Verify your ID</Link>}
            </p>
          )}
        </WomenNote>
      )}

      <TripAlerts place={place} month={month} tag={tag} women={women} access={access} />

      <h2 className="sr-only">Trips</h2>
      <p className="mt-8 text-sm font-semibold text-muted">
        {loading ? 'Loading…' : results.length === 1 ? '1 trip' : `${results.length} trips`}
        {filtered && results.length !== trips.length && (
          <button onClick={() => setParams({}, { replace: true })} className="ms-3 text-brand hover:underline">
            Clear filters
          </button>
        )}
      </p>

      <div className="mt-4">
        {!loading && results.length === 0 ? (
          trips.length === 0 ? (
            <EmptyTrips />
          ) : (
            <EmptyTrips title="No trips match" text="Try another place or month, or create this trip yourself." />
          )
        ) : (
          <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((t) => (
              <TripCard key={t.id} trip={t} />
            ))}
          </div>
        )}
      </div>
      </div>
    </div>
  )
}
