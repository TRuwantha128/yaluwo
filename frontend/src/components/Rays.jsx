import { useId } from 'react'

// Lines from far away that meet in one place on the edge of the Earth: the sign of Yaluwo, drawn small.
// `seed` moves the meeting place, so every page has its own.
const C = [470, 790]
const RADIUS = 560
const on = (deg, up = 0) => { const a = (deg * Math.PI) / 180; return [C[0] + Math.sin(a) * (RADIUS + up), C[1] - Math.cos(a) * (RADIUS + up)] }
const line = (from, to) => { const [a, b] = [on(from), on(to)]; const m = on((from + to) / 2, 60 + Math.abs(from - to) * 4.6); return `M${a[0].toFixed(1)} ${a[1].toFixed(1)}Q${m[0].toFixed(1)} ${m[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}` }

export default function Rays({ seed = '', className = '' }) {
  const id = useId()
  const n = [...String(seed)].reduce((a, x) => (a * 31 + x.charCodeAt(0)) % 9973, 7)
  const meet = -4 + (n % 15)
  const from = [meet - 34 - (n % 6), meet - 19 - (n % 4), meet + 15 + (n % 5), meet + 27 + (n % 7)]
  const [x, y] = on(meet)
  return (
    <svg viewBox="0 0 900 420" preserveAspectRatio="xMaxYMax slice" aria-hidden="true" className={className}>
      <defs>
        <radialGradient id={`${id}g`} gradientUnits="userSpaceOnUse" cx={C[0]} cy={C[1]} r={RADIUS + 130}><stop offset={RADIUS / (RADIUS + 130)} stopColor="var(--ray-2)" stopOpacity="0.5" /><stop offset={(RADIUS + 34) / (RADIUS + 130)} stopColor="var(--ray-2)" stopOpacity="0.13" /><stop offset="1" stopColor="var(--ray-2)" stopOpacity="0" /></radialGradient>
        <linearGradient id={`${id}e`} x1="0" y1="0" x2="0.35" y2="1"><stop stopColor="color-mix(in oklab, var(--c) 78%, #1467a0)" /><stop offset="0.16" stopColor="color-mix(in oklab, var(--c) 40%, #071a2c)" /><stop offset="0.4" stopColor="var(--sky)" /></linearGradient>
      </defs>
      {Array.from({ length: 26 }, (_, i) => <circle key={i} cx={(i * 197 + n) % 900} cy={(i * 83 + n * 3) % 300} r={i % 5 ? 0.9 : 1.5} fill="#fff" opacity={0.25 + (i % 4) * 0.14} />)}
      <circle cx={C[0]} cy={C[1]} r={RADIUS + 130} fill={`url(#${id}g)`} />
      <circle cx={C[0]} cy={C[1]} r={RADIUS} fill={`url(#${id}e)`} />
      {from.map((f, i) => <g key={i} fill="none" strokeLinecap="round"><path d={line(f, meet)} stroke={i % 2 ? 'var(--ray)' : 'var(--ray-2)'} strokeWidth="6" opacity="0.14" /><path d={line(f, meet)} pathLength="1" className="fly" style={{ animationDelay: `${i * 0.16}s` }} stroke={i % 2 ? 'var(--ray)' : 'var(--ray-2)'} strokeWidth="1.8" /></g>)}
      <circle cx={x} cy={y} r="30" fill="none" stroke="var(--ray)" strokeWidth="1.5" className="ping" />
      <circle cx={x} cy={y} r="11" fill="var(--ray)" opacity="0.3" /><circle cx={x} cy={y} r="4.5" fill="#fff" />
    </svg>
  )
}
