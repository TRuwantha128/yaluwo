import { Link } from 'react-router-dom'
import { PickButton } from '../places'
import { Flag } from '../World'
import { placeUrl } from '../../lib/places'

// A place in Sri Lanka, drawn like the places of the other countries beside it
export default function PlaceTile({ place: p, eager = false }) {
  const photo = p.photos?.[0]
  return (
    <article className="group relative">
      <Link to={placeUrl(p)} className="block">
        <span className="block aspect-[4/3] overflow-hidden rounded-3xl bg-surface-2" style={{ backgroundColor: photo?.c }}>{photo && <img src={photo.sm} alt="" loading={eager ? 'eager' : 'lazy'} className="h-full w-full object-cover transition-transform group-hover:scale-[1.03] motion-reduce:transform-none" />}</span>
        <h2 className="mt-3 font-bold leading-snug group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4 sm:mt-3.5 sm:text-lg">{p.name}</h2>
        <p className="mt-1 flex items-center gap-2 text-muted"><Flag cc="LK" className="w-5" /> <span>Sri Lanka</span></p>
      </Link>
      <PickButton place={p} size="sm" className="absolute end-3 top-3" />
    </article>
  )
}
