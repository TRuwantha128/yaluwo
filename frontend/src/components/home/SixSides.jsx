import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Credit, WorldPhoto } from '../WorldPhoto'
import { everyCountry, placeAt } from '../../lib/globe'
import { SIDES } from '../../lib/world'
import { useSeen, useWiki } from '../../lib/wiki'
import { btn } from '../ui'

const FACE = { AS: 'KH.angkor-wat', EU: 'DE.neuschwanstein-castle', AF: 'KE.maasai-mara', NA: 'US.grand-canyon', SA: 'PE.machu-picchu', OC: 'NZ.milford-sound' }
const SIZE = { AS: 'sm:col-span-2 lg:col-span-3 lg:row-span-2', EU: 'lg:col-span-3', AF: 'lg:col-span-3', NA: 'lg:col-span-2', SA: 'lg:col-span-2', OC: 'sm:col-span-2' }

// Six parts of the world as large photos. Each opens the map at that part.
export default function SixSides() {
  const [ref, seen] = useSeen('600px')
  const places = useMemo(() => SIDES.map(([s]) => placeAt(FACE[s])), [])
  const { data } = useWiki(seen ? places : [])
  const count = useMemo(() => everyCountry().reduce((n, c) => ({ ...n, [c.side]: (n[c.side] ?? 0) + 1 }), {}), [])
  return (
    <section ref={ref} id="countries" className="wrap scroll-mt-20 py-20 md:py-28">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div><h2 className="text-[clamp(2.1rem,4.4vw,3.6rem)]">Every country is open</h2><p className="mt-3 max-w-[52ch] text-lg text-muted">197 countries with their regions, places and photos. You can make a group trip in every one.</p></div>
        <Link to="/world" className={btn.ghost}><span>See the map</span> <ArrowRight className="h-4 w-4" /></Link>
      </div>
      <ul className="mt-10 grid auto-rows-[15rem] gap-3 sm:grid-cols-2 md:gap-4 lg:auto-rows-[17rem] lg:grid-cols-6">
        {SIDES.map(([s, label], i) => {
          const photo = data?.[places[i].title]?.photo
          return (
            <li key={s} className={`group relative isolate overflow-hidden rounded-4xl bg-night text-white ${SIZE[s]}`}>
              {photo && <span className="absolute inset-0 -z-10"><WorldPhoto photo={photo} large={s === 'AS'} className="transition-transform duration-700 group-hover:scale-105 motion-reduce:transform-none" /></span>}
              <span aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/25 to-black/35" />
              <Link to={`/world?side=${s}`} className="absolute inset-0 flex items-end justify-between gap-4 p-5 pb-9 md:p-7 md:pb-10"><span><span className={`block font-bold tracking-tight group-hover:underline group-hover:underline-offset-8 ${s === 'AS' ? 'text-5xl md:text-6xl' : 'text-3xl'}`}>{label}</span><span className="mt-1 block">{`${count[s]} countries`}</span></span><ArrowRight className="h-7 w-7 shrink-0 transition-transform group-hover:translate-x-1 rtl:-scale-x-100" /></Link>
              {photo && <Credit photo={photo} className="absolute bottom-3 start-5 z-10 max-w-[85%] truncate text-white md:start-7" />}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
