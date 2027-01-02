import { useMemo, useState } from 'react'
import { isLite } from '../lib/lite'
import { useWiki } from '../lib/wiki'
import { Flag } from './Flag'

export const small = (p) => p.url?.replace(/\/960px-/, '/500px-')
const huge = (p) => (p.full > 2000 ? p.url?.replace(/\/960px-/, '/1920px-') : p.url)
export function WorldPhoto({ photo, alt = '', large = false, banner = false, eager = false, className = '' }) {
  const [state, setState] = useState('')
  return <img src={banner && !isLite() && state !== 'again' ? huge(photo) : large && !isLite() ? photo.url : small(photo)} alt={alt} width={photo.w} height={photo.h} loading={eager ? 'eager' : 'lazy'} decoding="async" referrerPolicy="no-referrer-when-downgrade" style={photo.h > photo.w ? { objectPosition: '50% 12%' } : undefined} onLoad={() => setState('ok')} onError={() => setState(banner && state === '' ? 'again' : 'bad')} className={`h-full w-full object-cover transition-opacity duration-500 ${state === 'ok' ? 'opacity-100' : 'opacity-0'} ${className}`} />
}
// The licence asks for the name of the person who took the photo
export function Credit({ photo, className = '' }) {
  return (
    <p translate="no" className={`text-xs ${className}`}>
      <span translate="yes">Photo:</span> <a href={photo.page} target="_blank" rel="noreferrer" className="underline underline-offset-2">{photo.by}</a>, {photo.licenceUrl ? <a href={photo.licenceUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">{photo.licence}</a> : photo.licence}
    </p>
  )
}

export const titleOfRef = (ref) => /^w:[A-Z]{2}:(.+)$/.exec(ref ?? '')?.[1] ?? null

// The picture of a trip to another country without a photo of its own: its last place, from Wikipedia
export function AwayCover({ trip, small: card = false }) {
  const titles = useMemo(() => trip.stops.map((s) => titleOfRef(s.placeRef)).filter(Boolean).reverse().slice(0, 2).map((title) => ({ title })), [trip.stops])
  const { data } = useWiki(titles)
  const photo = titles.map((x) => data?.[x.title]?.photo).find(Boolean)
  if (!photo) return <span className="absolute inset-0 grid place-items-center bg-surface-2">{trip.country && <Flag cc={trip.country} className="w-24" />}</span>
  return <><span className="absolute inset-0"><WorldPhoto photo={photo} large={!card} eager={!card} alt="" /></span>{!card && <Credit photo={photo} className="absolute end-3 top-24 z-10 max-w-[70%] truncate rounded-full bg-black/70 px-3 py-1 text-white" />}</>
}
