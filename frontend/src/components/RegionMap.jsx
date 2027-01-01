import { useMemo } from 'react'

// One country with its regions, drawn from the small shapes. Click a region to choose it.
// Keyboards and screen readers use the buttons next to it, so the drawing is one picture for them.
export default function RegionMap({ regions, active, hot, onHot, onPick, spots = [], label, className = '' }) {
  const draw = useMemo(() => {
    const all = regions.flatMap((r) => r.rings[0] ?? [])
    if (!all.length) return null
    // Countries on both sides of the date line (Fiji, Russia): the far part moves over
    const wide = Math.max(...all.map((p) => p[0])) - Math.min(...all.map((p) => p[0])) > 180
    const fix = (x) => (wide && x < 0 ? x + 360 : x)
    // Islands far away in the ocean must not make the country small: the frame holds nearly everything
    const sorted = (i) => regions.flatMap((r) => r.rings.flatMap((ring) => ring.map((p) => (i ? p[1] : fix(p[0]))))).sort((a, b) => a - b)
    const cut = (v) => { const a = v[Math.floor(v.length * 0.004)]; const b = v[Math.ceil(v.length * 0.996) - 1]; const pad = (b - a) * 0.06 + 0.02; return [a - pad, b + pad] }
    const [x0, x1] = cut(sorted(0))
    const [y0, y1] = cut(sorted(1))
    const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180)
    const s = 1000 / Math.max((x1 - x0) * k, y1 - y0)
    const at = (lng, lat) => [(fix(lng) - x0) * k * s, (y1 - lat) * s]
    return { w: (x1 - x0) * k * s, h: (y1 - y0) * s, at, paths: regions.map((r) => ({ id: r.id, name: r.name, d: r.rings.map((ring) => `M${ring.map(([x, y]) => at(x, y).map((n) => Math.round(n * 10) / 10).join(',')).join('L')}Z`).join('') })) }
  }, [regions])
  if (!draw) return <div className={`animate-pulse rounded-3xl bg-surface-2 ${className}`} />
  return (
    <svg viewBox={`0 0 ${draw.w} ${draw.h}`} role="img" aria-label={label} className={className} onMouseLeave={() => onHot?.(null)}>
      {draw.paths.map((p) => <path key={p.id} d={p.d} fill={p.id === active ? 'var(--brand)' : p.id === hot ? 'var(--accent)' : 'var(--brand-ui)'} fillOpacity={p.id === active || p.id === hot ? 1 : active ? 0.18 : 0.32} stroke="var(--bg)" strokeWidth="2.5" strokeLinejoin="round" className="cursor-pointer transition-[fill,fill-opacity] duration-150" onMouseEnter={() => onHot?.(p.id)} onClick={() => onPick?.(p.id === active ? null : p.id)}><title>{p.name}</title></path>)}
      {spots.map((s) => { const [x, y] = draw.at(s.lng, s.lat); return <circle key={s.id} cx={x} cy={y} r={9} fill="var(--accent)" stroke="var(--bg)" strokeWidth="2.5" pointerEvents="none" /> })}
    </svg>
  )
}
