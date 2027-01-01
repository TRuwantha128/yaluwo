import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Navigation, Share2 } from 'lucide-react'
import { Breadcrumbs } from '../../components/places'
import { OnlyHere, SameHere, WorldCard, WorldMap } from '../../components/World'
import { Notice } from '../../components/form'
import { btn } from '../../components/ui'
import { THEMES } from '../../data/worldThemes'
import { tripPicks } from '../../hooks/useTripPicks'
import { fromLink, likeInSriLanka, listLink, myWorld, useMyWorld } from '../../lib/myWorld'
import { PLACE_BY_ID } from '../../lib/places'
import { useWiki } from '../../lib/wiki'
import { byKey } from '../../lib/world'

// The dream list: mine, or the one in a link that a friend sent. And the real trip that fits it.
export default function MyWorldPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const mine = useMyWorld()
  const sent = useMemo(() => fromLink(params.get('p')), [params])
  const friend = sent.length > 0
  const keys = friend ? sent : mine
  const places = useMemo(() => keys.map(byKey), [keys])
  const { data, error, retry } = useWiki(places)
  const like = useMemo(() => likeInSriLanka(places), [places])
  const [copied, setCopied] = useState(false)
  const share = async () => {
    const url = listLink(keys)
    if (navigator.share) return navigator.share({ title: 'My world list', url }).catch(() => null)
    await navigator.clipboard?.writeText(url).then(() => setCopied(true)).catch(() => null)
  }
  const plan = () => {
    const stops = like.map((x) => x.place)
    tripPicks.set(stops[0]?.id === 'colombo' ? stops : [PLACE_BY_ID.colombo, ...stops.filter((p) => p.id !== 'colombo')])
    navigate('/trips/new?from=picks')
  }
  const fresh = sent.filter((k) => !mine.includes(k))
  return (
    <div className="pb-20 pt-28">
      <div className="wrap">
        <Breadcrumbs items={[['World', '/world'], ['My world list']]} />
        <h1 className="mt-5 text-[clamp(2.2rem,5vw,3.8rem)]">{friend ? 'A friend sent you a world list' : 'My world list'}</h1>
        {!places.length && <div className="mt-6 max-w-xl"><p className="text-lg text-muted">Your list is empty. Press the heart on a place that you dream about. Then we show a trip in Sri Lanka that fits your list.</p><Link to="/world" className={`${btn.primary} mt-6`}>Look around the world</Link></div>}
        {places.length > 0 && (
          <>
            <p className="mt-3 max-w-[60ch] text-lg text-muted">{friend ? 'Keep the places that you like too.' : 'The list stays on this phone or computer. A link sends a copy to a friend.'}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              {friend && <button type="button" disabled={!fresh.length} onClick={() => myWorld.add(sent)} className={btn.primary}>{fresh.length ? 'Add all to my list' : 'All on my list'}</button>}
              {friend ? <Link to="/world/list" className={btn.ghost}>See my list</Link> : <button type="button" onClick={share} className={btn.primary}><Share2 className="h-4 w-4" /> <span>{copied ? 'Link copied' : 'Send my list to a friend'}</span></button>}
              <Link to="/world" className={btn.ghost}>Find more places</Link>
            </div>
            {error && <Notice tone="warning" className="mt-6">The photos could not be loaded. <button type="button" onClick={retry} className="font-semibold underline">Try again</button></Notice>}
            <h2 className="sr-only">Places</h2>
            <div className="mt-10 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 sm:gap-y-10 lg:grid-cols-4">{places.map((p) => <WorldCard key={`${p.cc}${p.id}`} place={p} info={data?.[p.title]} waiting={!data && !error} showCountry />)}</div>
            {like.length > 0 && (
              <section className="mt-16 rounded-4xl bg-surface-2 p-6 md:p-10">
                <h2 className="text-3xl font-bold tracking-tight">A trip in Sri Lanka that fits this list</h2>
                <p className="mt-2 max-w-[60ch] text-lg text-muted">These places have the same feelings. Start in Colombo, and change everything later.</p>
                <div className="mt-7 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 sm:gap-y-10 lg:grid-cols-4">{like.map((x) => <SameHere key={x.place.id} place={x.place} theme={x.theme} line={`Because you like: ${THEMES[x.theme].label}`} />)}</div>
                <button type="button" onClick={plan} className={`${btn.primary} mt-8`}><Navigation className="h-4 w-4" /> Plan this trip</button>
              </section>
            )}
            <WorldMap marked={[...new Set(places.map((p) => p.cc))]} className="mt-14 [&>svg]:aspect-[19/9]" />
          </>
        )}
        <OnlyHere className="mt-14" />
      </div>
    </div>
  )
}
