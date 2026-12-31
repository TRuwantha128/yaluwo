import { MONTHS, goodMonths, seasonText } from '../helper/season'

// The twelve months, with the good ones filled in
export default function SeasonBar({ place, className = '' }) {
  const good = goodMonths(place)
  const now = new Date().getMonth() + 1
  return (
    <div className={className} role="img" aria-label={`Usually best: ${seasonText(place)}`}>
      <div className="grid grid-cols-12 gap-1">
        {MONTHS.map((m, i) => (
          <span key={m} title={m} className={`grid h-8 place-items-center rounded-md text-xs font-semibold ${good.includes(i + 1) ? 'bg-brand text-on-brand' : 'bg-surface-2 text-muted'} ${i + 1 === now ? 'outline-2 outline-offset-2 outline-ink' : ''}`}>{m[0]}</span>
        ))}
      </div>
    </div>
  )
}
