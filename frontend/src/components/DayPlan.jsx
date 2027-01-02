import { formatDate } from '../i18n/dates.js'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bed, CalendarPlus, Plane, Car, Flag, MapPin, Printer, Shuffle, Sunrise, Sunset, Utensils } from 'lucide-react'
import { put } from '../api/client'
import { DEFAULT_PLAN, buildDays, calendarFile, clock } from '../lib/dayplan'
import { addDays } from '../lib/format'
import { placeUrl } from '../lib/places'
import { sunTimes } from '../lib/sun'
import { Notice, input, useAction } from './form'
import { btn } from './ui'

const ICON = { drive: Car, meal: Utensils, visit: MapPin, arrive: MapPin, sleep: Bed, end: Flag, fly: Plane }
const dayLabel = (startDate, n) => (startDate ? formatDate(addDays(startDate, n - 1), { weekday: 'short', day: 'numeric', month: 'short' }) : '')

const dateOf = (startDate, n) => { const x = addDays(startDate, n - 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
export function SunLine({ date, at, place, shift = 0, className = 'mb-4' }) {
  const sun = sunTimes(date, at.lat, at.lng)
  if (!Number.isFinite(sun.rise)) return null // far north: the sun stays up or down all day
  const [rise, set] = [sun.rise, sun.set].map((m) => (m + shift * 60 + 2880) % 1440)
  return <p className={`flex flex-wrap items-center gap-x-5 gap-y-1 text-sm ${className}`}><span className="inline-flex items-center gap-1.5"><Sunrise className="h-4 w-4 text-accent" /> <span>{`Sunrise ${clock(rise)}`}</span></span><span className="inline-flex items-center gap-1.5"><Sunset className="h-4 w-4 text-accent" /> <span>{`Sunset ${clock(set)}`}</span></span>{place && <span className="text-muted" translate="no">{place}</span>}</p>
}

// Each day as a timeline. onSwap shows a button on every sight to get another suggestion.
export function DayList({ days, startDate, onSwap, all = false, shift = 0 }) {
  const [open, setOpen] = useState(0)
  const shown = all ? days : [days[Math.min(open, days.length - 1)]]
  return (
    <div>
      {!all && days.length > 1 && (
        <div role="tablist" aria-label="Days" className="scrollbar-none no-print flex gap-2 overflow-x-auto pb-1">
          {days.map((d, i) => <button key={d.n} role="tab" aria-selected={i === open} onClick={() => setOpen(i)} className={`shrink-0 rounded-2xl px-4 py-2 text-start text-sm ${i === open ? 'bg-brand text-on-brand' : 'bg-surface-2 hover:bg-line'}`}><b className="block">Day {d.n}</b>{dayLabel(startDate, d.n) || d.place}</button>)}
        </div>
      )}
      {shown.map((d) => (
        <section key={d.n} className={`print-keep ${all ? 'mt-8 first:mt-0' : 'mt-5'}`} aria-label={`Day ${d.n}`}>
          {all && <h3 className="mb-3 text-xl font-bold">Day {d.n} <span className="font-medium text-muted">{dayLabel(startDate, d.n)}</span></h3>}
          {startDate && d.at && <SunLine date={dateOf(startDate, d.n)} at={d.at} place={d.place} shift={shift} />}
          {d.late && <p className="mb-3 rounded-2xl bg-accent-soft px-4 py-2.5 text-sm font-medium">This day arrives after 7 pm. Leave earlier or add a night on the way.</p>}
          {d.dry && <p className="mb-3 rounded-2xl bg-brand-soft px-4 py-2.5 font-semibold">Rain plan: {d.dry}</p>}
          {d.note && <p className="mb-3 rounded-2xl bg-brand-soft px-4 py-2.5">{d.note}</p>}
          <ol>
            {d.items.map((x, i) => {
              const Icon = ICON[x.kind]
              const photo = x.kind === 'visit' && x.place?.photos?.[0]
              return (
                <li key={i} className="grid grid-cols-[3.2rem_1.75rem_1fr] gap-x-2">
                  <time className="pt-1 text-sm font-semibold tabular-nums">{clock(x.time)}</time>
                  <span className="relative flex justify-center" aria-hidden>
                    {i < d.items.length - 1 && <span className="absolute bottom-0 top-7 w-0.5 bg-line" />}
                    <span className={`grid h-7 w-7 place-items-center rounded-full ${x.kind === 'visit' ? 'bg-brand text-on-brand' : 'bg-surface-2'}`}><Icon className="h-3.5 w-3.5" /></span>
                  </span>
                  <div className="@container pb-5 ps-1"><div className="flex gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold leading-7">{x.place && x.kind === 'visit' ? <Link to={placeUrl(x.place)} className="hover:underline">{x.title}</Link> : x.title}</p>
                      {x.text && <p className="text-sm text-muted">{x.text}</p>}
                      {onSwap && x.kind === 'visit' && x.place && <button type="button" onClick={() => onSwap(x.place.id)} className="no-print mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline"><Shuffle className="h-3.5 w-3.5" /> Something else<span className="sr-only"> instead of {x.title}</span></button>}
                    </div>
                    {photo && <img src={photo.sm} alt="" loading="lazy" className="h-16 w-20 shrink-0 rounded-2xl object-cover @max-[13rem]:hidden" />}
                  </div></div>
                </li>
              )
            })}
          </ol>
        </section>
      ))}
    </div>
  )
}

export function saveCalendar({ title, startDate, days, shift }) {
  const url = URL.createObjectURL(new Blob([calendarFile({ title, startDate, days, shift, url: window.location.href })], { type: 'text/calendar' }))
  Object.assign(document.createElement('a'), { href: url, download: `${title.replace(/[^\w ]+/g, '').trim() || 'trip'}.ics` }).click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

// The planner on the trip page: everyone sees it, the organiser changes it
export default function DayPlanner({ trip, canEdit, pool, flights, shift = 0 }) {
  const [plan, setPlan] = useState({ ...DEFAULT_PLAN, ...trip.dayPlan })
  const [saved, setSaved] = useState(true)
  const a = useAction()
  const days = useMemo(() => buildDays({ stops: trip.stops, legs: trip.legs, plan, startTime: trip.startTime, pool, flights }), [trip, plan, pool, flights])
  const change = (next) => {
    setPlan((p) => ({ ...p, ...next }))
    setSaved(false)
  }
  const save = () => a.run(async () => { await put(`/trips/${trip.code}/day-plan`, plan); setSaved(true) })
  return (
    <div>
      {canEdit && (
        <div className="no-print mb-5 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl bg-surface-2 p-4 text-sm font-semibold">
          <label className="flex items-center gap-2">Leave at <input type="time" step="900" value={plan.start} onChange={(e) => e.target.value && change({ start: e.target.value })} className={`${input} !h-10 !w-32`} /></label>
          {Object.entries({ breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' }).map(([k, label]) => <label key={k} className="flex items-center gap-2"><input type="checkbox" checked={plan.meals[k]} onChange={(e) => change({ meals: { ...plan.meals, [k]: e.target.checked } })} className="h-5 w-5 accent-[var(--brand)]" /> {label}</label>)}
          {plan.skip.length > 0 && <button type="button" onClick={() => change({ skip: [] })} className="text-brand hover:underline">First suggestions again</button>}
        </div>
      )}
      <DayList days={days} startDate={trip.startDate} shift={shift} onSwap={canEdit ? (id) => change({ skip: [...plan.skip, id].slice(-80) }) : undefined} />
      {canEdit && (
        <details className="no-print mt-1 rounded-2xl bg-surface-2 px-4 py-3">
          <summary className="cursor-pointer font-semibold">Add a note to a day</summary>
          <div className="mt-3 space-y-3 pb-1">{days.map((d) => <label key={d.n} className="block text-sm font-semibold">Day {d.n}<input value={plan.notes[d.n] ?? ''} maxLength={300} onChange={(e) => change({ notes: { ...plan.notes, [d.n]: e.target.value } })} className={`${input} mt-1`} /></label>)}</div>
        </details>
      )}
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
      <div className="no-print mt-5 flex flex-wrap gap-2">
        {canEdit && !saved && <button onClick={save} disabled={a.busy} className={btn.primary}>Save the plan for everyone</button>}
        {trip.startDate && <button onClick={() => saveCalendar({ title: trip.title, startDate: trip.startDate, days, shift })} className={btn.ghost}><CalendarPlus className="h-4 w-4" /> Add to my calendar</button>}
        <button onClick={() => window.print()} className={btn.ghost}><Printer className="h-4 w-4" /> Print</button>
      </div>
      <p className="mt-3 text-sm text-muted">{trip.country && trip.country !== 'LK' ? 'Times are only a first idea. Check trains, buses and opening hours before you go.' : 'Times are worked out from the road distance. Check opening hours before you go.'}</p>
    </div>
  )
}
