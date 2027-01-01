import { useEffect, useMemo, useState } from 'react'
import { Bell, CalendarCheck, Check } from 'lucide-react'
import { get, post, put } from '../../api/client'
import { useLive } from '../../auth/AuthProvider'
import { Notice, useAction } from '../../components/form'
import { btn } from '../../components/ui'
import { HOLIDAYS } from '../../data/holidays'
import { formatDate } from '../../i18n/dates.js'
import { tr } from '../../i18n/runtime.js'
import { dayAfter } from '../../lib/rain'
import { Section } from './TripPanels'

const dow = (d) => (new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7 // Monday is 0
const FREE = new Map(HOLIDAYS.map(([d, n]) => [d, n]))
function months(from, to) {
  const out = []
  for (let d = from; d <= to; d = dayAfter(d, 1)) {
    const key = d.slice(0, 7)
    if (out.at(-1)?.key !== key) out.push({ key, days: [] })
    out.at(-1).days.push(d)
  }
  return out
}
const long = (d) => formatDate(d, { weekday: 'short', day: 'numeric', month: 'long' })

// A private group looks for days on which everyone can come
export default function DatesPanel({ trip, reload }) {
  const a = useAction()
  const [d, setD] = useState(null)
  const [mine, setMine] = useState(null) // while it is changed here
  const show = trip.private && !trip.deal && ['OPEN', 'FULL'].includes(trip.status)
  const load = () => show && get(`/trips/${trip.code}/dates`).then(setD).catch(() => null)
  useEffect(() => { load() }, [trip.code, show])
  useLive((type, n) => type === 'notification' && n.type === 'DATES' && load())
  const grid = useMemo(() => (d?.open ? months(d.from, d.to) : []), [d?.from, d?.to, d?.open])
  if (!show || !d?.open) return null
  const picked = new Set(mine ?? d.mine ?? [])
  const all = grid.flatMap((m) => m.days)
  const flip = (x) => { const next = new Set(picked); if (!next.delete(x)) next.add(x); setMine([...next]) }
  const add = (test) => setMine([...new Set([...picked, ...all.filter(test)])])
  const save = () => a.run(async () => { setD(await put(`/trips/${trip.code}/dates`, { days: [...picked].filter((x) => x >= d.from && x <= d.to) })); setMine(null) })
  const choose = (date) => a.run(async () => { setD(await post(`/trips/${trip.code}/dates/choose`, { date })); reload() })
  const fits = d.best[0]
  return (
    <Section id="dates" title="Find a date together" text="Tap the days when you are free. Yaluwo finds the days that are good for most of you.">
      {fits && (
        <ol className="mb-6 space-y-2">{d.best.map((b, i) => (
          <li key={b.date} className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 ${i === 0 ? 'bg-brand-soft' : 'bg-surface-2'}`}>
            <span><b className="block">{b.date === b.end ? long(b.date) : `${long(b.date)} – ${long(b.end)}`}</b><span className="text-sm text-muted">{b.missing.length ? `Not free: ${b.missing.join(', ')}` : 'Everyone who answered is free'}</span></span>
            {b.date === d.date ? <span className="inline-flex items-center gap-1.5 font-semibold text-success"><CalendarCheck className="h-4 w-4" /> <span>This is the date now</span></span> : d.lead && <button disabled={a.busy} onClick={() => choose(b.date)} className={`${i === 0 ? btn.primary : btn.ghost} !px-4 !py-2 text-sm`}>Take this date</button>}
          </li>
        ))}</ol>
      )}
      {!fits && d.waiting.length < d.people - 1 && <Notice className="mb-5">{d.length === 1 ? 'There is no day yet on which two of you are free.' : `There are no ${d.length} days in a row yet on which someone is free.`}</Notice>}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => add((x) => dow(x) > 4)} className={`${btn.ghost} !px-4 !py-2 text-sm`}>All weekends</button>
        <button type="button" onClick={() => add((x) => FREE.has(x))} className={`${btn.ghost} !px-4 !py-2 text-sm`}>All holidays</button>
        {picked.size > 0 && <button type="button" onClick={() => setMine([])} className={`${btn.ghost} !px-4 !py-2 text-sm`}>Clear</button>}
      </div>
      <div className="mt-5 grid gap-x-8 gap-y-6 sm:grid-cols-2">
        {grid.map((m) => (
          <div key={m.key} role="group" aria-label={formatDate(`${m.key}-15`, { month: 'long', year: 'numeric' })}>
            <p className="font-bold" aria-hidden>{formatDate(`${m.key}-15`, { month: 'long' })}</p>
            <div className="mt-2 grid grid-cols-7 gap-1 text-center">
              {[4, 5, 6, 7, 8, 9, 10].map((n) => <span key={n} className="text-[0.66rem] text-muted" aria-hidden>{formatDate(`2027-01-${String(n).padStart(2, '0')}`, { weekday: 'narrow' })}</span>)}
              {m.days.map((x, i) => {
                const n = d.count[x] ?? 0
                const me = picked.has(x)
                return <button key={x} type="button" aria-pressed={me} onClick={() => flip(x)} title={FREE.get(x) ? tr(FREE.get(x)) : undefined} style={{ ...(i === 0 && { gridColumnStart: dow(x) + 1 }) }} className={`relative grid h-11 place-items-center rounded-xl text-sm font-semibold tabular-nums ${me ? 'bg-brand text-on-brand' : n ? 'bg-brand-soft' : 'bg-surface-2'}`}>
                  <span className="sr-only">{`${long(x)}${FREE.get(x) ? `, ${tr(FREE.get(x))}` : ''}${n ? `, ${tr(`${n} free`)}` : ''}`}</span>
                  <span aria-hidden>{Number(x.slice(8))}</span>
                  {n > 0 && <span aria-hidden className="absolute bottom-0.5 text-[0.62rem] font-medium leading-none">{`${n}/${d.people}`}</span>}
                  {FREE.has(x) && <span aria-hidden className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-accent" />}
                </button>
              })}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted">The small number shows how many of you are free. An orange dot is a Poya day or a holiday.</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {(mine || !d.mine) && <button disabled={a.busy || !mine} onClick={save} className={btn.primary}><Check className="h-4 w-4" /> <span>Save my days</span></button>}
        {d.lead && d.people > 1 && d.waiting.length > 0 && <button disabled={a.busy} onClick={() => a.run(async () => setD(await post(`/trips/${trip.code}/dates/ask`)))} className={btn.ghost}><Bell className="h-4 w-4" /> <span>{d.asked ? 'Ask again' : 'Ask the group'}</span></button>}
      </div>
      {d.people > 1 && d.waiting.length > 0 && <p className="mt-3 text-sm text-muted">{`No answer yet: ${d.waiting.join(', ')}`}</p>}
      {d.people === 1 && <p className="mt-3 text-sm text-muted">Send your private link first. Then everyone marks their days here.</p>}
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
    </Section>
  )
}
