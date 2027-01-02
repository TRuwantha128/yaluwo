import About from '../components/About'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BadgeCheck, BedDouble, Compass, HandHeart, MapPin, Search, Star, Users, Utensils, Waves } from 'lucide-react'
import { get } from '../api/client'
import { Notice, PageLoader } from '../components/form'
import { btn } from '../components/ui'
import { rs } from '../lib/format'
import { tr } from '../i18n/runtime.js'
import NotFound from './NotFound'
import PageHero from '../components/PageHero'
import { PLACE_BY_ID } from '../lib/places'

export const KIND = { STAY: ['Stay', BedDouble], FOOD: ['Food', Utensils], GUIDE: ['Guide', Compass], ACTIVITY: ['Activity', Waves], MAKER: ['Village and craft', HandHeart] }
export const PER = { NIGHT: 'a night', PERSON: 'per person', GROUP: 'per group', DAY: 'a day' }
export const GUIDE_TYPE = { NATIONAL: 'SLTDA national guide', CHAUFFEUR: 'SLTDA chauffeur guide', AREA: 'SLTDA area guide', SITE: 'SLTDA site guide' }

export function ListingPhoto({ l, className = '' }) {
  const Icon = KIND[l.kind][1]
  const [gone, setGone] = useState(false) // the file is missing: show the icon, not a broken picture
  return l.photos?.[0] && !gone ? <img src={l.photos[0].url ?? l.photos[0]} onError={() => setGone(true)} alt="" loading="lazy" className={`object-cover ${className}`} /> : <span className={`grid place-items-center bg-surface-2 text-muted ${className}`}><Icon className="h-8 w-8" /></span>
}

export function ListingCard({ l }) {
  const [label, Icon] = KIND[l.kind]
  return (
    <Link to={`/listings/${l.id}`} className="group block">
      <div className="relative aspect-[4/3] overflow-hidden rounded-3xl"><ListingPhoto l={l} className="h-full w-full" /><span className="absolute start-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-sm font-semibold text-night"><Icon className="h-3.5 w-3.5" /> {label}</span></div>
      <div className="mt-3.5 flex items-start justify-between gap-3"><h3 className="text-lg font-bold leading-snug group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">{l.name}</h3>{l.rating && <span className="inline-flex items-center gap-1 font-semibold"><Star className="h-4 w-4 fill-accent text-accent" /> {Number(l.rating).toFixed(1)}</span>}</div>
      <p className="text-muted">{l.place}</p>
      {l.from != null && <p className="mt-1 text-muted">From <b className="text-ink">{rs(l.from)}</b><About rs={l.from} /></p>}
    </Link>
  )
}

const PAGES = {
  stays: { photo: 'unawatuna', kinds: 'STAY,FOOD', title: 'Stays and food', text: 'Rooms and set menus near the places on your route. Book them from your trip once the group is locked.', role: 'SUPPLIER', call: 'List your hotel or restaurant' },
  experiences: { photo: 'yala', kinds: 'GUIDE,ACTIVITY', title: 'Guides and activities', text: 'Licensed guides, safaris, surf lessons and classes. Every licence is checked by a person.', role: 'GUIDE', call: 'Become a guide or host' },
  makers: { photo: 'kandy', kinds: 'MAKER', title: 'Village and craft visits', text: 'Cook with a family, carve a mask, see how clay, cloth or cinnamon is made. Your visit pays the people who do the work.', role: 'SUPPLIER', call: 'Host visitors in my village' },
}
export function ServicesPage({ page }) {
  const p = PAGES[page]
  const [rows, setRows] = useState(null)
  const [place, setPlace] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    setRows(null)
    const t = setTimeout(() => get('/listings', { kinds: p.kinds, place }).then((r) => setRows(r.listings)).catch((e) => { setError(e.message); setRows([]) }), place ? 300 : 0)
    return () => clearTimeout(t)
  }, [page, place])
  return (
    <div className="wrap pb-20 pt-28">
      <PageHero bleed title={p.title} text={p.text}><label className="day flex max-w-md items-center gap-3 rounded-2xl bg-surface px-4 ring-1 ring-line focus-within:ring-2 focus-within:ring-brand"><Search className="h-5 w-5 text-muted" /><input value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Place or name, for example Ella" className="h-12 w-full bg-transparent font-medium outline-none" aria-label="Search" /></label></PageHero>
      {error && <Notice tone="danger" className="mt-6">{error}</Notice>}
      {!rows ? <PageLoader /> : rows.length ? <><h2 className="sr-only">Results</h2><div className="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">{rows.map((l) => <ListingCard key={l.id} l={l} />)}</div></> : (
        <div className="mt-10 grid overflow-hidden rounded-4xl bg-brand-soft md:grid-cols-2"><div className="self-center p-8 sm:p-12"><h2 className="text-3xl font-bold tracking-tight md:text-4xl">{place ? `Nothing in "${place}" yet` : 'The first partners are joining now'}</h2><p className="mt-2 max-w-lg text-muted">Do you run one? Listing is free. You pay a commission only when a group books.</p><Link to={`/signup?role=${p.role}`} className={`${btn.accent} mt-6`}>{p.call}</Link></div><img src={PLACE_BY_ID[p.photo].photos[0].src} alt="" loading="lazy" className="h-64 w-full object-cover md:h-full md:max-h-[28rem]" /></div>
      )}
    </div>
  )
}

export function ListingPage() {
  const { id } = useParams()
  const [d, setD] = useState(null)
  const [missing, setMissing] = useState(false)
  useEffect(() => { get(`/listings/${id}`).then(setD).catch(() => setMissing(true)) }, [id])
  if (missing) return <NotFound />
  if (!d) return <PageLoader />
  const l = d.listing
  return (
    <div className="wrap pb-20 pt-28">
      {l.status !== 'APPROVED' && <Notice tone="warning" className="mb-6">Only you and Yaluwo can see this page until it is approved.</Notice>}
      <div className="grid gap-3 overflow-hidden rounded-3xl sm:grid-cols-[2fr_1fr]">
        <ListingPhoto l={l} className="h-72 w-full sm:h-[26rem]" />
        <div className="hidden gap-3 sm:grid sm:grid-rows-2">{l.photos.slice(1, 3).map((u) => <img key={u} src={u} alt="" className="h-full max-h-[12.6rem] w-full object-cover" />)}</div>
      </div>
      <div className="mt-8 grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h1 className="text-[clamp(1.7rem,3.6vw,2.6rem)]">{l.name}</h1>
          <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-muted"><span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" /> {l.place}</span>{l.rating && <span className="inline-flex items-center gap-1.5"><Star className="h-4 w-4 fill-accent text-accent" /> {Number(l.rating).toFixed(1)} from {l.reviews} reviews</span>}{l.details.guideType && <span className="inline-flex items-center gap-1.5 text-brand"><BadgeCheck className="h-4 w-4" /> {GUIDE_TYPE[l.details.guideType]}</span>}<span className="inline-flex items-center gap-1.5">Hosted by {l.host.firstName}{l.host.verified && <BadgeCheck className="h-4 w-4 text-brand" aria-label="Verified" />}</span></p>
          {l.kind === 'GUIDE' && (
            <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-4 border-y border-line py-5">
              {l.details.years != null && <div><dt className="text-sm text-muted">Guiding for</dt><dd className="text-xl font-bold">{l.details.years === 1 ? '1 year' : `${l.details.years} years`}</dd></div>}
              {l.details.languages?.length > 0 && <div><dt className="text-sm text-muted">Languages</dt><dd className="text-xl font-bold">{l.details.languages.map(tr).join(', ')}</dd></div>}
              {l.details.skills?.length > 0 && <div><dt className="text-sm text-muted">Knows best</dt><dd className="text-xl font-bold">{l.details.skills.map(tr).join(', ')}</dd></div>}
              {l.details.drives && <div><dt className="text-sm text-muted">Vehicle</dt><dd className="text-xl font-bold">Can also drive</dd></div>}
            </dl>
          )}
          <p className="mt-6 whitespace-pre-line leading-relaxed">{l.description}</p>
          {l.kind !== 'GUIDE' && l.details.languages?.length > 0 && <p className="mt-4 text-sm text-muted">Speaks {l.details.languages.join(', ')}</p>}
          {l.details.bring && <p className="mt-2 text-sm text-muted">Bring: {l.details.bring}</p>}
          {d.reviews.length > 0 && <><h2 className="mt-10 text-xl font-bold">Reviews</h2><ul className="mt-4 space-y-3">{d.reviews.map((r) => <li key={r.id} className="rounded-2xl bg-surface p-5 ring-1 ring-line"><p className="text-sm font-semibold">{r.by} · {Number(r.overall).toFixed(1)} <span className="font-normal text-muted">{r.tag}</span></p>{r.comment && <p className="mt-2">{r.comment}</p>}</li>)}</ul></>}
        </div>
        <aside className="self-start rounded-3xl bg-surface p-6 ring-1 ring-line lg:sticky lg:top-24">
          <h2 className="font-bold">Prices</h2>
          <ul className="mt-3 divide-y divide-line">{l.items.map((i) => <li key={i.id} className="flex justify-between gap-4 py-3"><span><b>{i.name}</b>{i.description && <span className="block text-sm text-muted">{i.description}</span>}{i.unit !== 'PERSON' && <span className="flex items-center gap-1 text-sm text-muted"><Users className="h-3.5 w-3.5" /> up to {i.capacity}</span>}</span><span className="shrink-0 text-end"><b>{rs(i.price)}</b><span className="block text-xs text-muted">{PER[i.unit]}</span></span></li>)}</ul>
          <p className="mt-4 text-sm text-muted">Book from your trip page after the group is locked. The host accepts first, then each person pays their share to Yaluwo.</p>
          <Link to="/me" className={`${btn.primary} mt-4 w-full`}>Go to my trips</Link>
        </aside>
      </div>
    </div>
  )
}
