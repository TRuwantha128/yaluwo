import { readyTrip } from '../data/readyTrips'
import About from '../components/About'
import { tr } from '../i18n/runtime.js'
import { shorterOrder } from '../lib/optimise'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Car, Check, Clock, GraduationCap, ImagePlus, Loader2, Lock, Moon, Plane, Route, Sparkles, Trash2, X } from 'lucide-react'
import { TRIP_ACCESS } from '../lib/access'
import { dayAfter } from '../lib/rain'
import { useCampus } from '../components/Campus'
import { useGroups } from '../components/Groups'
import HolidayNote from '../components/HolidayNote'
import TalkPlan from '../components/TalkPlan'
import PlaceSearch from '../maps/PlaceSearch'
import RouteMap from '../maps/RouteMap'
import { btn } from '../components/ui'
import { Field, Notice, PageLoader, input, useAction } from '../components/form'
import { get, post, put, upload } from '../api/client'
import { useAuth } from '../auth/AuthProvider'
import { useConfig, settingOf } from '../config/useConfig'
import { compressImage } from '../lib/image'
import { ABROAD_DAYS } from '../lib/abroad'
import { useCountryPlaces } from '../lib/regions'
import { COUNTRIES, COUNTRY, nameOf } from '../lib/world'
import { Flag } from '../components/World'
import WorldPlaceSearch, { toStop } from '../maps/WorldPlaceSearch'
import { PLACE_BY_ID } from '../lib/places'
import { picksToStops, tripPicks, useTripPicks } from '../hooks/useTripPicks'
import { dateRange, rs, stopDates, totalNights, tripDays, nightsText } from '../lib/format'
import { DepositPanel } from './trip/TripMoney'
import { useMyCountry } from '../lib/where'

const QUICK = ['colombo', 'kandy', 'ella', 'sigiriya', 'mirissa', 'galle', 'arugam', 'nuwara']
const NAMES = [...COUNTRIES].sort((a, b) => nameOf(a).localeCompare(nameOf(b)))
const STEPS = ['Route', 'Details', 'Review']
const hm = (min) => `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`

function StopsEditor({ stops, setStops, route, error, country = null }) {
  const picks = useTripPicks()
  const { list } = useCountryPlaces(country)
  const [slow, setSlow] = useState('')
  const add = (place) => setStops((s) => [...s, { ...place, nights: s.length === 0 ? 0 : 1 }])
  const move = (i, dir) =>
    setStops((s) => {
      const next = [...s]
      ;[next[i], next[i + dir]] = [next[i + dir], next[i]]
      return next
    })
  const remove = (i) => setStops((s) => s.filter((_, n) => n !== i))
  const setNights = (i, nights) => setStops((s) => s.map((x, n) => (n === i ? { ...x, nights } : x)))
  const warnings = route?.warnings ?? []
  const shorter = country ? null : shorterOrder(stops)

  return (
    <div>
      {country ? <WorldPlaceSearch cc={country.cc} list={list} onSelect={add} placeholder={stops.length ? 'Add the next stop…' : 'Where do you go first?'} /> : <PlaceSearch onSelect={add} placeholder={stops.length ? 'Add the next stop…' : 'Where does the trip start?'} />}
      {shorter && (
        <button type="button" onClick={() => setStops(shorter.stops)} className="mt-4 flex w-full items-center gap-3 rounded-2xl bg-accent-soft px-4 py-3 text-start ring-1 ring-accent/30 hover:ring-accent">
          <Sparkles className="h-5 w-5 shrink-0 text-accent" />
          <span><b className="block">Use a shorter order</b><span className="text-sm">The same places, about {shorter.saved} km less driving.</span></span>
        </button>
      )}
      {country && (
        <div className="mt-4">
          <p className="text-sm font-semibold text-muted">Famous places</p>
          <div className="mt-2 flex flex-wrap gap-2">{list.filter((p) => !stops.some((s) => s.name === p.name)).slice(0, 14).map((p) => <button key={p.id} type="button" disabled={slow === p.id} onClick={() => { setSlow(p.id); toStop(p).then(add).catch(() => null).finally(() => setSlow('')) }} className="rounded-full bg-surface px-3 py-1.5 text-sm font-medium ring-1 ring-inset ring-line hover:ring-brand disabled:opacity-60"><span translate="no">+ {p.name}</span></button>)}</div>
          <Link to={`/world/${country.cc.toLowerCase()}#regions`} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline">Look at all regions with photos <ArrowRight className="h-4 w-4" /></Link>
        </div>
      )}
      {!country && stops.length === 0 && picks.length > 0 && (
        <button type="button" onClick={() => setStops(picksToStops(picks))} className="mt-4 flex w-full items-center gap-3 rounded-2xl bg-accent-soft px-4 py-3 text-start ring-1 ring-accent/30 transition hover:ring-accent">
          <Sparkles className="h-5 w-5 shrink-0 text-accent" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold">Use your {picks.length} selected {picks.length === 1 ? 'place' : 'places'}</span>
            <span className="block truncate text-xs text-muted">{picks.map((p) => p.name).join(' · ')}</span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0" />
        </button>
      )}
      {!country && stops.length === 0 && (
        <div className="mt-4">
          <p className="text-xs font-semibold text-muted">Popular places</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {QUICK.map((id) => {
              const p = PLACE_BY_ID[id]
              return (
                <button key={id} type="button" onClick={() => add({ name: p.name, lat: p.lat, lng: p.lng, placeId: null, placeRef: p.id, kind: p.kind })} className="rounded-full bg-surface px-3 py-1.5 text-sm font-medium ring-1 ring-inset ring-line hover:ring-brand">
                  + {p.name}
                </button>
              )
            })}
          </div>
          <Link to="/places" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline">
            Browse all 25 districts with photos <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}
      <ol className="mt-5">
        <AnimatePresence initial={false}>
          {stops.map((s, i) => {
            const leg = route?.legs?.[i]
            const warn = warnings.find((w) => w.leg === i)
            return (
              <motion.li key={`${s.name}-${i}`} layout initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 20 }}>
                <div className="flex items-center gap-3 rounded-2xl bg-surface p-3 ring-1 ring-line">
                  <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold bg-brand text-on-brand`}>{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{s.name}</p>
                    <p className="text-xs text-muted">{i === 0 ? 'Start' : i === stops.length - 1 ? 'Last stop' : `Stop ${i + 1}`}</p>
                  </div>
                  <label className="flex items-center gap-1.5 rounded-xl bg-surface-2 px-2.5 py-1.5 text-xs font-semibold">
                    <Moon className="h-3.5 w-3.5 text-muted" />
                    <select value={s.nights} onChange={(e) => setNights(i, Number(e.target.value))} className="bg-transparent outline-none" aria-label={`Nights in ${s.name}`}>
                      {Array.from({ length: 11 }, (_, n) => <option key={n} value={n}>{nightsText(n)}</option>)}
                    </select>
                  </label>
                  <div className="flex">
                    <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-surface-2 disabled:opacity-30" aria-label="Move up"><ArrowUp className="h-4 w-4" /></button>
                    <button type="button" disabled={i === stops.length - 1} onClick={() => move(i, 1)} className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-surface-2 disabled:opacity-30" aria-label="Move down"><ArrowDown className="h-4 w-4" /></button>
                    <button type="button" onClick={() => remove(i)} className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-danger" aria-label={`Remove ${s.name}`}><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
                {leg && i < stops.length - 1 && (
                  <div className={`ms-7 flex items-center gap-2 border-s-2 border-dotted py-2 ps-6 text-xs ${warn ? 'border-accent text-accent' : 'border-line text-muted'}`}>
                    {country ? <Route className="h-3.5 w-3.5" /> : <Car className="h-3.5 w-3.5" />} {leg.km} km{country ? '' : ` · ${hm(leg.minutes)}${leg.source === 'ESTIMATE' ? tr(' (estimate)') : ''}`}
                    {warn && <span className="flex items-center gap-1 font-semibold"><AlertTriangle className="h-3.5 w-3.5" /> {warn.text}</span>}
                  </div>
                )}
                {(!leg || i === stops.length - 1) && <div className="h-2" />}
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ol>
      {error && <p className="mt-3 text-sm font-medium text-danger">{error}</p>}
    </div>
  )
}

// Live summary: total km, drive time, days, and the suggested transport price per vehicle type
function RouteSummary({ stops, route, seats, away }) {
  if (!stops.length) return null
  return (
    <div className="rounded-3xl bg-surface p-5 ring-1 ring-line">
      <p className="flex items-center gap-2 text-sm font-bold"><Route className="h-4 w-4 text-brand" /> Trip summary</p>
      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <span><b>{route?.totalKm ?? '…'}</b> km</span>
        {!away && <span><Clock className="me-1 inline h-3.5 w-3.5" /><b>{route ? hm(route.totalMinutes) : '…'}</b> driving</span>}
        <span><b>{tripDays(stops)}</b> days · <b>{totalNights(stops)}</b> nights</span>
      </div>
      {away && <p className="mt-3 text-sm text-muted">You travel with trains, buses, taxis or flights of that country. Yaluwo has no vans there.</p>}
      {!away && route?.source === 'ESTIMATE' && <p className="mt-2 text-xs text-muted">Distances are estimates in local mode. With a Google Maps server key they come from Google Routes.</p>}
      {route?.prices?.length > 0 && (
        <div className="mt-4 space-y-1.5">
          <p className="text-xs font-semibold text-muted">Transport, suggested price for {seats} people</p>
          {route.prices.map((p) => (
            <div key={p.type} className="flex items-center justify-between rounded-xl bg-surface-2 px-3 py-2 text-sm">
              <span className="font-semibold">{p.name} <span className="font-normal text-muted">· up to {p.maxPassengers}</span></span>
              <span><b>{rs(p.total)}</b> <span className="text-muted">· {rs(p.perPersonWithFee)} each</span></span>
            </div>
          ))}
          <p className="pt-1 text-xs text-muted">Drivers set their own price within 70–130% of this. Each share includes Yaluwo's booking fee.</p>
        </div>
      )}
    </div>
  )
}

export default function CreateTrip() {
  const { code } = useParams()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { user } = useAuth()
  const config = useConfig()
  const [campus] = useCampus()
  const groups = useGroups()
  const fromPicks = params.get('from') === 'picks'
  const mine = useMyCountry()
  const [cc, setCc] = useState(() => { const x = params.get('country')?.toUpperCase(); if (x || code || params.size) return COUNTRY[x] ? x : 'LK'; return COUNTRY[mine] ? mine : 'LK' })
  const country = COUNTRY[cc] ?? null // null: Sri Lanka
  const [loaded, setLoaded] = useState(!code)
  const [step, setStep] = useState(0)
  const [stops, setStops] = useState(() => {
    if (code) return []
    if (fromPicks) return picksToStops(tripPicks.get())
    const p = !params.get('country') && PLACE_BY_ID[params.get('place')]
    return p ? [{ name: p.name, lat: p.lat, lng: p.lng, placeId: null, placeRef: p.id, kind: p.kind, nights: 0 }] : []
  })
  const [route, setRoute] = useState(null)
  const [form, setForm] = useState({ title: '', startDate: '', seats: 4, genderRule: 'MIXED', flexible: false, childrenWelcome: false, tags: [], access: [], private: false, campusOnly: false, circle: params.get('group') ?? '', vehiclePref: '', description: '' })
  // "Create a women-only trip" on the trips page
  useEffect(() => {
    if (params.get('women') === '1' && user?.gender === 'FEMALE') setForm((f) => ({ ...f, genderRule: 'WOMEN' }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [cover, setCover] = useState(null)
  const [savedCode, setSavedCode] = useState(code ?? null)
  const [needs, setNeeds] = useState(null)
  const [errors, setErrors] = useState({})
  const a = useAction()

  const minDays = settingOf(config, 'trips.min_days_ahead', 5)
  const minGroup = settingOf(config, 'trips.min_group', 2)
  const maxGroup = settingOf(config, 'trips.max_group', 30)
  const lead = country ? Math.max(minDays, ABROAD_DAYS) : minDays
  const earliest = new Date(Date.now() + lead * 86400000).toISOString().slice(0, 10)

  // Editing a draft
  useEffect(() => {
    if (!code) return
    get(`/trips/${code}`).then(({ trip }) => {
      setCc(trip.country ?? 'LK')
      setStops(trip.stops.map((s) => ({ ...s, placeId: s.placeId ?? null })))
      setForm({ title: trip.title, startDate: trip.startDate ?? '', seats: trip.seats, genderRule: trip.genderRule, flexible: trip.flexible, childrenWelcome: trip.childrenWelcome, tags: trip.tags, access: trip.access ?? [], private: Boolean(trip.private), campusOnly: Boolean(trip.campus), circle: trip.circle?.code ?? '', vehiclePref: trip.vehicle ?? '', description: trip.description ?? '' })
      setLoaded(true)
    })
  }, [code])

  // "Make a group trip here" on the page of a place in the world
  const wanted = useCountryPlaces(!code && params.get('country') && params.get('place') ? country : null)
  const placed = useRef(false)
  useEffect(() => {
    const p = !placed.current && wanted.list.find((x) => x.id === params.get('place'))
    if (!p) return
    placed.current = true
    toStop(p).then((s) => setStops((old) => (old.length ? old : [{ ...s, nights: 2 }]))).catch(() => null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted.list])
  // "Copy this trip" on a story page: the same places, nights and times, with a new date and new people
  const [copied, setCopied] = useState(null)
  const story = !code && params.get('story')
  useEffect(() => {
    if (!story || !/^[\w-]{6,60}$/.test(story)) return
    get(`/story/${story}`).then((s) => {
      if (s.country && s.country !== 'LK' && !COUNTRY[s.country]) return
      setCc(s.country ?? 'LK')
      setStops(s.stops.map((x) => ({ ...x, placeId: null })))
      setForm((f) => ({ ...f, title: s.title }))
      setCopied({ title: s.title, plan: s.plan })
    }).catch(() => setCopied({ failed: true }))
  }, [story])
  // A ready-made trip: the same, from our own list
  useEffect(() => {
    const r = !code && !story && readyTrip(params.get('ready'))
    if (!r) return
    setStops(r.stops.map(([id, nights]) => { const p = PLACE_BY_ID[id]; return { name: p.name, lat: p.lat, lng: p.lng, placeId: null, placeRef: p.id, kind: p.kind, nights } }))
    setForm((f) => ({ ...f, title: tr(r.title) }))
    setCopied({ title: tr(r.title) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const choose = (next) => { if (next === cc) return; setCopied(null); setCc(next); setCc(next); setStops([]); setRoute(null); setForm((f) => ({ ...f, title: '' })) }

  // Every change redraws the route and updates km, time and price
  useEffect(() => {
    if (!stops.length) {
      setRoute(null)
      return
    }
    const t = setTimeout(() => {
      post('/routes/compute', { country: cc, stops, seats: Number(form.seats) || 2, flexible: form.flexible }).then(setRoute).catch(() => setRoute(null))
    }, 300)
    return () => clearTimeout(t)
  }, [stops, form.seats, form.flexible, cc])

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }))
  const toggleTag = (t) => setForm((f) => ({ ...f, tags: f.tags.includes(t) ? f.tags.filter((x) => x !== t) : [...f.tags, t] }))

  // What was said fills the form; everything can still be changed by hand
  const usePlan = (p) => {
    setStops(p.stops.map(({ see: _see, ...s }) => s))
    setForm((f) => ({
      ...f, seats: p.people ? Math.min(maxGroup, Math.max(minGroup, p.people)) : f.seats, startDate: p.startDate ?? f.startDate, childrenWelcome: p.children || f.childrenWelcome,
      genderRule: p.womenOnly && user.gender === 'FEMALE' ? 'WOMEN' : f.genderRule, tags: [...new Set([...f.tags, ...tags.filter((t) => p.interests.includes(t))])],
    }))
    setErrors({})
    setTimeout(() => document.getElementById('route')?.scrollIntoView({ block: 'start' }), 60)
  }

  useEffect(() => { if (step) window.scrollTo({ top: 0 }) }, [step])

  const validate = () => {
    const e = {}
    if (step === 0 && stops.length === 0) e.stops = 'Add at least one place to the route.'
    if (step === 1) {
      if (!form.title.trim()) e.title = 'Give your trip a name.'
      if (!form.startDate) e.startDate = 'Choose a start date.'
      else if (form.startDate < earliest) e.startDate = `Start at least ${lead} days from today.`
      if (!(form.seats >= minGroup && form.seats <= maxGroup)) e.seats = `Between ${minGroup} and ${maxGroup} people.`
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const next = () => {
    if (!validate()) return
    if (step === 0 && !form.title) setForm((f) => ({ ...f, title: stops.length === 1 ? `${stops[0].name} getaway` : `${stops[0].name} to ${stops.at(-1).name}` }))
    setStep((s) => s + 1)
  }

  const payload = () => ({
    ...form, country: cc, ...(country && { vehiclePref: null, flexible: false }), seats: Number(form.seats), vehiclePref: country ? null : form.vehiclePref || null, startDate: form.startDate || null,
    stops: stops.map((s) => ({ name: s.name, lat: s.lat, lng: s.lng, nights: Number(s.nights), placeId: s.placeId ?? null, placeRef: s.placeRef ?? null })),
  })

  const save = async () => {
    let c = savedCode
    if (c) await put(`/trips/${c}`, payload())
    else {
      c = (await post('/trips', payload())).code
      setSavedCode(c)
      if (copied?.plan) await put(`/trips/${c}/day-plan`, copied.plan).catch(() => null)
    }
    if (cover) await upload(`/trips/${c}/cover`, { cover })
    return c
  }

  const saveDraft = () => a.run(async () => navigate(`/trips/${await save()}`))

  const publish = () =>
    a.run(async () => {
      const c = await save()
      const r = await post(`/trips/${c}/submit`)
      if (r.status === 'DRAFT') {
        setNeeds({ ...r.needs, code: c })
        return
      }
      if (fromPicks) tripPicks.clear()
      navigate(`/trips/${c}${r.status === 'UNDER_REVIEW' ? '?review=1' : '?published=1'}`)
    })

  if (!loaded) return <PageLoader />
  const tags = config?.lists?.TRIP_TAG?.map((t) => t.label_en) ?? []
  const vehicles = route?.prices ?? []
  const chosen = vehicles.find((v) => v.type === form.vehiclePref) ?? vehicles[0]

  return (
    <div className="wrap pb-10 pt-28">
      <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{code ? 'Edit your trip' : 'Create a trip'}</h1>
      <p className="mt-2 text-muted">Plan the route, set the details, and publish it for others to join. Saved as a draft until you publish.</p>

      {copied && (copied.failed ? <Notice tone="warning" className="mt-5">This story is closed, so its trip cannot be copied. You can still make your own.</Notice>
        : <Notice tone="success" className="mt-5"><span>Copied from</span> <b translate="no">{copied.title}</b>. <span>Change what you like, then choose your date.</span></Notice>)}

      <ol className="mt-8 flex max-w-xl items-center gap-2">
        {STEPS.map((s, i) => (
          <li key={s} className="flex min-w-0 flex-1 items-center gap-2">
            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold transition ${i < step ? 'bg-success text-white' : i === step ? 'bg-brand text-on-brand' : 'bg-surface text-muted ring-1 ring-line'}`}>{i < step ? <Check className="h-4 w-4" /> : i + 1}</span>
            <span className={`truncate text-sm font-semibold ${i === step ? 'shrink-0' : 'text-muted'}`}>{s}</span>
            {i < STEPS.length - 1 && <span className={`h-0.5 flex-1 rounded-full ${i < step ? 'bg-success' : 'bg-line'}`} />}
          </li>
        ))}
      </ol>

      {needs && (
        <div className="mt-8 space-y-4 rounded-3xl bg-accent-soft p-6 ring-1 ring-accent/30">
          <h2 className="text-xl font-bold tracking-tight">Almost there: your first trip is checked by Yaluwo</h2>
          <p className="text-sm">Because your ID isn't verified yet, the admin checks you and the trip together (within 24 hours).</p>
          {needs.verification && <Link to="/verify" className={btn.primary}>1. Verify your ID</Link>}
          {needs.deposit && <DepositPanel code={needs.code} amount={needs.depositAmount} onPaid={publish} />}
          {!needs.verification && !needs.deposit && <button onClick={publish} className={btn.accent}>Send for review</button>}
        </div>
      )}

      <div className="mt-8">
        {step === 0 && (
          <fieldset className="mb-10">
            <legend className="text-xl font-bold">Which country?</legend>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <button type="button" aria-pressed={!country} onClick={() => choose('LK')} className={`flex items-start gap-4 rounded-3xl p-5 text-start ring-1 ${!country ? 'bg-brand-soft ring-2 ring-brand' : 'bg-surface ring-line hover:ring-brand'}`}><Flag cc="LK" className="mt-1 w-10" /><span><b className="block text-lg">Sri Lanka</b><span className="text-muted">With our vans, checked drivers, guides and one shared payment.</span></span></button>
              <div className={`rounded-3xl p-5 ring-1 ${mine === 'LK' ? '' : 'order-first'} ${country ? 'bg-brand-soft ring-2 ring-brand' : 'bg-surface ring-line'}`}>
                <label className="flex items-start gap-4"><Plane className="mt-1 h-7 w-7 shrink-0 text-brand" /><span className="min-w-0 flex-1"><b className="block text-lg">Another country</b><span className="block text-muted">The group chooses flights together and plans the days. Everyone pays their own airline and hotel.</span><select value={country ? cc : ''} onChange={(e) => choose(e.target.value || 'LK')} className={`${input} mt-3`} aria-label="Country" translate="no"><option value="">{tr('Choose a country')}</option>{NAMES.map((x) => <option key={x.cc} value={x.cc}>{nameOf(x)}</option>)}</select></span></label>
              </div>
            </div>
            {country && !user.verified && <Notice tone="warning" className="mt-4">A trip to another country needs your checked ID before you publish. <Link to="/verify" className="font-semibold underline">Verify your ID</Link></Notice>}
          </fieldset>
        )}
        {step === 0 && !code && !country && <TalkPlan earliest={earliest} maxGroup={maxGroup} onUse={usePlan} />}
        {step === 0 && (
          <div id="route" className="scroll-mt-28 grid gap-8 lg:grid-cols-[1fr_1.1fr]">
            <div>
              <h2 className="text-xl font-bold">Where are you going?</h2>
              <p className="mb-5 mt-1 text-sm text-muted">{country ? 'Add the places in the order you visit them, and the nights in each. Start with the first place after the airport.' : "Add the places in the order you'll visit them. Drive times come from the real road route."}</p>
              <StopsEditor stops={stops} setStops={setStops} route={route} error={errors.stops} country={country} />
            </div>
            <div className="space-y-4 lg:sticky lg:top-28 lg:self-start">
              <RouteMap stops={stops} className="h-[320px] rounded-3xl ring-1 ring-line lg:h-[400px]" />
              <RouteSummary stops={stops} route={route} seats={Number(form.seats) || 4} away={Boolean(country)} />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="grid max-w-3xl gap-5 sm:grid-cols-2">
            <Field label="Trip name" error={errors.title} className="sm:col-span-2">
              <input value={form.title} onChange={set('title')} maxLength={70} className={input} placeholder={country ? 'Temples and food' : 'Hill country by train'} />
            </Field>
            <Field label="Start date" error={errors.startDate} hint={form.startDate ? `Ends ${dateRange(form.startDate, stops).split('–').at(-1).trim()}` : `${lead}+ days from today`}>
              <input type="date" min={earliest} value={form.startDate} onChange={set('startDate')} className={input} />
            </Field>
            {country && <p className="rounded-2xl bg-brand-soft px-4 py-3 text-sm sm:order-last sm:col-span-2">This is the first day in the other country. Most people leave home the day before. You choose the flights after you publish, and the trip starts only after everyone has landed.</p>}
            {!country && form.startDate && <HolidayNote from={form.startDate} to={dayAfter(form.startDate, totalNights(stops))} stops={stops} className="sm:order-last sm:col-span-2" />}
            <Field label="Group size" hint="including you" error={errors.seats}>
              <input type="number" min={minGroup} max={maxGroup} value={form.seats} onChange={set('seats')} className={input} />
            </Field>
            <Field label="Who can join">
              <select value={form.genderRule} onChange={set('genderRule')} className={input}>
                <option value="MIXED">Everyone</option>
                {user.gender === 'FEMALE' && <option value="WOMEN">Women only</option>}
                {user.gender === 'MALE' && <option value="MEN">Men only</option>}
              </select>
            </Field>
            {form.genderRule === 'WOMEN' && <p className="rounded-2xl bg-brand-soft px-4 py-3 text-sm sm:order-last sm:col-span-2">Only women whose ID was checked can join. Other visitors do not see names or photos.</p>}
            <label className={`flex items-center justify-between gap-4 rounded-2xl px-4 py-3 ring-1 sm:col-span-2 ${form.private ? 'bg-brand-soft ring-brand/30' : 'bg-surface ring-line'}`}>
              <span><span className="flex items-center gap-2 font-semibold"><Lock className="h-4 w-4" /> <span>Private trip</span></span><span className="text-sm text-muted">For your batch, office or family. It is not on the Trip Board. You send a link, and only people with the link can see it.</span></span>
              <input type="checkbox" checked={form.private} onChange={set('private')} className="h-5 w-5 shrink-0 accent-[var(--brand-ui)]" />
            </label>
            {groups?.length > 0 && <Field label="Only for one of my groups" error={errors.circle} className="sm:col-span-2"><select value={groups.some((g) => g.code === form.circle) ? form.circle : ''} onChange={(e) => setForm((f) => ({ ...f, circle: e.target.value, ...(e.target.value && { campusOnly: false }) }))} className={input}><option value="">No, this trip is not for a group</option>{groups.map((g) => <option key={g.code} value={g.code} translate="no">{g.name}</option>)}</select></Field>}
            {form.circle ? null : campus?.mine && !campus.mine.expired ? (
              <label className={`flex items-center justify-between gap-4 rounded-2xl px-4 py-3 ring-1 sm:col-span-2 ${form.campusOnly ? 'bg-brand-soft ring-brand/30' : 'bg-surface ring-line'}`}>
                <span><span className="flex items-center gap-2 font-semibold"><GraduationCap className="h-4 w-4" /> <span>Only my university</span></span><span className="text-sm text-muted">{campus.mine.name}</span></span>
                <input type="checkbox" checked={form.campusOnly} onChange={set('campusOnly')} className="h-5 w-5 shrink-0 accent-[var(--brand-ui)]" />
              </label>
            ) : campus && <p className="text-sm text-muted sm:col-span-2"><GraduationCap className="me-1.5 inline h-4 w-4" /><span>Are you a student?</span> <Link to="/me/profile#campus" className="font-semibold text-brand underline underline-offset-4">Make trips only for your university</Link></p>}
            {errors.campusOnly && <p className="text-sm font-medium text-danger sm:col-span-2">{errors.campusOnly}</p>}
            {!country && <><Field label="Vehicle you'd like">
              <select value={form.vehiclePref} onChange={set('vehiclePref')} className={input}>
                <option value="">Cheapest that fits</option>
                {vehicles.map((v) => <option key={v.type} value={v.type}>{v.name}</option>)}
              </select>
            </Field>
            <label className="flex items-center justify-between gap-4 rounded-2xl bg-surface px-4 py-3 ring-1 ring-line">
              <span><span className="block text-sm font-semibold">Flexible route</span><span className="text-xs text-muted">Daily driver rate; stays with free cancellation only</span></span>
              <input type="checkbox" checked={form.flexible} onChange={set('flexible')} className="h-5 w-5 accent-[var(--brand-ui)]" />
            </label></>}
            <label className="flex items-center justify-between gap-4 rounded-2xl bg-surface px-4 py-3 ring-1 ring-line">
              <span><span className="block text-sm font-semibold">Children welcome</span><span className="text-xs text-muted">As dependants of a member</span></span>
              <input type="checkbox" checked={form.childrenWelcome} onChange={set('childrenWelcome')} className="h-5 w-5 accent-[var(--brand-ui)]" />
            </label>
            <div className="sm:col-span-2">
              <span className="text-sm font-semibold">Trip style</span>
              <div className="mt-2 flex flex-wrap gap-2">
                {tags.map((t) => (
                  <button key={t} type="button" onClick={() => toggleTag(t)} className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${form.tags.includes(t) ? 'bg-brand text-on-brand' : 'bg-surface ring-1 ring-line hover:ring-brand'}`}>{t}</button>
                ))}
              </div>
            </div>
            <fieldset className="sm:col-span-2">
              <legend className="text-sm font-semibold">Made for everyone</legend>
              <p className="text-sm text-muted">Choose only what you can really promise. People plan with it.</p>
              <div className="mt-2 flex flex-wrap gap-2">{TRIP_ACCESS.map(([k, label]) => { const on = form.access.includes(k); return <button key={k} type="button" aria-pressed={on} onClick={() => setForm((f) => ({ ...f, access: on ? f.access.filter((x) => x !== k) : [...f.access, k] }))} className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${on ? 'bg-brand text-on-brand' : 'bg-surface ring-1 ring-line hover:ring-brand'}`}>{label}</button> })}</div>
            </fieldset>
            <Field label="About this trip" hint="no phone numbers or links" className="sm:col-span-2" error={a.fields.description}>
              <textarea value={form.description} onChange={set('description')} rows={4} maxLength={1000} className={`${input} h-auto py-3`} placeholder="What's the plan? What kind of people are you looking for?" />
            </Field>
            <div className="sm:col-span-2">
              <span className="text-sm font-semibold">Cover photo</span>
              {cover ? (
                <div className="relative mt-1.5 aspect-[16/7] overflow-hidden rounded-2xl">
                  <img src={URL.createObjectURL(cover)} alt="Trip cover" className="h-full w-full object-cover" />
                  <button type="button" onClick={() => setCover(null)} className="absolute end-3 top-3 flex items-center gap-1 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white"><X className="h-3.5 w-3.5" /> Remove</button>
                </div>
              ) : (
                <label className="mt-1.5 flex aspect-[16/7] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line bg-surface text-sm text-muted transition hover:border-brand hover:text-brand">
                  <ImagePlus className="h-6 w-6" />
                  <span className="font-semibold">Add a cover photo (optional)</span>
                  <input type="file" accept="image/*" className="hidden" onChange={async (e) => {
                    const f = e.target.files?.[0]
                    if (!f) return
                    const data = await compressImage(f)
                    const blob = await (await fetch(data)).blob()
                    setCover(new File([blob], 'cover.jpg', { type: 'image/jpeg' }))
                  }} />
                </label>
              )}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
            <div className="rounded-3xl bg-surface p-6 ring-1 ring-line">
              <h2 className="text-xl font-bold">{form.title}</h2>
              <p className="mt-1 text-sm text-muted">{dateRange(form.startDate, stops)} · {tripDays(stops)} days · {form.seats} people · {form.genderRule === 'MIXED' ? 'Everyone' : form.genderRule === 'WOMEN' ? 'Women only' : 'Men only'}{form.flexible ? ' · Flexible route' : ''}</p>
              <ol className="mt-6 space-y-3">
                {stops.map((s, i) => (
                  <li key={i} className="flex items-center gap-3 text-sm">
                    <span className="grid h-7 w-7 place-items-center rounded-full bg-brand-soft text-xs font-bold text-brand">{i + 1}</span>
                    <span className="font-semibold">{s.name}</span>
                    <span className="text-muted">{stopDates(form.startDate, stops)[i]}{s.nights > 0 && ` · ${tr(nightsText(s.nights))}`}</span>
                  </li>
                ))}
              </ol>
              {form.description && <p className="mt-6 whitespace-pre-wrap border-t border-line pt-6 text-sm">{form.description}</p>}
            </div>
            <div className="space-y-4">
              {country && <div className="rounded-3xl bg-brand-soft p-6 ring-1 ring-brand/20"><p className="flex items-center gap-3 text-lg font-bold"><Flag cc={cc} /> <span translate="no">{nameOf(country)}</span></p><ol className="mt-3 list-decimal space-y-1.5 ps-5"><li>People ask to join, and you choose.</li><li>You lock the group. Everyone takes the same flight, or adds their own.</li><li>When everyone has a ticket, the trip is confirmed.</li></ol><p className="mt-3 text-sm text-muted">Yaluwo takes no money for this trip.</p></div>}
              {!country && chosen && (
                <div className="rounded-3xl bg-brand-soft p-6 ring-1 ring-brand/20">
                  <p className="text-sm font-semibold text-brand">Estimated cost per person</p>
                  <p className="mt-1 text-4xl font-bold tracking-tight">{rs(chosen.perPersonWithFee)}</p><About rs={chosen.perPersonWithFee} />
                  <p className="mt-1 text-sm text-muted">{chosen.name} for {route.totalKm} km, shared by {form.seats}, with the booking fee. Stays and food are extra.</p>
                </div>
              )}
              <Notice>
                {user.verified && form.private ? 'Your ID is verified, so the trip opens as soon as you publish. Then you get the link for your group.' : user.verified ? 'Your ID is verified, so the trip goes live on the Trip Board as soon as you publish.' : "Your first trip is checked by Yaluwo: you'll verify your ID and pay a small refundable listing deposit."}
              </Notice>
            </div>
          </div>
        )}
      </div>

      {a.error && <Notice tone="danger" className="mt-6">{a.error}</Notice>}

      <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6">
        <button type="button" onClick={() => (step === 0 ? navigate(-1) : setStep((s) => s - 1))} className={btn.ghost}>
          <ArrowLeft className="h-4 w-4" /> {step === 0 ? 'Cancel' : 'Back'}
        </button>
        <div className="flex gap-2">
          {step > 0 && (
            <button type="button" onClick={saveDraft} disabled={a.busy} className={btn.ghost}>Save draft</button>
          )}
          {step < 2 ? (
            <button type="button" onClick={next} className={btn.primary}>Continue <ArrowRight className="h-4 w-4" /></button>
          ) : (
            <button type="button" onClick={publish} disabled={a.busy} className={btn.accent}>
              {a.busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Check className="h-5 w-5" />} Publish trip
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
