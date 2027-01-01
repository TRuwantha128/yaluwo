import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Share2 } from 'lucide-react'
import { get } from '../../api/client'
import { Notice, PageLoader } from '../../components/form'
import { btn } from '../../components/ui'
import { formatDate } from '../../i18n/dates.js'
import { tr } from '../../i18n/runtime.js'
import { DISTRICT_SHAPES, MAP_VIEWBOX } from '../../lib/districtShapes'
import { DISTRICTS, districtUrl } from '../../lib/places'
import { frameOf, stampsFrom } from '../../lib/stamps'

const when = (d) => formatDate(new Date(`${String(d).slice(0, 10)}T00:00:00`), { month: 'short', year: 'numeric' })
const LOOKS = [['var(--brand)', -5], ['var(--danger)', 4], ['var(--accent)', -3], ['var(--success)', 6]]

// One round stamp: the shape of the district, its name and the month of the trip
function Stamp({ district: d, got, i }) {
  const [ink, turn] = LOOKS[i % LOOKS.length]
  return (
    <div className={`grid aspect-square w-full place-items-center rounded-full border-[3px] p-2 ${got ? 'border-double' : 'border-dashed border-line'}`} style={got ? { borderColor: ink, color: ink, transform: `rotate(${turn}deg)` } : undefined}>
      <svg viewBox={frameOf(d.id)} className="h-[62%] w-[62%]" aria-hidden="true"><path d={DISTRICT_SHAPES[d.id].d} fill={got ? 'currentColor' : 'var(--line)'} /></svg>
    </div>
  )
}

export default function StampsPage() {
  const [stamps, setStamps] = useState(null)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  useEffect(() => { get('/me/stamps').then((r) => setStamps(stampsFrom(r.trips))).catch((e) => setError(e.message)) }, [])
  if (error) return <div className="wrap pt-32"><Notice tone="danger">{error}</Notice></div>
  if (!stamps) return <PageLoader />
  const n = Object.keys(stamps).length
  const share = async () => {
    const text = tr(`I have ${n} of 25 district stamps in Sri Lanka. Travel with me on Yaluwo!`)
    const url = window.location.origin
    try {
      if (navigator.share) await navigator.share({ text, url })
      else { await navigator.clipboard.writeText(`${text} ${url}`); setCopied(true); setTimeout(() => setCopied(false), 2500) }
    } catch { /* closed without sharing */ }
  }
  return (
    <div className="wrap max-w-6xl pb-20 pt-28">
      <div className="grid items-start gap-10 lg:grid-cols-[1fr_320px]">
        <div>
          <h1 className="text-[clamp(2.2rem,5vw,3.6rem)]">My travel stamps</h1>
          <p className="mt-3 max-w-2xl text-lg text-muted">One stamp for each district. Check in on a trip, and when the trip ends you get the stamps of its stops.</p>
          <p className="mt-6 text-3xl font-bold tracking-tight">{`${n} of 25 districts`}</p>
          <div className="mt-3 h-3 max-w-md overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label="Districts visited" aria-valuemin={0} aria-valuemax={25} aria-valuenow={n}><div className="h-full rounded-full bg-brand" style={{ width: `${(n / 25) * 100}%` }} /></div>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link to="/trips" className={n ? btn.ghost : btn.primary}>{n ? 'Find the next trip' : 'Find your first trip'}</Link>
            {n > 0 && <button onClick={share} className={btn.primary}><Share2 className="h-4 w-4" /> <span>{copied ? 'Copied' : 'Share'}</span></button>}
          </div>
        </div>
        <svg viewBox={MAP_VIEWBOX} role="img" aria-label="Map with the districts you visited" className="mx-auto h-72 lg:h-96">
          {DISTRICTS.map((d) => <path key={d.id} d={DISTRICT_SHAPES[d.id].d} fill={stamps[d.id] ? 'var(--accent)' : 'var(--surface-2)'} stroke="var(--muted)" strokeWidth="0.8" strokeLinejoin="round" />)}
        </svg>
      </div>
      <ul className="mt-12 grid grid-cols-3 gap-x-4 gap-y-8 sm:grid-cols-4 lg:grid-cols-6">
        {[...DISTRICTS].sort((a, b) => Number(Boolean(stamps[b.id])) - Number(Boolean(stamps[a.id]))).map((d, i) => {
          const got = stamps[d.id]
          return (
            <li key={d.id} className="text-center">
              <Link to={got ? `/trips/${got.code}` : districtUrl(d.id)} className="group block">
                <span className="mx-auto block max-w-32"><Stamp district={d} got={got} i={i} /></span>
                <span className={`mt-3 block font-bold leading-tight group-hover:underline ${got ? '' : 'text-muted'}`}>{d.name}</span>
                <span className="block text-sm text-muted">{got ? when(got.date) : 'Not yet'}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
