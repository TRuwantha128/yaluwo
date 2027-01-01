import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Navigation } from 'lucide-react'
import { THEMES } from '../data/worldThemes'
import { useMore } from '../lib/regions'
import { PLACES, distanceKm } from '../lib/places'
import { districtOf } from '../lib/stamps'
import { useSeen, useWiki } from '../lib/wiki'
import { Chip, Credit, WorldPhoto } from './World'
import { PickButton } from './places'
import { btn } from './ui'

const STEP = 9
const known = (p) => PLACES.some((x) => x.name.toLowerCase() === p.name.toLowerCase() || (distanceKm(x, p) < 0.6 && x.name.split(/[ ,(]/)[0].toLowerCase() === p.name.split(/[ ,(]/)[0].toLowerCase()))
// Places of one district that are not in our own list: names and points from Wikidata, photos from Wikipedia
export default function MoreInDistrict({ district }) {
  const [ref, seen] = useSeen('500px')
  const { list, over } = useMore(seen ? 'LK' : null)
  const [theme, setTheme] = useState(null)
  const [most, setMost] = useState(STEP)
  const here = useMemo(() => (list ?? []).filter((p) => districtOf(p) === district.id && p.theme !== 'town' && !known(p)), [list, district.id])
  const themes = [...new Set(here.map((p) => p.theme))]
  const page = useMemo(() => here.filter((p) => !theme || p.theme === theme).slice(0, most), [here, theme, most])
  const { data, error } = useWiki(page)
  const all = here.filter((p) => !theme || p.theme === theme).length
  return (
    <section ref={ref} className="mt-16">
      {!over && seen && <p className="text-muted" role="status">More places are on their way…</p>}
      {here.length > 0 && (
        <>
          <h2 className="text-2xl font-bold tracking-tight md:text-3xl"><span>{here.length === 1 ? `1 more place in ${district.name}` : `${here.length} more places in ${district.name}`}</span></h2>
          <p className="mt-1 text-muted">Less known places, from Wikipedia. Check that they are open before you go.</p>
          {themes.length > 1 && <div role="group" aria-label="Kind of place" tabIndex={0} className="scrollbar-none mt-4 flex gap-2 overflow-x-auto py-1"><Chip on={!theme} onClick={() => { setTheme(null); setMost(STEP) }}>All</Chip>{themes.map((t) => <Chip key={t} on={t === theme} onClick={() => { setTheme(t); setMost(STEP) }}>{THEMES[t].label}</Chip>)}</div>}
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{page.map((p) => {
            const info = data?.[p.title]
            return (
              <li key={p.id} className="flex gap-4 rounded-3xl bg-surface p-3 ring-1 ring-line">
                <span className={`relative h-28 w-28 shrink-0 overflow-hidden rounded-2xl bg-surface-2 ${!data && !error ? 'animate-pulse' : ''}`}>{info?.photo && <WorldPhoto photo={info.photo} />}</span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <a href={info?.url ?? `https://en.wikipedia.org/wiki/${encodeURIComponent(p.title)}`} target="_blank" rel="noreferrer" className="line-clamp-2 font-bold hover:underline" translate="no">{info?.name ?? p.name}</a>
                  <span className="text-sm text-muted">{THEMES[p.theme].label}</span>
                  {info?.photo && <Credit photo={info.photo} className="truncate text-muted" />}
                  <PickButton place={{ id: null, placeId: null, name: p.name, lat: p.lat, lng: p.lng, kind: p.kind }} size="sm" className="mt-auto self-start ring-1 ring-inset ring-line" />
                </span>
              </li>
            )
          })}</ul>
          <div className="mt-6 flex flex-wrap gap-3">{all > most && <button type="button" onClick={() => setMost(most + STEP)} className={btn.ghost}><ChevronDown className="h-4 w-4" /> <span>{`Show ${Math.min(STEP, all - most)} more`}</span></button>}<Link to="/trips/new?from=picks" className={btn.ghost}><Navigation className="h-4 w-4" /> <span>Plan with my places</span></Link></div>
        </>
      )}
    </section>
  )
}
