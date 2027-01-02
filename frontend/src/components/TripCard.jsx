import { Link } from 'react-router-dom'
import { Heart } from 'lucide-react'
import { tr } from '../i18n/runtime.js'
import About from './About'
import { Avatar, Cover } from './ui'
import { dateRange, rs, tripDays } from '../lib/format'
import { countryLabel } from '../lib/abroad'
import { Flag } from './Flag'
import { AwayCover } from './WorldPhoto'
import { useConfig, vehicleName } from '../config/useConfig'

// A trip: its photo, then the facts people compare. No box around it, the photo is the card.
export default function TripCard({ trip: t, preview = false }) {
  const config = useConfig()
  const left = t.seatsLeft ?? Math.max(0, t.seats - t.members.length)
  const Wrapper = preview ? 'div' : Link
  const away = t.country && t.country !== 'LK'
  const names = t.stops.map((s) => s.name)

  return (
    <Wrapper to={preview ? undefined : `/trips/${t.id}`} className="group block">
      <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-surface-2">
        {away && !t.cover ? <AwayCover trip={t} small /> : <Cover src={t.cover} kind={t.stops[1]?.kind ?? t.stops[0]?.kind} alt={t.title} />}
        {away && <span className="absolute bottom-3 start-3 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm font-semibold text-night"><Flag cc={t.country} className="w-5" /> <span translate="no">{countryLabel(t.country)}</span></span>}
        {t.match != null && !preview && <span className="absolute end-3 top-3 rounded-full bg-white px-3 py-1 text-sm font-bold text-night">{t.match}% match</span>}
        {t.circle && !t.deal && <span translate="no" className="absolute bottom-3 start-3 max-w-[calc(100%-1.5rem)] truncate rounded-full bg-white px-3 py-1 text-sm font-semibold text-night">{t.circle.name}</span>}
        {t.campus && !t.deal && <span className="absolute bottom-3 start-3 max-w-[calc(100%-1.5rem)] truncate rounded-full bg-white px-3 py-1 text-sm font-semibold text-night">{t.campus.name}</span>}
        {t.deal && <span className="absolute bottom-3 start-3 rounded-full bg-accent px-3 py-1 text-sm font-bold text-on-accent">{`Empty van, ${t.deal.saves}% less`}</span>}
        {t.womenOnly && <span className="absolute start-3 top-3 rounded-full bg-white px-3 py-1 text-sm font-semibold text-night">Women only</span>}
      </div>
      <div className="mt-3.5 flex items-start justify-between gap-4">
        <h3 className="line-clamp-2 text-lg font-bold leading-snug group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">{t.title}</h3>
        <p className="shrink-0 text-end leading-snug">{t.price ? <><b className="text-lg">{rs(Math.round(t.price))}</b><span className="block text-sm text-muted">{left > 0 ? 'each, if full' : 'each, about'}</span><About rs={t.price} /></> : <span className="text-sm text-muted">{away ? 'Own flight' : 'Price after offers'}</span>}</p>
      </div>
      <p className="mt-0.5 truncate text-muted">{names.length > 1 ? `${names[0]} to ${names.at(-1)}${names.length > 2 ? `, via ${names.slice(1, -1).join(', ')}` : ''}` : names[0]}</p>
      <p className="mt-0.5 text-muted">{dateRange(t.startDate, t.stops)}, <span>{tripDays(t.stops) === 1 ? '1 day' : `${tripDays(t.stops)} days`}</span>{t.vehicle ? `, ${vehicleName(config, t.vehicle).toLowerCase()}` : ''}</p>
      {!preview && t.languages?.length > 0 && <p className="mt-0.5 text-sm text-muted"><span>{`Speaks ${t.languages.slice(0, 3).map(tr).join(', ')}`}</span></p>}
      {!preview && t.likes?.length > 0 && <p className="mt-1.5 flex items-start gap-1.5 text-sm font-semibold text-brand"><Heart className="mt-0.5 h-4 w-4 shrink-0" /> <span>{`You like: ${t.likes.slice(0, 3).map(tr).join(', ')}`}</span></p>}
      <div className="mt-3 flex items-center gap-3">
        <span className="flex -space-x-2">{t.members.slice(0, 5).map((m, i) => <Avatar key={(m.memberId ?? m.name) + '-' + i} name={m.name} i={i} size="h-8 w-8 text-xs" />)}</span>
        <span className="text-sm font-semibold">{left > 0 ? `${left} of ${t.seats} seats left` : 'Full'}</span>
      </div>
    </Wrapper>
  )
}
