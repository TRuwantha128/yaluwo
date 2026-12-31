import { tr } from '../i18n/runtime.js'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { Check, ChevronRight, Plus } from 'lucide-react'
import { Cover } from './ui'
import { DISTRICT_BY_ID, coverOf, placeUrl } from '../lib/places'
import { tripPicks, useTripPicks, pickKey } from '../hooks/useTripPicks'

// A photo from public/media/destinations. Shows the photo's own colour while it loads.
export function Photo({ photo, alt = '', large = false, className = '', eager = false }) {
  const [loaded, setLoaded] = useState(false)
  return (
    <img
      src={large ? photo.src : photo.sm}
      alt={alt}
      width={photo.w}
      height={photo.h}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onLoad={() => setLoaded(true)}
      style={{ backgroundColor: photo.c }}
      className={`h-full w-full object-cover transition-opacity duration-500 ${loaded ? 'opacity-100' : 'opacity-0'} ${className}`}
    />
  )
}

// Cover photo of a place, or its illustration if it has no photos yet
export function PlaceCover({ place, large = false, className = '', eager = false, alt = place.name }) {
  const photo = coverOf(place)
  if (!photo) return <Cover kind={place.kind} alt={alt} className={className} />
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ backgroundColor: photo.c }}>
      <Photo photo={photo} alt={alt} large={large} eager={eager} className={className} />
    </div>
  )
}

export function usePicked(place) {
  const picks = useTripPicks()
  return picks.some((p) => p.key === pickKey(place))
}

// Select / unselect a place for the next trip
export function PickButton({ place, size = 'md', className = '', label = 'Add' }) {
  const picked = usePicked(place)
  const small = size === 'sm'
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.92 }}
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        tripPicks.toggle(place)
      }}
      aria-pressed={picked}
      aria-label={picked ? `Added: ${place.name}. Press to remove` : `${tr(label)}: ${tr(place.name)}`}
      className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full font-semibold shadow-sm transition ${
        small ? 'h-9 px-3 text-xs' : 'h-11 px-5 text-sm'
      } ${picked ? 'bg-accent text-on-accent' : 'bg-white text-night hover:bg-[#f0f4f5]'} ${className}`}
    >
      {picked ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
      {picked ? 'Added' : label}
    </motion.button>
  )
}

// Card for one place: photo, name, tags and a Select button
export function PlaceCard({ place, showDistrict = false, onHover }) {
  const picked = usePicked(place)
  const count = place.photos.length
  return (
    <article onMouseEnter={() => onHover?.(place.id)} onMouseLeave={() => onHover?.(null)} className="group relative">
      <Link to={placeUrl(place)} className="block">
        <div className={`relative aspect-[4/3] overflow-hidden rounded-3xl ${picked ? 'outline-3 outline-offset-2 outline-accent' : ''}`}>
          <PlaceCover place={place} alt="" />
          {count === 0 && <span className="absolute bottom-3 left-3 rounded-full bg-white px-3 py-1 text-sm font-medium text-night">No photo yet</span>}
        </div>
        <h3 className="mt-3.5 text-lg font-bold leading-snug group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">{place.name}</h3>
        {showDistrict && <p className="text-muted">{DISTRICT_BY_ID[place.district].name} District</p>}
        <p className="mt-1 line-clamp-2 text-muted">{place.about}</p>
      </Link>
      <PickButton place={place} size="sm" className="absolute right-3 top-3" />
    </article>
  )
}

export function Breadcrumbs({ items }) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm font-medium text-muted">
      {items.map(([label, to], i) => (
        <span key={label} className="flex items-center gap-1">
          {i > 0 && <ChevronRight className="h-3.5 w-3.5" />}
          {to ? (
            <Link to={to} className="hover:text-ink">
              {label}
            </Link>
          ) : (
            <span className="text-ink">{label}</span>
          )}
        </span>
      ))}
    </nav>
  )
}
