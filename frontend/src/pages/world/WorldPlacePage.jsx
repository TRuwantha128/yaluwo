import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Expand, MapPinned, Plane, Share2 } from 'lucide-react'
import NotFound from '../NotFound'
import Listen from '../../components/Listen'
import { Breadcrumbs } from '../../components/places'
import { SameFeeling, Credit, Flag, OnlyHere, PhotoView, PinMap, SameHere, SaveButton, WorldCard, WorldPhoto, placesLike } from '../../components/World'
import { Notice, PageLoader } from '../../components/form'
import { btn } from '../../components/ui'
import { THEMES } from '../../data/worldThemes'
import { describeWeather, useLiveWeather } from '../../hooks/useLiveWeather'
import { gallery, useWiki } from '../../lib/wiki'
import { useMore } from '../../lib/regions'
import { COUNTRY, countryUrl, nameOf, pinAt, worldPlaceUrl } from '../../lib/world'
import { useIsland } from '../../lib/where'

function WeatherNow({ at }) {
  const { data } = useLiveWeather(at)
  const w = data.here
  if (!w) return null
  const d = describeWeather(w.code)
  return <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1.5 text-sm font-semibold text-brand"><d.Icon className="h-4 w-4" /> <span translate="no">{w.temp}°C</span> <span>{d.label}</span></span>
}

export default function WorldPlacePage() {
  const { cc, place: id } = useParams()
  const c = COUNTRY[cc.toUpperCase()]
  const known = c?.places.find((p) => p.id === id)
  // A place of the long list: its page needs that list first
  const more = useMore(c && !known && /^Q\d+$/.test(id) ? c.cc : null)
  const place = known ?? more.list?.find((p) => p.id === id)
  const others = useMemo(() => (c ? c.places.filter((p) => p.id !== id).slice(0, 4) : []), [c, id])
  const list = useMemo(() => (place ? [place, ...others] : []), [place, others])
  const { data, error, retry } = useWiki(list)
  const info = place && data?.[place.title]
  const [photos, setPhotos] = useState([])
  const [at, setAt] = useState(null)
  const [copied, setCopied] = useState(false)
  const island = useIsland()
  useEffect(() => {
    let on = true
    setPhotos([]); setAt(null); setCopied(false)
    if (!info) return
    if (info.photo) setPhotos([info.photo])
    gallery({ title: place.title, ...info }).then((x) => on && x.length && setPhotos(x)).catch(() => null)
    return () => { on = false }
  }, [info, place])
  const spot = useMemo(() => (info?.lat != null ? [{ id: 'here', lat: info.lat, lng: info.lng }] : []), [info])
  if (!place && c && !known && /^Q\d+$/.test(id) && !more.over) return <PageLoader />
  if (!place) return <NotFound />
  const name = info?.name ?? place.name
  const waiting = !data && !error
  const [main, ...rest] = photos
  const share = async () => {
    const url = `${window.location.origin}${worldPlaceUrl(place)}`
    if (navigator.share) return navigator.share({ title: name, url }).catch(() => null)
    await navigator.clipboard?.writeText(url).then(() => setCopied(true)).catch(() => null)
  }
  return (
    <div className="pb-20 pt-28">
      <div className="wrap">
        <Breadcrumbs items={[['World', '/world'], [nameOf(c), countryUrl(c.cc)], [name]]} />
        <div className="mt-6 grid gap-8 lg:grid-cols-[1.6fr_1fr] lg:gap-12">
          <div>
            {main ? <button type="button" onClick={() => setAt(0)} className="relative block aspect-[16/10] w-full overflow-hidden rounded-3xl bg-surface-2"><WorldPhoto key={main.file} photo={main} large eager alt={place.name} /><span className="absolute bottom-3 end-3 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1.5 text-sm font-semibold text-white"><Expand className="h-4 w-4" /> <span>{photos.length > 1 ? `See ${photos.length} photos` : 'See the photo large'}</span></span></button>
              : <div className={`grid aspect-[16/10] place-items-center rounded-3xl bg-surface-2 ${waiting ? 'animate-pulse' : ''}`}>{!waiting && <Flag cc={c.cc} className="w-28" />}</div>}
            {main && <Credit photo={main} className="mt-2 text-muted" />}
            {rest.length > 0 && <ul className="mt-4 grid grid-cols-4 gap-2 sm:gap-3">{rest.slice(0, 8).map((p, i) => <li key={p.file}><button type="button" onClick={() => setAt(i + 1)} className="block aspect-[4/3] w-full overflow-hidden rounded-2xl bg-surface-2"><WorldPhoto photo={p} alt="" /><span className="sr-only">{`Open photo ${i + 2}`}</span></button></li>)}</ul>}
          </div>
          <div>
            <Link to={countryUrl(c.cc)} className="inline-flex items-center gap-2.5 font-semibold text-brand hover:underline"><Flag cc={c.cc} /> <span translate="no">{nameOf(c)}</span></Link>
            <h1 className="mt-3 text-4xl font-bold leading-[1.05] tracking-[-0.03em] md:text-5xl" translate="no">{name}</h1>
            {name !== place.name && <p translate="no" lang="en" className="mt-1 text-muted">{place.name}</p>}
            <div className="mt-4 flex flex-wrap gap-2"><span className="rounded-full bg-surface px-3 py-1.5 text-sm font-semibold ring-1 ring-inset ring-line">{THEMES[place.theme].label}</span>{spot.length > 0 && <WeatherNow at={spot} />}</div>
            {error && <Notice tone="warning" className="mt-5">The photos and the text could not be loaded. <button type="button" onClick={retry} className="font-semibold underline">Try again</button></Notice>}
            {(info?.text || place.about) && <p translate="no" lang={info?.own ? undefined : 'en'} className="mt-5 text-lg leading-relaxed">{info?.text || place.about}</p>}
            {(info || !waiting) && <Listen key={place.id} text={info?.text || place.about} own={Boolean(info?.own)} english={place.about} className="mt-4" />}
            {info?.url && <p className="mt-3 text-sm text-muted"><a href={info.url} target="_blank" rel="noreferrer" className="underline underline-offset-4">Read more on Wikipedia</a> <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer" translate="no" className="ms-2 underline underline-offset-4">CC BY-SA 4.0</a></p>}
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to={`/trips/new?country=${c.cc}&place=${place.id}`} className={btn.primary}><Plane className="h-4 w-4" /> <span>Make a group trip here</span></Link>
              {!place.more && <SaveButton place={place} full />}
              <button type="button" onClick={share} className={btn.ghost}><Share2 className="h-4 w-4" /> <span>{copied ? 'Link copied' : 'Share'}</span></button>
              {spot.length > 0 && <a href={`https://www.google.com/maps/search/?api=1&query=${info.lat},${info.lng}`} target="_blank" rel="noreferrer" className={btn.ghost}><MapPinned className="h-4 w-4" /> Google Maps</a>}
            </div>
            <PinMap cc={c.cc} label={`${name} on the map`} pins={spot.map((s) => ({ at: (m) => pinAt(m, s.lat, s.lng) }))} className="mt-7 aspect-[16/10]" />
          </div>
        </div>
        <section id="same" className="mt-16 scroll-mt-24">
          <h2 className="text-3xl font-bold tracking-tight">{island ? 'You can feel this in Sri Lanka too' : 'The same feeling in other countries'}</h2>
          <p className="mt-2 text-lg text-muted">{THEMES[place.theme].line}</p>
          {!island ? <SameFeeling theme={place.theme} not={c.cc} /> : <><div className="mt-7 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 sm:gap-y-10 lg:grid-cols-4">{placesLike(place.theme).map((p) => <SameHere key={p.id} place={p} theme={place.theme} line={p.about.split('. ')[0]} />)}</div>
          <Link to={`/trips/new?place=${placesLike(place.theme)[0].id}`} className={`${btn.primary} mt-8`}>Plan a trip in Sri Lanka</Link></>}
        </section>
        {others.length > 0 && <section className="mt-16"><h2 className="text-3xl font-bold tracking-tight"><span>{`More from ${nameOf(c)}`}</span></h2><div className="mt-7 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 sm:gap-y-10 lg:grid-cols-4">{others.map((p) => <WorldCard key={p.id} place={p} info={data?.[p.title]} waiting={waiting} />)}</div></section>}
        <OnlyHere className="mt-14" />
      </div>
      <PhotoView photos={photos} at={at} setAt={setAt} name={name} />
    </div>
  )
}
