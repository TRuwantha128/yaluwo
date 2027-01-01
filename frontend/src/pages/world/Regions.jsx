import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'
import RegionMap from '../../components/RegionMap'
import { Chip, WorldCard } from '../../components/World'
import { btn } from '../../components/ui'
import { THEMES } from '../../data/worldThemes'
import { regionAt, useCountryPlaces, useRegions } from '../../lib/regions'
import { useSeen, useWiki } from '../../lib/wiki'

const STEP = 12
// "District by district", for every country: the map, its regions, and every place in them
export default function Regions({ country: c, name }) {
  const [ref, seen] = useSeen('600px')
  const regions = useRegions(seen ? c.cc : null)
  const { list, loading } = useCountryPlaces(seen ? c : null)
  const [params, setParams] = useSearchParams()
  const region = regions.some((r) => r.id === params.get('region')) ? params.get('region') : null
  const [hot, setHot] = useState(null)
  const [theme, setTheme] = useState(null)
  const [most, setMost] = useState(STEP)
  useEffect(() => setMost(STEP), [region, theme, c.cc])
  useEffect(() => setTheme(null), [region, c.cc])
  const placed = useMemo(() => (regions.length ? list.map((p) => ({ ...p, region: p.lat == null ? null : regionAt(regions, p.lat, p.lng) })).filter((p) => p.lat == null || p.region) : []), [regions, list])
  const count = useMemo(() => { const n = {}; for (const p of placed) if (p.region) n[p.region] = (n[p.region] ?? 0) + 1; return n }, [placed])
  const rows = useMemo(() => [...regions].sort((a, b) => (count[b.id] ?? 0) - (count[a.id] ?? 0) || a.name.localeCompare(b.name)), [regions, count])
  const here = region ? placed.filter((p) => p.region === region) : placed.filter((p) => p.more)
  const themes = [...new Set(here.map((p) => p.theme))].sort((a, b) => Object.keys(THEMES).indexOf(a) - Object.keys(THEMES).indexOf(b))
  const shown = here.filter((p) => !theme || p.theme === theme)
  const page = useMemo(() => shown.slice(0, most), [region, theme, most, shown.length, c.cc]) // eslint-disable-line react-hooks/exhaustive-deps
  const { data, error } = useWiki(page)
  const pick = (id) => { const next = new URLSearchParams(params); id ? next.set('region', id) : next.delete('region'); setParams(next, { replace: true }) }
  const active = regions.find((r) => r.id === region)
  return (
    <section ref={ref} id="regions" className="mt-16 scroll-mt-24">
      <h2 className="text-3xl font-bold tracking-tight"><span>{`${name}, region by region`}</span></h2>
      <p className="mt-2 max-w-[60ch] text-lg text-muted">Choose a region to see its places.</p>
      <div className="mt-7 grid items-start gap-8 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <RegionMap regions={regions} active={region} hot={hot} onHot={setHot} onPick={pick} spots={region ? here.filter((p) => p.lat != null).slice(0, 40) : []} label={`Map of ${name} with its regions`} className="mx-auto max-h-[460px] w-full" />
          <p className="mt-2 min-h-6 text-center font-semibold" translate="no">{regions.find((r) => r.id === (hot ?? region))?.name}</p>
        </div>
        <div>
          <ul className="flex max-h-[25rem] flex-wrap gap-2 overflow-y-auto p-1" data-lenis-prevent tabIndex={0} aria-label="Regions">{rows.map((r) => <li key={r.id}><Chip on={r.id === region} onClick={() => pick(r.id === region ? null : r.id)} onMouseEnter={() => setHot(r.id)} onMouseLeave={() => setHot(null)}><span translate="no">{r.name}</span>{count[r.id] > 0 && <span className={r.id === region ? '' : 'text-muted'} translate="no">{count[r.id]}</span>}</Chip></li>)}</ul>
          {loading && <p className="mt-4 text-muted" role="status">More places are on their way…</p>}
        </div>
      </div>
      {here.length > 0 && (
        <>
          <h3 className="mt-10 text-2xl font-bold">{active ? <><span translate="no">{active.name}</span>, <span>{here.length === 1 ? '1 place' : `${here.length} places`}</span></> : <span>{`${here.length} more places`}</span>}</h3>
          {themes.length > 1 && <div role="group" aria-label="Kind of place" tabIndex={0} className="scrollbar-none -mx-5 mt-4 flex gap-2 overflow-x-auto px-5 py-1 md:mx-0 md:flex-wrap md:px-0"><Chip on={!theme} onClick={() => setTheme(null)}>All</Chip>{themes.map((t) => <Chip key={t} on={t === theme} onClick={() => setTheme(t)}>{THEMES[t].label}</Chip>)}</div>}
          <div className="mt-6 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 sm:gap-y-10 lg:grid-cols-4">{page.map((p) => <WorldCard key={p.id} place={p} info={data?.[p.title]} waiting={!data && !error} />)}</div>
          {shown.length > most && <button type="button" onClick={() => setMost(most + STEP)} className={`${btn.ghost} mt-8`}><ChevronDown className="h-4 w-4" /> <span>{`Show ${Math.min(STEP, shown.length - most)} more`}</span></button>}
        </>
      )}
      {active && !here.length && !loading && <p className="mt-8 text-muted">We have no places in this region yet. You can still add any place by name when you make a trip.</p>}
    </section>
  )
}
