import About from '../components/About'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader2, Minus, Plus } from 'lucide-react'
import { post } from '../api/client'
import { Notice, input, useAction } from '../components/form'
import PageHero from '../components/PageHero'
import { btn } from '../components/ui'
import { tripPicks } from '../hooks/useTripPicks'
import { perPerson, routeIdeas } from '../lib/budget'
import { nightsText, rs } from '../lib/format'
import { PLACE_BY_ID } from '../lib/places'
import { WhoPays } from '../components/Tickets'
import { useRates } from '../lib/currency'
import { buildDays } from '../lib/dayplan'
import { ticketsOf, useWho } from '../lib/tickets'
import { tr } from '../i18n/runtime.js'

const LIKES = [['Hills', 'Hills'], ['Beach', 'Beaches'], ['Culture', 'History and temples'], ['Wildlife', 'Wildlife'], ['Hiking', 'Hiking'], ['Train ride', 'Train ride'], ['Surf', 'Surfing'], ['Relaxed', 'Slow days']]
const STARTS = ['colombo', 'negombo', 'kandy', 'galle', 'jaffna', 'trincomalee']

function Stepper({ label, value, set, min, max }) {
  return (
    <div>
      <p className="text-sm font-semibold">{label}</p>
      <div className="mt-1.5 flex h-12 items-center justify-between rounded-2xl bg-surface px-2 ring-1 ring-line">
        <button type="button" disabled={value <= min} onClick={() => set(value - 1)} aria-label={`${tr(label)}: ${tr('fewer')}`} className="grid h-9 w-9 place-items-center rounded-xl hover:bg-surface-2 disabled:opacity-30"><Minus className="h-4 w-4" /></button>
        <span className="font-bold tabular-nums" aria-live="polite">{value}</span>
        <button type="button" disabled={value >= max} onClick={() => set(value + 1)} aria-label={`${tr(label)}: ${tr('more')}`} className="grid h-9 w-9 place-items-center rounded-xl hover:bg-surface-2 disabled:opacity-30"><Plus className="h-4 w-4" /></button>
      </div>
    </div>
  )
}

// "Rs 40,000 each, 4 days, 4 friends": routes from Yaluwo's own places, priced with the real rate card
export default function BudgetPage() {
  const navigate = useNavigate()
  const a = useAction()
  const [f, setF] = useState({ budget: 40000, days: 4, people: 4, daily: 5000, start: 'colombo', likes: ['Hills'] })
  const [found, setIdeas] = useState(null)
  const who = useWho()
  const rates = useRates()
  const fits = (x) => x.total <= f.budget
  // The gates are added here, so the list follows when somebody changes who buys the tickets
  const ideas = found?.map((i) => { const t = ticketsOf(i.sights, who, rates?.USD); return { ...i, tickets: t, total: i.base + t.total } }).sort((x, y) => fits(y) - fits(x))
  const set = (k) => (v) => { setF({ ...f, [k]: v }); setIdeas(null) }
  const find = (e) => {
    e.preventDefault()
    a.run(async () => {
      const plans = routeIdeas({ days: f.days, interests: f.likes, start: PLACE_BY_ID[f.start], month: null })
      const rows = await Promise.all(plans.map(async (plan) => {
        const stops = plan.stops.map((s) => ({ name: s.place.name, lat: s.place.lat, lng: s.place.lng, nights: s.nights }))
        const r = await post('/routes/compute', { stops, seats: f.people })
        const best = r.prices?.[0]
        const legs = r.legs ?? []
        const sights = [...new Set([...plan.stops.map((s) => s.place.id), ...buildDays({ stops, legs }).flatMap((d) => d.items.map((x) => (x.kind === 'visit' ? x.place?.id : null)))])].filter(Boolean)
        return best && { plan, sights, km: Math.round(r.totalKm), vehicle: best.name, transport: best.perPersonWithFee, base: perPerson({ transport: best.perPersonWithFee, days: f.days, daily: Number(f.daily) || 0 }) }
      }))
      setIdeas(rows.filter(Boolean))
    })
  }
  const use = (plan, go) => { tripPicks.set(plan.stops.map((s) => ({ ...s.place, nights: s.nights }))); navigate(go) }
  return (
    <div className="pb-20">
      <PageHero photo="mirissa" title="What can we do for our budget?" text="Say what each person can spend. You get routes that fit, with the vehicle, rooms and food counted.">
        <form onSubmit={find} className="day grid gap-4 rounded-3xl bg-surface-2 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
          <label className="text-sm font-semibold">Each person can spend (Rs)<input type="number" min={3000} step={1000} value={f.budget} onChange={(e) => set('budget')(Number(e.target.value))} className={`${input} mt-1.5`} /></label>
          <Stepper label="Days" value={f.days} set={set('days')} min={2} max={14} />
          <Stepper label="People" value={f.people} set={set('people')} min={2} max={20} />
          <label className="text-sm font-semibold">Starting from<select value={f.start} onChange={(e) => set('start')(e.target.value)} className={`${input} mt-1.5`}>{STARTS.map((id) => <option key={id} value={id}>{PLACE_BY_ID[id].name}</option>)}</select></label>
          <fieldset className="sm:col-span-2 lg:col-span-3"><legend className="text-sm font-semibold">You like</legend><div className="mt-2 flex flex-wrap gap-2">{LIKES.map(([k, l]) => <button key={k} type="button" aria-pressed={f.likes.includes(k)} onClick={() => set('likes')(f.likes.includes(k) ? f.likes.filter((x) => x !== k) : [...f.likes, k])} className={`rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-inset ${f.likes.includes(k) ? 'bg-ink text-bg ring-ink' : 'bg-surface ring-line'}`}>{l}</button>)}</div></fieldset>
          <label className="text-sm font-semibold">Rooms and food a day (Rs)<input type="number" min={0} step={500} value={f.daily} onChange={(e) => set('daily')(e.target.value)} className={`${input} mt-1.5`} /><span className="mt-1 block text-xs font-normal text-muted">For one person. Your own guess: change it.</span></label>
          <div className="sm:col-span-2 lg:col-span-4"><button disabled={a.busy || !(f.budget >= 1000)} className={btn.primary}>{a.busy && <Loader2 className="h-4 w-4 animate-spin" />} <span>Show routes</span></button></div>
        </form>
      </PageHero>
      <div className="wrap" aria-live="polite">
        {a.error && <Notice tone="danger" className="mt-6">{a.error}</Notice>}
        {ideas && ideas.length === 0 && <Notice className="mt-8">No vehicle on the rate card fits this group. Try fewer people.</Notice>}
        {ideas?.length > 0 && (
          <>
            <h2 className="mt-12 text-[clamp(1.75rem,3.2vw,2.6rem)]">{ideas.some((i) => i.total <= f.budget) ? 'These fit your budget' : 'Nothing fits yet'}</h2>
            {!ideas.some((i) => i.total <= f.budget) && <p className="mt-2 text-muted">More friends in one vehicle makes it cheaper for everyone. Or take a day off the plan.</p>}
            <p className="mt-5 flex flex-wrap items-center gap-3"><span className="font-semibold">Entrance tickets for</span><WhoPays /></p>
            <ul className="mt-6 divide-y divide-line border-y border-line">
              {ideas.map((i) => {
                const spare = f.budget - i.total
                const photo = i.plan.stops.slice(1).find((s) => s.place.photos?.[0])?.place.photos[0]
                return (
                  <li key={i.plan.stops.map((s) => s.place.id).join()} className={`grid gap-5 py-6 md:grid-cols-[13rem_1fr_auto]`}>
                    {photo ? <img src={photo.sm} alt="" loading="lazy" className={`h-40 w-full rounded-2xl object-cover md:h-36 ${spare < 0 ? 'opacity-60' : ''}`} /> : <span className="hidden rounded-2xl bg-surface-2 md:block" />}
                    <div>
                      <h3 className="text-xl font-bold">{i.plan.stops.slice(1).map((s) => tr(s.place.name)).join(', ')}</h3>
                      <p className="mt-1 text-muted">{i.plan.stops.slice(1).map((s) => `${tr(s.place.name)}: ${tr(nightsText(s.nights))}`).join(' · ')}</p>
                      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm"><div><dt className="inline text-muted">{i.vehicle}, {i.km} km: </dt><dd className="inline font-semibold">{rs(Math.round(i.transport))}</dd></div><div><dt className="inline text-muted">Rooms and food: </dt><dd className="inline font-semibold">{rs((Number(f.daily) || 0) * f.days)}</dd></div>{i.tickets.rows.length > 0 && <div><dt className="inline text-muted">Entrance tickets: </dt><dd className="inline font-semibold">{rs(i.tickets.total)}</dd></div>}</dl>
                      {i.tickets.rows.length > 0 && <p className="mt-1 text-sm text-muted">{i.tickets.rows.map((t) => tr(PLACE_BY_ID[t.id].name)).join(', ')}</p>}
                      <div className="mt-4 flex flex-wrap gap-2"><button onClick={() => use(i.plan, '/trips/new?from=picks')} className={`${btn.primary} !px-4 !py-2 text-sm`}>Create this trip</button><button onClick={() => use(i.plan, '/places#plan')} className={`${btn.ghost} !px-4 !py-2 text-sm`}>See it on the map</button></div>
                    </div>
                    <p className="md:text-end"><b className="text-3xl tracking-tight">{rs(i.total)}</b><span className="block text-sm text-muted">each, about</span><About rs={i.total} /><span className={`mt-1 block text-sm font-semibold ${spare >= 0 ? 'text-success' : 'text-danger'}`}>{spare >= 0 ? `${rs(spare)} left over` : `${rs(-spare)} too much`}</span></p>
                  </li>
                )
              })}
            </ul>
            <p className="mt-4 text-sm text-muted">Vehicle prices come from the Yaluwo rate card and include the booking fee. Entrance tickets are for one adult and can change; a place without a known price is not counted. Drivers send the final price.</p>
          </>
        )}
      </div>
    </div>
  )
}
