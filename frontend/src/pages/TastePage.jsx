import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Flame } from 'lucide-react'
import { AREAS, EVERYWHERE, HOT, MANNERS } from '../data/taste'
import { tr } from '../i18n/runtime.js'

function Dish({ dish: [name, text, hot] }) {
  return (
    <li className="border-b border-line py-4">
      <p className="flex items-baseline justify-between gap-3"><b className="text-lg">{name}</b><span className={`inline-flex shrink-0 items-center gap-1 text-sm font-semibold ${hot ? 'text-danger' : 'text-muted'}`}>{hot > 0 && <Flame className="h-4 w-4 self-center" aria-hidden />} <span>{HOT[hot]}</span></span></p>
      <p className="mt-1 text-muted">{text}</p>
    </li>
  )
}

// What to eat in each part of the island, and how to behave in holy places
export default function TastePage() {
  const { hash } = useLocation()
  const fromLink = AREAS.find((a) => `#${a.id}` === hash)
  const [area, setArea] = useState(fromLink?.id ?? 'west')
  useEffect(() => { if (fromLink) setArea(fromLink.id) }, [hash])
  const here = AREAS.find((a) => a.id === area)
  return (
    <div className="wrap max-w-5xl pb-20 pt-28">
      <h1 className="text-[clamp(2.2rem,5vw,3.6rem)]">Food and temples</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">What to eat in each part of the island, and how to visit a holy place with respect.</p>

      <section className="mt-10">
        <h2 className="text-2xl">Good everywhere</h2>
        <ul className="mt-2 grid gap-x-10 md:grid-cols-2">{EVERYWHERE.map((d) => <Dish key={d[0]} dish={d} />)}</ul>
      </section>

      <section id={area} className="mt-12 scroll-mt-24">
        <h2 className="text-2xl">Only here, or best here</h2>
        <div role="tablist" aria-label={tr('Part of the island')} className="scrollbar-none mt-4 flex gap-2 overflow-x-auto pb-1">{AREAS.map((a) => <button key={a.id} role="tab" aria-selected={a.id === area} onClick={() => setArea(a.id)} className={`shrink-0 rounded-full px-4 py-2.5 text-sm font-semibold ${a.id === area ? 'bg-ink text-bg' : 'bg-surface-2 hover:bg-line'}`}>{a.name}</button>)}</div>
        <div role="tabpanel" aria-label={tr(here.name)}><ul className="mt-2">{here.dishes.map((d) => <Dish key={d[0]} dish={d} />)}</ul></div>
      </section>

      <section className="mt-8 rounded-3xl bg-accent-soft p-6">
        <h2 className="text-xl">Allergies and food without meat</h2>
        <p className="mt-2">Dried fish flakes (umbalakada) hide in many vegetable dishes and in coconut sambol. Curries can have cashew nuts or peanuts, and the same pan is used for many dishes. Always ask. The <Link to="/phrases" className="font-semibold underline">phrases page</Link> has the sentences in Sinhala and Tamil.</p>
      </section>

      <section id="manners" className="mt-14 scroll-mt-24">
        <h2 className="text-3xl">In a holy place</h2>
        <div className="mt-6 grid gap-x-12 gap-y-9 md:grid-cols-2">{MANNERS.map(([place, rules]) => (
          <div key={place}><h3 className="text-xl font-bold">{place}</h3><ul className="mt-2 list-disc space-y-2 pl-5">{rules.map((r) => <li key={r}>{r}</li>)}</ul></div>
        ))}</div>
        <p className="mt-6 text-sm text-muted">Every place can have its own rules. Follow the signs and do what the people around you do.</p>
      </section>
    </div>
  )
}
