import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Plus } from 'lucide-react'
import { useAuth } from '../../auth/AuthProvider'
import { btn } from '../ui'
import { Flag, WorldCard } from '../World'
import { FEATURED } from '../../lib/places'
import { chosenCountry, countryName, countryOf, countryOfPhone, everyCountry, keepCountry } from '../../lib/globe'
import { tr } from '../../i18n/runtime.js'
import { countryUrl } from '../../lib/world'
import { useSeen, useWiki } from '../../lib/wiki'
import PlaceTile from './PlaceTile'

// After login: places and trips in the person's own country. Many people travel at home first.
export default function YourCountry() {
  const { user, mode } = useAuth()
  const [cc, setCc] = useState(chosenCountry)
  const list = useMemo(everyCountry, [])
  const c = countryOf(cc ?? countryOfPhone(user?.phone) ?? '')
  const places = useMemo(() => (!c ? [] : c.cc === 'LK' ? FEATURED.slice(0, 4) : c.places.slice(0, 4)), [c])
  const [ref, seen] = useSeen()
  const { data, error } = useWiki(useMemo(() => (seen ? places.filter((p) => p.cc) : []), [seen, places]))
  if (!user || user.isAdmin || mode === 'partner') return null
  const choose = (x) => { if (!x) return; keepCountry(x); setCc(x) }
  return (
    <section ref={ref} className="wrap mt-20 md:mt-24">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <h2 className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[clamp(1.75rem,3.2vw,2.6rem)]">{c ? <><Flag cc={c.cc} className="w-11" /><span>{`Your country: ${countryName(c)}`}</span></> : 'Travel in your own country'}</h2>
          <p className="mt-2 max-w-[60ch] text-lg text-muted">Many good trips start close to home. Find people in your country, or visit one far away.</p>
        </div>
        <label className="text-sm font-semibold"><span className="block">Change the country</span>
          <select value={c?.cc ?? ''} onChange={(e) => choose(e.target.value)} translate="no" className="mt-1.5 h-12 max-w-[15rem] rounded-2xl bg-surface px-4 text-base font-medium ring-1 ring-inset ring-line outline-none focus:ring-2 focus:ring-brand"><option value="" translate="yes">{tr('Choose a country')}</option>{list.map((x) => <option key={x.cc} value={x.cc}>{countryName(x)}</option>)}</select></label>
      </div>
      {c && <>
        <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 lg:grid-cols-4">{places.map((p) => (p.cc ? <WorldCard key={p.id} place={p} info={data?.[p.title]} waiting={!data && !error} /> : <PlaceTile key={p.id} place={p} />))}</div>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to={`/trips/new?country=${c.cc}`} className={btn.primary}><Plus className="h-4 w-4" /> <span>Make a group trip here</span></Link>
          <Link to={`/trips?country=${c.cc}`} className={btn.ghost}>Find trips</Link>
          <Link to={countryUrl(c.cc)} className={btn.ghost}><span>All places</span> <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </>}
    </section>
  )
}
