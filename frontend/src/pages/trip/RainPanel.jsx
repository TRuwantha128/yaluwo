import { useEffect, useMemo, useState } from 'react'
import { CloudLightning, CloudRain, MapPinned, Vote } from 'lucide-react'
import { post, put } from '../../api/client'
import { Notice, useAction } from '../../components/form'
import { btn } from '../../components/ui'
import { DEFAULT_PLAN, buildDays } from '../../lib/dayplan'
import { googleMapsLink } from '../../lib/places'
import { FORECAST_DAYS, dayAfter, getForecast, rainDays } from '../../lib/rain'
import { INDOOR_KIND } from '../../data/indoor'
import { formatDate } from '../../i18n/dates.js'
import { tr, tt } from '../../i18n/runtime.js'
import { Section } from './TripPanels'

const OVER = ['COMPLETED', 'CLOSED', 'CANCELLED', 'DRAFT']
const today = () => new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 10)

function RainyDay({ d, trip, organiser, reload }) {
  const a = useAction()
  const [asked, setAsked] = useState(false)
  const Icon = d.level === 'storm' ? CloudLightning : CloudRain
  const ask = () => a.run(async () => {
    const short = (s) => (s.length > 78 ? `${s.slice(0, 77)}…` : s)
    await post(`/trips/${trip.code}/polls`, {
      question: short(tt('Rain on day {0} in {1}. What do we do?', [d.n, d.stop.name])).slice(0, 160),
      options: [...d.ideas.slice(0, 2).map((p) => short(tr(p.name))), tr('Keep the plan and take rain jackets')],
      hours: 24,
    })
    setAsked(true)
    window.dispatchEvent(new Event('yaluwo:polls'))
  })
  const plan = { ...DEFAULT_PLAN, ...trip.dayPlan }
  const chosen = plan.dry?.[d.n]
  const use = (name) => a.run(async () => {
    const dry = { ...plan.dry }
    if (name) dry[d.n] = name
    else delete dry[d.n]
    await put(`/trips/${trip.code}/day-plan`, { ...plan, dry })
    await reload()
  })
  return (
    <li className="rounded-2xl bg-surface-2 p-4">
      <div className="flex items-start gap-3">
        <Icon className={`mt-0.5 h-6 w-6 shrink-0 ${d.level === 'storm' ? 'text-danger' : 'text-brand'}`} />
        <div className="min-w-0 flex-1">
          <p className="font-bold">Day {d.n}, {d.stop.name}</p>
          <p className="text-sm text-muted">{formatDate(d.date, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <p className="mt-1 text-sm">{Math.round(d.chance)}% chance of rain, about {Math.round(d.mm)} mm</p>
        </div>
      </div>
      {d.level === 'storm' && <p className="mt-3 rounded-2xl bg-accent-soft px-4 py-3 text-sm font-medium">Heavy rain or storms. Do not hike, swim at waterfalls or take a boat on this day. In the hills, look at the landslide warnings of the <a href="https://www.dmc.gov.lk" target="_blank" rel="noreferrer" className="underline">Disaster Management Centre</a> or call 117.</p>}
      {chosen && <p className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-brand-soft px-4 py-3 text-sm font-semibold"><span>In the plan: {chosen}</span>{organiser && <button disabled={a.busy} onClick={() => use(null)} className="text-brand hover:underline">Back to the first plan</button>}</p>}
      {d.outside.length > 0 && <p className="mt-3 text-sm">Outside in your plan: {d.outside.map((p) => tr(p.name)).join(', ')}</p>}
      {d.ideas.length > 0 ? (
        <>
          <p className="mt-3 text-sm font-semibold">Dry ideas close by</p>
          <ul className="mt-1 divide-y divide-line">{d.ideas.map((p) => (
            <li key={p.name} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <span className="min-w-0"><b className="block">{p.name}</b><span className="text-sm text-muted">{tr(INDOOR_KIND[p.what])}, {tr(`${Math.max(1, Math.round(p.km))} km away`)}</span></span>
              <span className="flex gap-2">
                <a href={googleMapsLink(p)} target="_blank" rel="noreferrer" aria-label={`${tr(p.name)}, Google Maps`} className="grid h-10 w-10 place-items-center rounded-full ring-1 ring-inset ring-line hover:bg-surface"><MapPinned className="h-4 w-4" /></a>
                {organiser && p.name !== chosen && <button disabled={a.busy} onClick={() => use(p.name)} className={`${btn.ghost} !px-3.5 !py-2 text-sm`}>Put in the plan</button>}
              </span>
            </li>
          ))}</ul>
        </>
      ) : <p className="mt-3 text-sm text-muted">We know no indoor place close by. Ask your driver, or start early: in many places the rain comes after lunch.</p>}
      {organiser && d.ideas.length > 0 && (asked ? <p className="mt-3 text-sm font-semibold text-success">The group is voting. <a href="#polls" className="underline">See the votes</a></p> : <button disabled={a.busy} onClick={ask} className={`${btn.primary} mt-3`}><Vote className="h-4 w-4" /> <span>Ask the group</span></button>)}
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
    </li>
  )
}

// Looks at the forecast for every day of the trip and offers a dry plan for the wet ones
export default function RainPanel({ trip, reload }) {
  const organiser = trip.viewer.role === 'ORGANISER'
  const [forecast, setForecast] = useState(null)
  const [failed, setFailed] = useState(false)
  const now = today()
  const waiting = !trip.startDate || trip.startDate > dayAfter(now, FORECAST_DAYS - 1)
  const show = trip.startDate && !OVER.includes(trip.status) && trip.endDate >= now
  useEffect(() => {
    if (!show || waiting) return
    let on = true
    setFailed(false)
    getForecast(trip.stops).then((f) => on && setForecast(f)).catch(() => on && setFailed(true))
    return () => { on = false }
  }, [trip.code, trip.startDate, show, waiting])
  const wet = useMemo(() => (forecast ? rainDays({ stops: trip.stops, startDate: trip.startDate, days: buildDays({ stops: trip.stops, legs: trip.legs, plan: trip.dayPlan, startTime: trip.startTime }), forecast }).filter((d) => d.date >= now) : []), [forecast, trip, now])
  if (!show) return null
  const partly = forecast && trip.endDate > dayAfter(now, FORECAST_DAYS - 1)
  return (
    <div id="rain" className="scroll-mt-24">
      <Section title="Rain plan" text="The forecast for each day of this trip, with dry ideas close by.">
        {waiting ? <p className="text-muted">The forecast opens {FORECAST_DAYS - 1} days before you leave, on {formatDate(dayAfter(trip.startDate, 1 - FORECAST_DAYS), { day: 'numeric', month: 'long' })}.</p>
          : failed ? <p className="text-muted">The weather service does not answer right now. Try again later.</p>
            : !forecast ? <p className="text-muted">Looking at the weather…</p>
              : wet.length === 0 ? <p className="font-semibold text-success">No rainy days in the forecast. Your plan is fine as it is.</p>
                : <ul className="space-y-3">{wet.map((d) => <RainyDay key={d.n} d={d} trip={trip} organiser={organiser} reload={reload} />)}</ul>}
        {partly && <p className="mt-3 text-sm text-muted">The last days are still too far away for a forecast.</p>}
        {forecast && <p className="mt-3 text-sm text-muted">A forecast can be wrong, and it gets better closer to the day. Check opening hours before you go. Weather data by <a href="https://open-meteo.com" target="_blank" rel="noreferrer" className="underline">Open-Meteo</a>.</p>}
      </Section>
    </div>
  )
}
