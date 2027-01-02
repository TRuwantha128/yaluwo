import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Copy, CopyPlus, MessageCircle } from 'lucide-react'
import { get } from '../api/client'
import { PageLoader } from '../components/form'
import { btn } from '../components/ui'
import { PLACE_BY_ID, photoNear } from '../lib/places'
import { carbonSaved } from '../lib/green'
import { tr } from '../i18n/runtime.js'
import { formatDate } from '../i18n/dates.js'
import { dayAfter, dayPlaces } from '../lib/rain'
import Replay from '../components/Replay'
import RouteMap from '../maps/RouteMap'

const placePhoto = (s, n = 0) => {
  const all = PLACE_BY_ID[s.placeRef]?.photos ?? []
  return all.length ? all[n % all.length].src : photoNear(s)
}

// What a group shares after its trip: no login, no names (workflow: reviews and sharing)
export default function StoryPage() {
  const { token } = useParams()
  const [s, setS] = useState(null)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    const robots = Object.assign(document.createElement('meta'), { name: 'robots', content: 'noindex' })
    document.head.append(robots)
    get(`/story/${token}`).then(setS).catch((e) => setError(e.status === 404 ? 'This story is closed. Ask the person who sent it for a new link.' : e.message))
    return () => robots.remove()
  }, [token])
  useEffect(() => { if (s) document.title = `${s.title} | Yaluwo` }, [s])
  const days = useMemo(() => {
    if (!s) return []
    return dayPlaces(s.stops).map((stop, i) => ({ n: i + 1, stop, date: dayAfter(s.startDate, i), photos: s.photos.filter((p) => p.day === i + 1) }))
  }, [s])
  if (error) return <div className="mx-auto max-w-xl px-5 pb-20 pt-32"><h1 className="text-3xl">Nothing to show</h1><p className="mt-3 text-lg text-muted">{error}</p></div>
  if (!s) return <PageLoader />
  const names = s.stops.map((x) => tr(x.name)).filter((n, i, all) => n !== all[i - 1])
  const cover = s.photos[0]?.url ?? placePhoto(s.stops.at(-1))
  const green = carbonSaved({ km: s.km, people: s.people, vehicle: s.vehicle })
  const url = window.location.href
  return (
    <article>
      <header className="relative flex min-h-[78svh] items-end bg-night text-white">
        {cover && <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover" />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/20" />
        <div className="wrap relative max-w-5xl pb-12 pt-32">
          <h1 className="max-w-3xl text-[clamp(2.4rem,7vw,5rem)] leading-[1.02]" translate="no">{s.title}</h1>
          <p className="mt-4 max-w-2xl text-lg">{names.join(', ')}</p>
          <Link to={`/trips/new?story=${token}`} className="order-last mt-6 inline-flex items-center gap-2 rounded-2xl bg-white px-6 py-3 font-semibold text-black"><CopyPlus className="h-4 w-4" /> <span>Copy this trip</span></Link>
          <p className="mt-1">{formatDate(s.startDate, { day: 'numeric', month: 'long' })} – {formatDate(s.endDate, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        </div>
      </header>
      <div className="wrap max-w-5xl pb-20">
        {s.intro && <p className="max-w-2xl whitespace-pre-line py-12 text-xl leading-relaxed" translate="no">{s.intro}</p>}
        <p className={`text-2xl font-semibold leading-snug ${s.intro ? '' : 'pt-12'}`}>{s.people} people shared the road for {s.km.toLocaleString('en-LK')} km over {days.length} days.{green ? <> <span className="text-success">Travelling together saved about {green.kg} kg of CO₂.</span></> : null}</p>
        <h2 className="mb-4 mt-12 text-3xl">Watch the trip again</h2>
        <Replay stops={s.stops} startDate={s.startDate} photos={s.photos} />
        <RouteMap stops={s.stops} className="mt-8 h-[340px] rounded-3xl ring-1 ring-line md:h-[440px]" />
        {days.map((d) => (
          <section key={d.n} className="mt-14">
            <h2 className="text-3xl">Day {d.n}, {d.stop.name}</h2>
            <p className="mt-1 text-muted">{formatDate(d.date, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            {d.photos.length > 0 ? (
              <div className="mt-5 columns-1 gap-4 sm:columns-2">{d.photos.map((p) => <figure key={p.id} className="mb-4 break-inside-avoid"><img src={p.url} alt={p.caption ?? ''} width={p.w} height={p.h} loading="lazy" className="h-auto w-full rounded-3xl bg-surface-2" />{p.caption && <figcaption className="mt-2 text-sm text-muted" translate="no">{p.caption}</figcaption>}</figure>)}</div>
            ) : placePhoto(d.stop, d.n) && <figure className="mt-5"><img src={placePhoto(d.stop, d.n)} alt="" loading="lazy" className="max-h-[420px] w-full rounded-3xl object-cover" /><figcaption className="mt-2 text-sm text-muted">A photo of the area, not from this group</figcaption></figure>}
          </section>
        ))}
        <div className="mt-16 flex flex-wrap items-center justify-between gap-5 rounded-3xl bg-brand-soft p-7">
          <div><p className="text-xl font-bold">Travel this route with your own group</p><p className="mt-1 text-muted">The places, the nights and the times are copied. You choose the date and the people.</p></div>
          <div className="flex flex-wrap gap-2"><Link to={`/trips/new?story=${token}`} className={btn.primary}><CopyPlus className="h-4 w-4" /> <span>Copy this trip</span></Link><Link to="/trips" className={btn.ghost}>Find trips</Link></div>
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <a href={`https://wa.me/?text=${encodeURIComponent(`${s.title}\n${url}`)}`} target="_blank" rel="noreferrer" className={btn.ghost}><MessageCircle className="h-4 w-4" /> <span>WhatsApp</span></a>
          <button onClick={async () => { await navigator.clipboard?.writeText(url); setCopied(true) }} className={btn.ghost}><Copy className="h-4 w-4" /> <span>{copied ? 'Copied' : 'Copy link'}</span></button>
        </div>
        <p className="mt-6 text-sm text-muted">Are you in a photo and want it removed? <Link to="/help" className="font-semibold underline">Tell Yaluwo</Link>, and send the address of this page.</p>
      </div>
    </article>
  )
}
