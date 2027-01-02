import { Link } from 'react-router-dom'
import { Moon, PartyPopper } from 'lucide-react'
import { EVENTS, HOLIDAYS, YEAR } from '../data/holidays'
import { formatDate } from '../i18n/dates.js'
import { longWeekend } from '../lib/holidays'
import { btn } from '../components/ui'
import PageHero from '../components/PageHero'

const nice = (d, o = { weekday: 'long', day: 'numeric', month: 'long' }) => formatDate(new Date(`${d}T00:00:00`), o)
const short = (d) => nice(d, { day: 'numeric', month: 'short' })

// Poya days, holidays and the big festivals: when to go, and when to book early
export default function CalendarPage() {
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10)
  const next = HOLIDAYS.find(([d]) => d >= today)
  const seen = new Set()
  const long = HOLIDAYS.map(([d, name]) => ({ name, ...longWeekend(d) })).filter((w) => w.from && !seen.has(w.from) && seen.add(w.from))
  return (
    <div className="wrap max-w-5xl pb-20 pt-28">
      <PageHero photo="temple-of-the-tooth" bleed width="max-w-5xl" title={`Poya days and festivals ${YEAR}`} text="When the island celebrates, when shops close, and when to book early." />
      {next && <p className="mt-6 inline-flex flex-wrap items-center gap-2 rounded-2xl bg-brand-soft px-4 py-3 font-semibold"><Moon className="h-5 w-5 text-brand" /> <span>Next:</span> <span>{next[1]}</span> <span>{nice(next[0])}</span></p>}

      <section className="mt-12"><h2 className="text-2xl">Big festivals</h2>
        <ul className="mt-4 grid gap-4 md:grid-cols-2">{EVENTS.map((e) => (
          <li key={e.id} className="rounded-3xl bg-surface p-5 ring-1 ring-line">
            <p className="flex items-center gap-2 text-lg font-bold"><PartyPopper className="h-5 w-5 text-accent" /> <span>{e.name}</span></p>
            <p className="mt-1 font-semibold text-brand">{e.sure ? `${short(e.from)} – ${short(e.to)}` : `Expected ${short(e.from)} – ${short(e.to)}. The temple announces the dates.`}</p>
            <p className="mt-2 text-muted">{e.text}</p>
          </li>
        ))}</ul>
      </section>

      <section className="mt-12"><h2 className="text-2xl">Long weekends</h2>
        <ul className="mt-4 flex flex-wrap gap-3">{long.map((w) => <li key={w.from}><Link to={`/trips?month=${w.from.slice(0, 7)}`} className="block rounded-2xl bg-surface px-4 py-3 ring-1 ring-line hover:ring-brand"><b className="block">{short(w.from)} – {short(w.to)}</b><span className="text-sm text-muted">{w.name}</span></Link></li>)}</ul>
        <Link to="/trips/new" className={`${btn.primary} mt-5`}>Plan a long weekend</Link>
      </section>

      <section className="mt-12"><h2 className="text-2xl">All holidays</h2>
        <ol className="mt-3 divide-y divide-line">{HOLIDAYS.map(([d, name, kind]) => <li key={d} className={`flex items-center gap-4 py-3 ${d < today ? 'text-muted' : ''}`}><span className="w-36 shrink-0 sm:w-44">{nice(d)}</span><span className="flex min-w-0 items-center gap-2 font-semibold [overflow-wrap:anywhere]">{kind === 'poya' && <Moon className="h-4 w-4 text-brand" />} <span>{name}</span></span></li>)}</ol>
      </section>
      <section className="mt-10 rounded-3xl bg-surface-2 p-6"><h2 className="text-xl">What a Poya day changes</h2>
        <p className="mt-2">On a Poya day no alcohol is sold, many shops close and temples are full. Wear white or light clothes to a temple.</p>
        <p className="mt-3 text-sm text-muted">Dates from Gazette 2493/05 and the Central Bank of Sri Lanka. The government can change a date, and Muslim holidays depend on the moon. Check the news before you book.</p>
      </section>
    </div>
  )
}
