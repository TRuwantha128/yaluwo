import { Link } from 'react-router-dom'
import { TrainFront } from 'lucide-react'
import { formatDate } from '../i18n/dates.js'
import { minus, trainPart, trainsOn } from '../lib/trains'

// The trains of one day, one line for each
export function TrainList({ date, to }) {
  return (
    <ul className="space-y-3">{trainsOn(date, to).map((t) => (
      <li key={t.no} className="rounded-3xl bg-surface p-5 ring-1 ring-line">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-lg font-bold">{t.name ? <span>{t.name}, train {t.no}</span> : <span>Train {t.no}</span>}</p>
          <p className="text-sm text-muted">{t.reserved ? 'Reserved seats only. Book early' : 'Buy the ticket at the station on the day'}</p>
        </div>
        <ol className="mt-4 sm:flex">{t.times.map(([station, time], i) => (
          <li key={station} className="relative flex items-baseline gap-3 pb-4 ps-7 last:pb-0 sm:block sm:flex-1 sm:pb-0 sm:ps-0 sm:pt-5 sm:last:flex-none">
            {i < t.times.length - 1 && <span className="absolute -bottom-2 start-[5px] top-3 w-0.5 bg-line sm:bottom-auto sm:start-1.5 sm:end-0 sm:top-[5px] sm:h-0.5 sm:w-auto" aria-hidden />}
            <span className="absolute start-0 top-1.5 h-3 w-3 rounded-full bg-brand sm:top-0" aria-hidden />
            <b className="block tabular-nums">{time}</b><span className="block text-sm text-muted sm:pe-2">{station}</span>
          </li>
        ))}</ol>
      </li>
    ))}</ul>
  )
}

// On the trip page, when part of the route follows the hill railway
export function TrainHint({ trip }) {
  const part = trainPart(trip)
  if (!part || ['CANCELLED', 'COMPLETED', 'CLOSED'].includes(trip.status)) return null
  const first = part.date && trainsOn(part.date, part.to)[0]
  return (
    <div className="mt-5 rounded-2xl bg-brand-soft p-4">
      <p className="flex items-center gap-2.5 font-bold"><TrainFront className="h-5 w-5 text-brand" /> <span>You can do part of this by train</span></p>
      <p className="mt-1.5 text-sm">{part.to === 'badulla' ? 'The famous ride from Nanu Oya to Ella takes about two and a half hours. Your driver can take the bags and meet you at Ella.' : 'The famous ride from Ella to Nanu Oya takes about two and a half hours. Your driver can take the bags and meet you at Nanu Oya.'}</p>
      {part.viaKandy && <p className="mt-1.5 text-sm">No train runs between Kandy and Nanu Oya now. That part is by road, about 3 hours.</p>}
      {first && <p className="mt-1.5 text-sm font-semibold">{formatDate(part.date, { weekday: 'long', day: 'numeric', month: 'long' })}: first train {first.times[part.to === 'badulla' ? 0 : 1][1]}{part.viaKandy && part.to === 'badulla' ? <span className="font-normal">. Leave Kandy by {minus(first.times[0][1], 210)}</span> : null}</p>}
      <Link to={part.date ? `/train?date=${part.date}&to=${part.to}` : '/train'} className="mt-2 inline-block text-sm font-semibold text-brand underline underline-offset-4">All trains and how to get a ticket</Link>
    </div>
  )
}
