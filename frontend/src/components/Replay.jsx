import { useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import { useRoadRoute } from '../maps/useRoadRoute'
import { formatDate } from '../i18n/dates.js'
import { tr } from '../i18n/runtime.js'
import { DISTRICT_SHAPES, project } from '../lib/districtShapes'
import { isAway } from '../lib/abroad'
import { PLACE_BY_ID, photoNear } from '../lib/places'
import { routeLine } from '../lib/polyline'
import { dayAfter } from '../lib/rain'
import { lengthOf, measure, stepAt, steps } from '../lib/replay'

const SHAPES = Object.entries(DISTRICT_SHAPES)
const isCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.hasAttribute('data-calm')

// The finished trip once more: the road draws itself, and the photos come up at each stop
// The film is drawn on our own map of Sri Lanka
export default function Replay(props) {
  return isAway(props.stops) ? null : <Film {...props} />
}
function Film({ stops, startDate, photos = [] }) {
  const { route } = useRoadRoute(stops)
  const [t, setT] = useState(0)
  const [on, setOn] = useState(false)
  const last = useRef(0)
  const calm = useMemo(isCalm, [])
  const list = useMemo(() => steps({ stops, photos, calm }), [stops, photos, calm])
  const end = lengthOf(list)
  const way = useMemo(() => {
    const pts = routeLine(route, stops).map(([lng, lat]) => project(lat, lng))
    const at = stops.map((s) => project(s.lat, s.lng))
    const all = [...pts, ...at]
    const [x0, x1, y0, y1] = [Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0])), Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[1]))]
    // A little air around the route, never closer than about 50 km
    const size = Math.max(x1 - x0, (y1 - y0) * 1.1, 48) * 1.35
    const h = size / 1.1
    return { pts, at, size, box: `${(x0 + x1 - size) / 2} ${(y0 + y1 - h) / 2} ${size} ${h}`, ...measure(pts, at) }
  }, [route, stops])

  useEffect(() => {
    if (!on) return
    let id
    last.current = performance.now()
    const tick = (now) => {
      const d = now - last.current
      last.current = now
      setT((x) => Math.min(end, x + d))
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [on, end])
  useEffect(() => { if (t >= end) setOn(false) }, [t, end])
  useEffect(() => { photos.forEach((p) => { new Image().src = p.url }) }, [photos])

  if (stops.length < 2) return null
  const now = stepAt(list, t)
  const share = now.kind === 'stop' ? way.marks[now.stop] : way.marks[now.stop] + (way.marks[now.stop + 1] - way.marks[now.stop]) * (now.part * now.part * (3 - 2 * now.part))
  const here = stops[now.stop]
  const van = way.point(share)
  const u = way.size / 100
  // On the road the last picture stays, a little darker
  const shown = now.kind === 'stop' ? now : { ...list.findLast((x) => x.kind === 'stop' && x.stop === now.stop), part: 1 }
  const pic = shown.photos[Math.min(shown.photos.length - 1, Math.floor(shown.part * shown.photos.length))]
  const area = !pic && (PLACE_BY_ID[here.placeRef]?.photos?.[0]?.sm ?? photoNear(here))
  const day = now.days?.[0]
  return (
    <div className="no-print overflow-hidden rounded-3xl bg-surface-2">
      <div className="grid md:grid-cols-[1.25fr_1fr]">
        <svg viewBox={way.box} role="img" aria-label="Map of the trip" className="aspect-[1.1] w-full bg-[color-mix(in_oklab,var(--brand)_9%,var(--surface))]">
          {SHAPES.map(([id, s]) => <path key={id} d={s.d} fill="var(--surface)" stroke="var(--line)" strokeWidth={u * 0.35} strokeLinejoin="round" />)}
          <polyline points={way.pts.map((p) => p.join()).join(' ')} fill="none" stroke="var(--muted)" strokeOpacity="0.4" strokeWidth={u * 0.9} strokeDasharray={`${u * 1.4} ${u * 1.8}`} strokeLinecap="round" />
          <polyline points={way.pts.map((p) => p.join()).join(' ')} pathLength="1" fill="none" stroke="var(--accent)" strokeWidth={u * 1.5} strokeDasharray={`${share} 2`} strokeLinejoin="round" />
          {way.at.map(([x, y], i) => {
            const been = way.marks[i] <= share + 1e-6
            return <g key={i}><circle cx={x} cy={y} r={u * 1.7} fill={been ? 'var(--brand)' : 'var(--surface)'} stroke="var(--brand)" strokeWidth={u * 0.5} /><text x={x} y={y - u * 3.4} textAnchor="middle" fontSize={u * 3.9} fontWeight="700" fill="var(--ink)" stroke="var(--surface)" strokeWidth={u * 1.1} paintOrder="stroke" opacity={been ? 1 : 0.55}>{tr(stops[i].name)}</text></g>
          })}
          <circle cx={van[0]} cy={van[1]} r={u * 2.6} fill="var(--accent)" stroke="var(--surface)" strokeWidth={u * 0.9} />
        </svg>
        <div className="relative min-h-64 bg-night text-white">
          {(pic || area) && <img key={pic?.id ?? area} src={pic?.url ?? area} alt={pic?.caption ?? ''} className={`absolute inset-0 h-full w-full object-cover ${now.kind === 'drive' ? 'brightness-50' : ''}`} />}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-5">
            {now.kind === 'stop' ? <p className="text-2xl font-bold tracking-tight">{here.name}</p> : <p className="text-2xl font-bold tracking-tight">{`On the way to ${tr(stops[now.stop + 1].name)}`}</p>}
            {now.kind === 'stop' && day && <p><span>{`Day ${day}`}</span>, <span>{formatDate(dayAfter(startDate, day - 1), { weekday: 'long', day: 'numeric', month: 'long' })}</span></p>}
            {now.kind === 'stop' && pic?.caption && <p className="mt-1" translate="no">{pic.caption}</p>}
            {now.kind === 'stop' && area && <p className="mt-1 text-sm">A photo of the area, not from this group</p>}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-4 p-4">
        <button type="button" onClick={() => { if (t >= end) setT(0); setOn(!on) }} className="inline-flex shrink-0 items-center gap-2 rounded-full bg-brand px-5 py-3 font-semibold text-on-brand hover:bg-brand-strong">{on ? <Pause className="h-5 w-5" /> : t >= end ? <RotateCcw className="h-5 w-5" /> : <Play className="h-5 w-5" />} <span>{on ? 'Pause' : t >= end ? 'Again' : 'Play'}</span></button>
        <input type="range" min={0} max={end} step={100} value={t} onChange={(e) => { setOn(false); setT(Number(e.target.value)) }} aria-label="Place in the trip" aria-valuetext={tr(here.name)} className="h-8 w-full accent-[var(--brand)]" />
      </div>
    </div>
  )
}
