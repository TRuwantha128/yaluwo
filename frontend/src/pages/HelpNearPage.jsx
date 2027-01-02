import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink, LocateFixed, Navigation, Phone } from 'lucide-react'
import { post } from '../api/client'
import { Notice, PageLoader } from '../components/form'
import { btn } from '../components/ui'
import { formatDate } from '../i18n/dates.js'
import { lang } from '../i18n/runtime.js'
import { HELP_KINDS, directionsTo, helpName, keepHelp, lastHelp, mapsSearch, readPhone } from '../lib/help'
import LiveMap from '../maps/Map'
import PlaceSearch from '../maps/PlaceSearch'

const near = (x) => Math.round(x * 1000) / 1000 // about 100 metres: enough to find a hospital

function Place({ p, n, kind }) {
  return (
    <li className="rounded-3xl bg-surface p-5 ring-1 ring-line">
      <div className="flex items-start gap-3">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand text-sm font-bold text-on-brand" aria-hidden="true">{n}</span>
        <div className="min-w-0 flex-1">
          <p className="break-words font-bold">{helpName(p, kind, lang)}</p>
          <p className="text-sm text-muted"><span>{`${p.km} km in a straight line`}</span>{p.always && <>, <span>open day and night</span></>}</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {p.phone && <a href={`tel:${p.phone}`} className={btn.primary}><Phone className="h-4 w-4" /> <span translate="no">{readPhone(p.phone)}</span></a>}
        <a href={directionsTo(p)} target="_blank" rel="noreferrer" className={btn.ghost}><Navigation className="h-4 w-4" /> <span>Show the way</span></a>
      </div>
    </li>
  )
}

// The nearest hospital, police station and pharmacy. The list is on Yaluwo's own server.
export default function HelpNearPage() {
  const [kind, setKind] = useState('HOSPITAL')
  const [at, setAt] = useState(null)
  const [data, setData] = useState(null)
  const [old, setOld] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const list = useRef(null)

  const look = async (place) => {
    const here = { name: place.name ?? null, lat: near(Number(place.lat)), lng: near(Number(place.lng)) }
    setAt(here)
    setBusy(true)
    setError('')
    setOld(null)
    try {
      const d = await post('/help-near', { lat: here.lat, lng: here.lng })
      setData(d)
      if (d.ready) keepHelp({ at: here, data: d, when: new Date().toISOString() })
    } catch (e) {
      const last = lastHelp()
      if (last?.data && !e.status) { setData(last.data); setAt(last.at); setOld(last.when) } else { setData(null); setError(e.message) }
    }
    setBusy(false)
    setTimeout(() => list.current?.focus({ preventScroll: true }), 50)
  }
  const here = () => {
    setBusy(true)
    setError('')
    const no = () => { setBusy(false); setError('Your location is not available. Search for a place instead.') }
    if (!navigator.geolocation) return no()
    navigator.geolocation.getCurrentPosition((p) => look({ lat: p.coords.latitude, lng: p.coords.longitude }), no, { timeout: 15000, maximumAge: 60000 })
  }
  // Someone who already allowed their location does not press twice
  useEffect(() => {
    navigator.permissions?.query({ name: 'geolocation' }).then((p) => p.state === 'granted' && here()).catch(() => null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const rows = data?.[kind] ?? []
  const pins = [...rows.map((p, i) => ({ id: p.id, name: String(i + 1), lat: p.lat, lng: p.lng, warn: kind === 'HOSPITAL' })), ...(at ? [{ id: 'me', name: 'You', lat: at.lat, lng: at.lng }] : [])]
  return (
    <div className="wrap max-w-6xl pb-20 pt-28">
      <h1 className="text-[clamp(2.2rem,5vw,3.6rem)]">Help near me</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">The nearest hospital, police station and pharmacy. In danger, call first.</p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <a href="tel:1990" className="flex items-center gap-3 rounded-2xl bg-danger px-5 py-4 text-lg font-bold text-white dark:text-black"><Phone className="h-5 w-5 shrink-0" /> <span>Ambulance 1990 (free)</span></a>
        <a href="tel:119" className="flex items-center gap-3 rounded-2xl bg-danger px-5 py-4 text-lg font-bold text-white dark:text-black"><Phone className="h-5 w-5 shrink-0" /> <span>Police 119</span></a>
      </div>

      <p className="mt-4"><Link to="/card" className="font-semibold text-brand underline underline-offset-4">My emergency card: blood group, allergies, medicines</Link></p>
      <div className="mt-8 grid items-center gap-3 rounded-3xl bg-surface-2 p-4 md:grid-cols-[auto_1fr]">
        <button onClick={here} disabled={busy} className={btn.primary}><LocateFixed className="h-5 w-5" /> <span>Use my location</span></button>
        <PlaceSearch onSelect={look} placeholder="Or search a place" />
      </div>
      {error && <Notice tone="danger" className="mt-4">{error}</Notice>}
      {old && <Notice tone="warning" className="mt-4">{`No signal. This is the last list on this phone, from ${formatDate(new Date(old), { day: 'numeric', month: 'long' })}.`}</Notice>}
      {busy && <PageLoader />}

      {!busy && data && !data.ready && <Notice className="mt-6">Our list is not loaded yet. Open Google Maps with the button below.</Notice>}
      {!busy && data?.ready && (
        <div ref={list} tabIndex={-1} className="mt-8 outline-none" aria-live="polite">
          <div className="scrollbar-none flex gap-2 overflow-x-auto pb-1" role="group" aria-label="What do you need?">
            {HELP_KINDS.map(([k, label]) => <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)} className={`shrink-0 rounded-full px-5 py-2.5 font-semibold ${kind === k ? 'bg-ink text-bg' : 'bg-surface ring-1 ring-inset ring-line hover:bg-surface-2'}`}>{label}</button>)}
          </div>
          <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_1.2fr]">
            {rows.length ? <ol className="space-y-3">{rows.map((p, i) => <Place key={p.id} p={p} n={i + 1} kind={kind} />)}</ol> : <Notice>Nothing on our list near this place. Look in Google Maps too.</Notice>}
            <LiveMap key={`${kind}${at?.lat}${at?.lng}`} people={pins} me="me" className="h-[340px] rounded-3xl ring-1 ring-line lg:sticky lg:top-24 lg:h-[560px]" label="Map of help near you" />
          </div>
        </div>
      )}

      <p className="mt-8"><a href={mapsSearch(kind)} target="_blank" rel="noreferrer" className={btn.ghost}><ExternalLink className="h-4 w-4" /> <span>Look in Google Maps too</span></a></p>
      <p className="mt-6 max-w-3xl text-sm text-muted">The list comes from OpenStreetMap, where volunteers write the map. A place can be missing, closed or without a phone number, so call before you go. Yaluwo does not save where you are.</p>
      {data?.from && <p className="mt-1 text-sm text-muted">{`List from ${formatDate(new Date(data.from), { day: 'numeric', month: 'long', year: 'numeric' })}`}</p>}
    </div>
  )
}
