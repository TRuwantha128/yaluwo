import { useState } from 'react'
import { Coffee, Fuel, MapPinned, Toilet } from 'lucide-react'
import { post } from '../../api/client'
import { Notice, useAction } from '../../components/form'
import { btn } from '../../components/ui'
import { lang } from '../../i18n/runtime.js'
import { directionsTo } from '../../lib/help'
import { Section } from './TripPanels'

const KINDS = [['TOILET', 'Toilets', Toilet], ['FUEL', 'Fuel', Fuel], ['CAFE', 'Tea and coffee', Coffee]]
const ONE = { TOILET: 'Toilet', FUEL: 'Fuel station', CAFE: 'Cafe' }

// Short stops close to the road, in the order you reach them
export default function WayStopsPanel({ trip }) {
  const a = useAction()
  const [d, setD] = useState(null)
  const [kinds, setKinds] = useState(['TOILET', 'CAFE', 'FUEL'])
  const [open, setOpen] = useState([])
  const load = () => a.run(async () => setD(await post('/way-stops', { stops: trip.stops.map((s) => ({ name: s.name, lat: Number(s.lat), lng: Number(s.lng) })) })))
  if (trip.stops.length < 2 || ['COMPLETED', 'CLOSED', 'CANCELLED'].includes(trip.status)) return null
  const any = d?.legs.some((l) => l.places.length)
  return (
    <Section id="way" title="Stops on the way" text="Toilets, fuel and tea close to your road, in the order you reach them.">
      {!d && <button disabled={a.busy} onClick={load} className={btn.primary}>{a.busy ? 'Looking along your road…' : 'Show the stops'}</button>}
      {d && !d.road && <Notice>{d.ready ? 'The road map does not answer right now. Try again in a few minutes.' : 'The list is loading for the first time. Try again in a few minutes.'}</Notice>}
      {d && !d.road && <button disabled={a.busy} onClick={load} className={`${btn.ghost} mt-3`}>Try again</button>}
      {d?.road && (
        <>
          <div role="group" aria-label="What do you look for?" className="flex flex-wrap gap-2">{KINDS.map(([k, label, Icon]) => <button key={k} type="button" aria-pressed={kinds.includes(k)} onClick={() => setKinds(kinds.includes(k) ? kinds.filter((x) => x !== k) : [...kinds, k])} className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold ring-1 ring-inset ${kinds.includes(k) ? 'bg-ink text-bg ring-ink' : 'bg-surface ring-line'}`}><Icon className="h-4 w-4" aria-hidden /> <span>{label}</span></button>)}</div>
          {!any && <Notice className="mt-4">The open map has no stops on this road yet.</Notice>}
          {d.legs.map((l, i) => {
            const all = l.places.filter((p) => kinds.includes(p.kind))
            const shown = open.includes(i) ? all : all.slice(0, 6)
            return all.length > 0 && (
              <div key={i} className="mt-5">
                <h3 className="font-bold">{l.from} – {l.to}</h3>
                <ol className="mt-1 divide-y divide-line">{shown.map((p) => {
                  const Icon = KINDS.find(([k]) => k === p.kind)[2]
                  const title = (lang === 'si' ? p.nameSi : lang === 'ta' ? p.nameTa : null) ?? p.name
                  return <li key={p.id} className="flex items-center gap-3 py-2.5"><Icon className="h-5 w-5 shrink-0 text-brand" aria-hidden /><span className="min-w-0 flex-1">{title ? <b className="block truncate" translate="no">{title}</b> : <b className="block">{ONE[p.kind]}</b>}<span className="text-sm text-muted"><span>{`after ${p.km} km`}</span>{title && <>, <span>{ONE[p.kind]}</span></>}{p.always && <>, <span>open day and night</span></>}</span></span><a href={directionsTo(p)} target="_blank" rel="noreferrer" aria-label={`Google Maps: ${title ?? ONE[p.kind]}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full ring-1 ring-inset ring-line hover:bg-surface-2"><MapPinned className="h-4 w-4" /></a></li>
                })}</ol>
                {all.length > shown.length && <button onClick={() => setOpen([...open, i])} className="mt-1 text-sm font-semibold text-brand hover:underline">{`Show all ${all.length}`}</button>}
              </div>
            )
          })}
          <p className="mt-4 text-sm text-muted"><span>From the free map that people make together, so some places are missing or closed.</span> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline" translate="no">OpenStreetMap</a></p>
        </>
      )}
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
    </Section>
  )
}
