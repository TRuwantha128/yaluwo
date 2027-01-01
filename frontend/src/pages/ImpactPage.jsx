import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { get } from '../api/client'
import { Field, PageLoader } from '../components/form'
import { btn } from '../components/ui'
import { demoOn } from '../demo/flag'
import { carbonSaved } from '../lib/green'

const big = (n) => Math.round(n).toLocaleString('en-LK')

// What shared travel saves. Real finished trips only; before the first one, a small calculator speaks for itself.
export default function ImpactPage() {
  const [d, setD] = useState(null)
  const [people, setPeople] = useState(6)
  const [km, setKm] = useState(300)
  useEffect(() => { get('/impact').then(setD).catch(() => setD({ trips: [], verified: 0 })) }, [])
  if (!d) return <PageLoader />
  const saved = d.trips.map((t) => carbonSaved(t)).filter(Boolean)
  const cars = d.trips.reduce((n, t) => n + Math.max(0, Math.ceil(t.people / 2) - 1), 0)
  const numbers = [[d.trips.length, 'trips finished'], [d.trips.reduce((n, t) => n + t.people, 0), 'seats shared'], [cars, 'cars left at home'], [saved.reduce((n, s) => n + s.kg, 0), 'kg of CO₂ saved']]
  const mine = carbonSaved({ km, people })
  return (
    <div className="wrap max-w-5xl pb-20 pt-28">
      <h1 className="max-w-[18ch] text-[clamp(2.2rem,5vw,3.6rem)]">One van instead of many cars</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">When people share the road, there is less traffic, less smoke and a lower price for everyone.</p>
      {demoOn() && <p className="mt-5 inline-block rounded-full bg-accent-soft px-4 py-1.5 text-sm font-semibold">Sample numbers for the demo</p>}
      {d.trips.length > 0 ? (
        <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">{numbers.map(([n, label]) => <div key={label} className="flex flex-col-reverse justify-end border-t-2 border-brand pt-3"><dt className="text-muted">{label}</dt><dd className="text-5xl font-bold tracking-tight tabular-nums">{big(n)}</dd></div>)}</dl>
      ) : <p className="mt-8 rounded-3xl bg-brand-soft p-6 text-lg font-semibold">Our first trips are still on their way. The real numbers appear here when they are finished.</p>}
      <section className="mt-14 rounded-3xl bg-surface p-6 ring-1 ring-line sm:p-8">
        <h2 className="text-2xl">What would your trip save?</h2>
        <div className="mt-5 grid gap-6 sm:grid-cols-2">
          <Field label={`${people} people`}><input type="range" min={2} max={20} value={people} onChange={(e) => setPeople(Number(e.target.value))} className="mt-3 w-full accent-[var(--brand)]" /></Field>
          <Field label={`${km} km`}><input type="range" min={50} max={1200} step={50} value={km} onChange={(e) => setKm(Number(e.target.value))} className="mt-3 w-full accent-[var(--brand)]" /></Field>
        </div>
        <p className="mt-6 text-2xl font-bold" aria-live="polite">{mine ? `About ${mine.kg} kg of CO₂, and ${mine.cars - 1} fewer cars on the road` : 'With so few people a shared vehicle saves nothing yet. Three or more is better.'}</p>
        <Link to="/trips" className={`${btn.primary} mt-6`}>Find a trip to share</Link>
      </section>
      <p className="mt-6 text-sm text-muted">How we count: one shared vehicle against the same people travelling two to a car, with average fuel use. Only people who checked in count. It is an estimate.</p>
    </div>
  )
}
