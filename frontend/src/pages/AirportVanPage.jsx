import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Clock, MapPin, PlaneLanding, Trash2, Users } from 'lucide-react'
import { del, get, post } from '../api/client'
import { useAuth } from '../auth/AuthProvider'
import PageHero from '../components/PageHero'
import { Field, Notice, PageLoader, input, useAction } from '../components/form'
import { btn } from '../components/ui'
import { formatDate } from '../i18n/dates.js'
import { plusDays } from '../lib/abroad'
import { rs } from '../lib/format'
import { todayLK } from '../lib/sun'
import PlaceSearch from '../maps/PlaceSearch'

const day = (ymd) => formatDate(new Date(`${ymd}T00:00:00`), { weekday: 'short', day: 'numeric', month: 'short' })

function Landing({ a: x, minDays, done, busy }) {
  const a = useAction()
  const navigate = useNavigate()
  const [seats, setSeats] = useState(4)
  const people = x.others.reduce((n, o) => n + o.people, 0)
  const start = () => a.run(async () => {
    const { code } = await post(`/airport-van/${x.id}/van`, { seats })
    const r = await post(`/trips/${code}/submit`, {})
    navigate(r.status === 'DRAFT' ? `/trips/${code}/edit` : `/trips/${code}${r.status === 'UNDER_REVIEW' ? '?review=1' : '?published=1'}`)
  })
  const soon = x.lands.slice(0, 10) < plusDays(todayLK(), minDays)
  return (
    <li className="rounded-4xl bg-surface p-6 ring-1 ring-line md:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-2xl font-bold"><PlaneLanding className="h-6 w-6 text-brand" /> <span translate="no">{x.lands.slice(11)}</span><span className="text-lg font-semibold text-muted">{day(x.lands.slice(0, 10))}</span></p>
          <p className="mt-1 flex flex-wrap gap-x-4 text-muted"><span translate="no">{x.airport}{x.flightNo ? `, ${x.flightNo}` : ''}</span><span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" /> <span>{x.place.name}</span></span><span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4" /> <span>{x.people === 1 ? '1 person' : `${x.people} people`}</span></span></p>
        </div>
        <button type="button" disabled={busy} onClick={() => done(x.id)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-danger"><Trash2 className="h-4 w-4" /> <span>Remove</span></button>
      </div>
      {x.trip ? <Link to={`/trips/${x.trip.code}`} className={`${btn.primary} mt-5`}><span>See your shared van</span> <ArrowRight className="h-4 w-4" /></Link> : (
        <>
          {x.rides.length > 0 && <><h3 className="mt-6 font-bold">Vans that fit</h3><ul className="mt-3 space-y-3">{x.rides.map((r) => <li key={r.code}><Link to={`/trips/${r.code}`} className="flex items-center gap-4 rounded-3xl bg-brand-soft p-4 hover:underline"><span className="min-w-0 flex-1"><b className="block">{r.route.join(', ')}</b><span className="text-sm text-muted"><span>{`Leaves at ${r.leaves.slice(11)}, ${r.waitMinutes} minutes after you land.`}</span> <span>{r.seatsLeft === 1 ? '1 seat left' : `${r.seatsLeft} seats left`}</span></span></span>{r.price > 0 && <span className="text-end"><b>{rs(Math.round(r.price))}</b><span className="block text-xs text-muted">each, if full</span></span>}<ArrowRight className="h-5 w-5 shrink-0" /></Link></li>)}</ul></>}
          {people > 0 && <p className="mt-5 flex gap-3 rounded-3xl bg-accent-soft p-4"><Clock className="mt-0.5 h-5 w-5 shrink-0" /><span><b>{people === 1 ? 'One more person lands near your time and goes your way.' : `${people} more people land near your time and go your way.`}</b> <span>{`They land at ${[...new Set(x.others.map((o) => o.lands))].join(', ')}. Start a van, and they get a message.`}</span></span></p>}
          {!x.rides.length && !people && <p className="mt-5 text-muted">Nobody fits yet. Start a van: people who add a landing later will see it, and it is on the trip board too.</p>}
          {soon ? <p className="mt-5 text-sm text-muted">{`A new van needs ${minDays} days, so others can join and a driver can say yes. You can still join a van above.`}</p> : (
            <div className="mt-5 flex flex-wrap items-end gap-3"><Field label="Seats in the van"><select value={seats} onChange={(e) => setSeats(Number(e.target.value))} className={`${input} !w-32`}>{[2, 3, 4, 5, 6, 8, 10].filter((n) => n > x.people).map((n) => <option key={n}>{n}</option>)}</select></Field><button type="button" disabled={a.busy} onClick={start} className={btn.primary}>Start a shared van</button></div>
          )}
          {a.error && <Notice tone="danger" className="mt-4">{a.error}</Notice>}
        </>
      )}
    </li>
  )
}

export default function AirportVanPage() {
  const { user, ready } = useAuth()
  const [d, setD] = useState(null)
  const a = useAction()
  const [f, setF] = useState({ airport: 'CMB', date: '', time: '', flightNo: '', people: 1, place: null })
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? e.target.value : e }))
  useEffect(() => { if (ready) get('/airport-van').then(setD).catch(() => setD({ airports: [{ code: 'CMB', name: 'Colombo' }], arrivals: [], minDays: 5 })) }, [ready, user?.id])
  const add = (e) => {
    e.preventDefault()
    a.run(async () => { const r = await post('/airport-van', { airport: f.airport, lands: `${f.date}T${f.time}`, flightNo: f.flightNo, people: Number(f.people), place: { name: f.place.name, lat: f.place.lat, lng: f.place.lng, ref: f.place.placeRef ?? null } }); setD((x) => ({ ...x, ...r })); setF((x) => ({ ...x, place: null, flightNo: '' })) })
  }
  const done = (id) => a.run(async () => { const r = await del(`/airport-van/${id}`); setD((x) => ({ ...x, ...r })) })
  return (
    <div className="pb-20">
      <PageHero photo="negombo" title="Share a van from the airport" text="Tell us when you land and where you go. We look for people who land at about the same time and go the same way. One checked driver, one van, and everyone pays a part." />
      <div className="wrap mt-10">
        {!d ? <PageLoader /> : !user ? (
          <div className="rounded-4xl bg-surface-2 p-6 md:p-10"><h2 className="text-2xl font-bold">How it works</h2><ol className="mt-4 list-decimal space-y-2 ps-6"><li>Add your landing. Others see only the time and the place, never your name.</li><li>Join a van that fits, or start one.</li><li>A checked driver waits in the arrivals hall. You pay your part on Yaluwo.</li></ol><div className="mt-6 flex flex-wrap gap-3"><Link to="/login?next=%2Fairport-van" className={btn.primary}>Log in</Link><Link to="/signup" className={btn.ghost}>Create my account</Link></div></div>
        ) : (
          <>
            {d.arrivals.length > 0 && <ul className="mb-10 space-y-5">{d.arrivals.map((x) => <Landing key={x.id} a={x} minDays={d.minDays} done={done} busy={a.busy} />)}</ul>}
            <form onSubmit={add} className="rounded-4xl bg-surface-2 p-6 md:p-8">
              <h2 className="text-2xl font-bold">{d.arrivals.length ? 'Add another landing' : 'When do you land?'}</h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Field label="Airport"><select value={f.airport} onChange={set('airport')} className={input} translate="no">{d.airports.map((x) => <option key={x.code} value={x.code}>{x.code}, {x.name}</option>)}</select></Field>
                <Field label="Day" error={a.fields.lands}><input type="date" min={todayLK()} value={f.date} onChange={set('date')} className={input} /></Field>
                <Field label="Landing time" hint="Sri Lanka time"><input type="time" value={f.time} onChange={set('time')} className={input} /></Field>
                <Field label="Flight number" hint="if you know it" error={a.fields.flightNo}><input value={f.flightNo} onChange={set('flightNo')} maxLength={10} placeholder="UL 504" className={input} /></Field>
                <div className="sm:col-span-2 lg:col-span-3"><span className="mb-1.5 block text-sm font-semibold">Where do you go?</span>{f.place ? <p className="flex h-12 items-center justify-between rounded-2xl bg-surface px-4 font-semibold ring-1 ring-line"><span>{f.place.name}</span><button type="button" onClick={() => setF({ ...f, place: null })} className="text-sm text-brand underline">Change</button></p> : <PlaceSearch onSelect={set('place')} placeholder="Galle, Ella, Sigiriya…" />}</div>
                <Field label="How many people?"><input type="number" min="1" max="12" value={f.people} onChange={set('people')} className={input} /></Field>
              </div>
              {a.error && <Notice tone="danger" className="mt-4">{a.error}</Notice>}
              <button disabled={a.busy || !f.date || !f.time || !f.place} className={`${btn.primary} mt-6`}>Look for people</button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
