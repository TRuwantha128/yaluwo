import { Link, useSearchParams } from 'react-router-dom'
import { Check, X } from 'lucide-react'
import { input } from '../components/form'
import { btn } from '../components/ui'
import { TrainList } from '../components/TrainInfo'
import { CHECKED, LINE } from '../data/trains'
import { PLACE_BY_ID } from '../lib/places'
import { daysSinceCheck, minus, trainsOn } from '../lib/trains'
import { formatDate } from '../i18n/dates.js'
import { tr } from '../i18n/runtime.js'

const today = () => new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 10)

// The hill railway as it runs today, not as the old guidebooks say
export default function TrainPage() {
  const [params, setParams] = useSearchParams()
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.get('date') ?? '') ? params.get('date') : today()
  const to = params.get('to') === 'nanuoya' ? 'nanuoya' : 'badulla'
  const change = (next) => setParams({ date, to, ...next }, { replace: true })
  const old = daysSinceCheck(today()) > 30
  const first = trainsOn(date, 'badulla')[0]
  return (
    <div className="wrap max-w-5xl pb-20 pt-28">
        <h1 className="text-[clamp(2.2rem,5vw,3.6rem)]">The hill train</h1>
        <p className="mb-8 mt-3 max-w-2xl text-lg text-muted">Nanu Oya to Ella, through tea fields, tunnels and over the Nine Arch Bridge.</p>
        <img src={PLACE_BY_ID['nine-arch'].photos[0].src} alt="" className="mb-12 aspect-[16/8] w-full rounded-3xl object-cover" />
        <section>
          <h2 className="text-2xl">Which part is running</h2>
          <ul className="mt-4 divide-y divide-line">{LINE.map(([part, open, text]) => (
            <li key={part} className="flex items-start gap-3 py-3">
              <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${open ? 'bg-success text-bg' : 'bg-danger text-bg'}`}>{open ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}<span className="sr-only">{open ? 'Open' : 'Closed'}</span></span>
              <p><b className="block">{part}</b><span className="text-muted">{text}</span></p>
            </li>
          ))}</ul>
          <p className={`mt-3 rounded-2xl px-4 py-3 text-sm ${old ? 'bg-accent-soft font-semibold' : 'bg-surface-2'}`}>{old ? 'These times may be out of date.' : 'Trains change, and rain can close the line for a day.'} Last checked on {formatDate(CHECKED, { day: 'numeric', month: 'long', year: 'numeric' })}. Before you go, call the railway on <a href="tel:1971" className="font-semibold underline">1971</a> or look at the <a href="https://eservices.railway.gov.lk/schedule" target="_blank" rel="noreferrer" className="font-semibold underline">official timetable</a>.</p>
        </section>

        <section className="mt-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-2xl">Trains on your day</h2>
            <div className="flex flex-wrap items-center gap-3">
              <div role="group" aria-label={tr('Direction')} className="flex rounded-2xl bg-surface-2 p-1">{[['badulla', 'To Ella'], ['nanuoya', 'From Ella']].map(([id, label]) => <button key={id} aria-pressed={to === id} onClick={() => change({ to: id })} className={`rounded-xl px-4 py-2 text-sm font-semibold ${to === id ? 'bg-surface text-ink ring-1 ring-line' : 'text-muted'}`}>{label}</button>)}</div>
              <input type="date" aria-label="Date" value={date} min={today()} onChange={(e) => e.target.value && change({ date: e.target.value })} className={`${input} !w-44`} />
            </div>
          </div>
          <p className="mb-4 mt-2 text-muted">{formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <TrainList date={date} to={to} />
        </section>

        <section className="mt-12 grid gap-10 md:grid-cols-2">
          <div>
            <h2 className="text-2xl">Coming from Kandy</h2>
            <p className="mt-3">Go by road to Nanu Oya, about 80 km and up to 3 hours. For the first train on this day at {first.times[0][1]}, leave Kandy by {minus(first.times[0][1], 210)}.</p>
            <p className="mt-3">Easier: sleep in Nuwara Eliya. Nanu Oya station is only 8 km away.</p>
            <p className="mt-3">With a shared vehicle, the driver takes the bags and meets you at Ella.</p>
            <Link to="/trips" className={`${btn.primary} mt-5`}>Find people to travel with</Link>
          </div>
          <div>
            <h2 className="text-2xl">Good to know</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>Come 45 minutes early when you have no reserved seat. These trains are popular.</li>
              <li>Guides do not agree on the best side. There is something to see on both, so change sides on the way.</li>
              <li>Stay inside the train. People have died leaning out of the doors for a photo.</li>
              <li>Mornings in Nanu Oya are cold. Bring a jacket.</li>
              <li>Trains are often late. Do not plan a flight or a long drive right after.</li>
            </ul>
          </div>
        </section>
    </div>
  )
}
