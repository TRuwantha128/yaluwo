import About from '../components/About'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, CarFront, Clock, Users } from 'lucide-react'
import { get, post } from '../api/client'
import { useAuth } from '../auth/AuthProvider'
import { Field, Notice, PageLoader, input, useAction } from '../components/form'
import { btn } from '../components/ui'
import { formatDate } from '../i18n/dates.js'
import { VAN_ACCESS, accessName } from '../lib/access'
import { rs } from '../lib/format'

const nice = (d) => formatDate(new Date(`${d}T12:00:00`), { weekday: 'long', day: 'numeric', month: 'long' })

function Take({ deal: d, onClose }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const a = useAction()
  const [seats, setSeats] = useState(Math.min(d.seats, 6))
  const [who, setWho] = useState('MIXED')
  const each = (d.price * (1 + d.feePct / 100)) / seats
  return (
    <form onSubmit={(e) => { e.preventDefault(); a.run(async () => { const { code } = await post(`/van-deals/${d.id}/take`, { seats, genderRule: who }); navigate(`/trips/${code}?published=1`) }) }} className="mt-5 space-y-4 rounded-2xl bg-surface-2 p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="How many people, with you?" error={a.fields.seats}><select value={seats} onChange={(e) => setSeats(Number(e.target.value))} className={input}>{Array.from({ length: d.seats - 1 }, (_, i) => i + 2).map((n) => <option key={n}>{n}</option>)}</select></Field>
        <Field label="Who can join"><select value={who} onChange={(e) => setWho(e.target.value)} className={input}><option value="MIXED">Everyone</option>{user.gender === 'FEMALE' && <option value="WOMEN">Women only</option>}{user.gender === 'MALE' && <option value="MEN">Men only</option>}</select></Field>
      </div>
      <p className="text-lg font-bold" aria-live="polite">{`${rs(Math.round(each))} each when all ${seats} seats are taken`}</p>
      <p className="text-muted">This makes a trip on the Trip Board, and you are its organiser. You choose who joins. Nobody pays before you lock the group, and the whole group must pay 3 days before the start.</p>
      {a.error && <Notice tone="danger">{a.error}</Notice>}
      <div className="flex flex-wrap gap-2"><button disabled={a.busy} className={btn.primary}>Take this van</button><button type="button" onClick={onClose} className={btn.ghost}>Cancel</button></div>
    </form>
  )
}

function Deal({ d }) {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const own = user && String(user.id) === String(d.driver.id)
  return (
    <li className="overflow-hidden rounded-3xl bg-surface ring-1 ring-line md:grid md:grid-cols-[260px_1fr]">
      {d.vehicle.photo ? <img src={d.vehicle.photo} alt={d.vehicle.name} className="h-48 w-full object-cover md:h-full" /> : <div className="grid h-36 place-items-center bg-surface-2 md:h-full"><CarFront className="h-10 w-10 text-muted" /></div>}
      <div className="min-w-0 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="flex flex-wrap items-center gap-2 text-2xl font-bold tracking-tight"><span translate="no">{d.from.name}</span><ArrowRight aria-label="to" className="h-5 w-5" /><span translate="no">{d.to.name}</span></h2>
            <p className="mt-1 font-semibold text-brand">{nice(d.date)}, {d.time}</p>
          </div>
          <p className="sm:text-right"><span className="text-2xl font-bold">{rs(Math.round(d.each))}</span><span className="block text-sm text-muted">each, when the van is full</span><About rs={d.each} /></p>
        </div>
        <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-muted">
          <span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4" /> <span>{`${d.seats} seats`}</span></span>
          <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4" /> <span>{`${d.km} km, about ${Math.round(d.minutes / 6) / 10} hours`}</span></span>
          <span>{d.vehicle.name}{d.vehicle.ac ? ', A/C' : ''}</span>
          <Link to={`/drivers/${d.driver.id}`} className="font-semibold text-brand hover:underline">{`Driver ${d.driver.firstName}`}{d.driver.rating ? ` ★ ${Number(d.driver.rating).toFixed(1)}` : ''}</Link>
        </p>
        <p className="mt-3"><b>{`The whole van: ${rs(d.price)}`}</b> <s className="text-muted"><span className="sr-only">Normal price</span> {rs(d.normal)}</s> <span className="ml-1 rounded-full bg-accent-soft px-2.5 py-1 text-sm font-bold">{`${d.saves}% less`}</span></p>
        {d.vehicle.access.length > 0 && <ul className="mt-3 flex flex-wrap gap-2">{d.vehicle.access.map((k) => <li key={k} className="rounded-full bg-surface-2 px-3 py-1 text-sm font-medium">{accessName(VAN_ACCESS, k)}</li>)}</ul>}
        {d.note && <p className="mt-3" translate="no">{d.note}</p>}
        {open ? <Take deal={d} onClose={() => setOpen(false)} /> : (
          <div className="mt-5">
            {own ? <Link to="/partner/empty" className={btn.ghost}>Your own deal</Link>
              : !user ? <Link to="/login?next=/vans" className={btn.primary}>Log in to take it</Link>
                : !user.verified ? <Link to="/verify" className={btn.primary}>Verify your ID to take it</Link>
                  : <button onClick={() => setOpen(true)} className={btn.primary}>Take this van</button>}
          </div>
        )}
      </div>
    </li>
  )
}

// Vans that would drive home without passengers
export default function VansPage() {
  const { user } = useAuth()
  const [deals, setDeals] = useState(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => { get('/van-deals').then((r) => setDeals(r.deals)).catch(() => { setFailed(true); setDeals([]) }) }, [])
  const driver = user?.roles?.some((r) => ['DRIVER', 'FLEET'].includes(r))
  return (
    <div className="wrap max-w-5xl pb-20 pt-28">
      <h1 className="max-w-[18ch] text-[clamp(2.2rem,5vw,3.6rem)]">Empty vans going home</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">A driver brings a group to Ella and drives back alone. Take the empty seats: you pay less, he earns more, and one car less is on the road.</p>
      {driver && <Link to="/partner/empty" className={`${btn.ghost} mt-5`}>Sell my empty way home</Link>}
      {!deals ? <PageLoader /> : deals.length ? <ul className="mt-10 space-y-5">{deals.map((d) => <Deal key={d.id} d={d} />)}</ul> : failed ? <Notice tone="warning" className="mt-10">The list cannot be loaded now. Try again in a minute.</Notice> : (
        <div className="mt-10 rounded-3xl bg-brand-soft p-6 sm:p-8">
          <p className="text-xl font-bold">No empty van right now</p>
          <p className="mt-2 max-w-2xl">Drivers add them when they get a one-way job. Make an alert, and you get a message when one fits.</p>
          <div className="mt-5 flex flex-wrap gap-2"><Link to="/trips#alerts" className={btn.primary}>Make an alert</Link>{!user && <Link to="/signup?role=DRIVER" className={btn.ghost}>I am a driver</Link>}</div>
        </div>
      )}
    </div>
  )
}
