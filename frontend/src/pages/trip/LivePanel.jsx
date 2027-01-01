import { isAway } from '../../lib/abroad'
import { useEffect, useMemo, useState } from 'react'
import { Bus, LocateFixed, MapPin, Square } from 'lucide-react'
import { get } from '../../api/client'
import { useLive } from '../../auth/AuthProvider'
import { btn } from '../../components/ui'
import { Notice } from '../../components/form'
import { tr } from '../../i18n/runtime.js'
import LiveMap from '../../maps/Map'
import { useRoadRoute } from '../../maps/useRoadRoute'
import { distanceKm } from '../../lib/places'
import { routeLine } from '../../lib/polyline'
import { startSharing, stopSharing, useSharing } from '../../lib/live'
import { Section } from './TripPanels'

const QUIET_MS = 15 * 60000
const clock = (t) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
// One message for a whole sentence, so it can be translated
function away(km) {
  return km < 0.1 ? tr('Next to you') : km < 1 ? `${Math.round(km * 100) * 10} m` : `${km.toFixed(km < 10 ? 1 : 0)} km`
}
const ago = (at, now) => Math.max(0, Math.round((now - new Date(at)) / 60000))

// Where the others are, on the days of the trip. Everyone decides for themselves and for how long.
const NONE = []
export default function LivePanel({ trip }) {
  const [d, setD] = useState(null)
  const [now, setNow] = useState(Date.now())
  const sharing = useSharing()
  const on = sharing.code === trip.code
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10)
  const open = trip.status === 'ONGOING' || (trip.status === 'CONFIRMED' && trip.startDate <= today)
  const load = () => get(`/trips/${trip.code}/live`).then(setD).catch(() => null)
  useEffect(() => {
    if (!open) return
    load()
    // The socket brings every move; this catches what was missed without signal
    const t = setInterval(() => { setNow(Date.now()); if (document.visibilityState === 'visible') load() }, 45000)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trip.code, open])
  useLive((type, x) => {
    if (type !== 'live' || x.code !== trip.code) return
    setNow(Date.now())
    setD((s) => s && { ...s, people: [...s.people.filter((p) => p.id !== (x.gone ?? x.person.id)), ...(x.person ? [x.person] : [])] })
  })
  const { route } = useRoadRoute(open && !isAway(trip.stops) ? trip.stops : NONE)
  const line = useMemo(() => (trip.stops.length > 1 ? routeLine(route, trip.stops) : null), [route, trip.stops])
  if (!open || !d?.open) return null
  const people = d.people.filter((p) => now - new Date(p.at) < QUIET_MS).sort((a, b) => Number(b.id === d.me) - Number(a.id === d.me) || a.name.localeCompare(b.name))
  const me = people.find((p) => p.id === d.me)
  const label = (p) => (p.driver && p.id !== d.me ? `Driver ${p.name}` : p.name)
  const shown = people.map((p) => ({ ...p, name: label(p) }))
  return (
    <div id="live" className="scroll-mt-24">
      <Section title="Live map" text={d.driver ? 'Show the group that you are on the way. They see your place, you do not see theirs.' : 'See where your group is. You choose whether to show yourself, and for how long.'}>
        <LiveMap world={isAway(trip.stops)} stops={trip.stops} line={isAway(trip.stops) ? null : line} people={shown} me={d.me} className="h-[320px] rounded-2xl ring-1 ring-line md:h-[400px]" label="Live map of the group" />
        {d.speed?.last && now - new Date(d.speed.last.at) < 6 * 36e5 && <Notice tone="danger" className="mt-4"><b>{`${d.speed.last.kmh} km/h was measured at ${clock(d.speed.last.at)}.`}</b> <span>That is above every limit in Sri Lanka. Ask the driver to slow down. If you do not feel safe, ask to stop.</span></Notice>}
        {d.driver ? null : people.length === 0 ? <p className="mt-4 text-muted">Nobody is showing their place right now.</p> : (
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">{people.map((p) => {
            const mins = ago(p.at, now)
            return (
              <li key={p.id} className="flex items-center gap-3 rounded-2xl bg-surface-2 px-4 py-3">
                {p.driver ? <Bus className="h-5 w-5 shrink-0 text-accent" /> : <MapPin className={`h-5 w-5 shrink-0 ${p.id === d.me ? 'text-accent' : 'text-brand'}`} />}
                <span className="min-w-0 flex-1"><b className="block truncate">{p.id === d.me ? tr('You') : label(p)}</b><span className="block text-sm text-muted">{mins < 2 ? 'Now' : `${mins} min ago`}</span>{p.kmh && mins < 2 && <span className="block text-sm font-bold text-danger">{`${p.kmh} km/h. Only the expressway allows more than 70.`}</span>}{p.driver && trip.startDate === today && <span className="block text-sm font-semibold">{distanceKm(p, trip.stops[0]) < 0.3 ? 'At the pickup place' : `${away(distanceKm(p, trip.stops[0]))} from the pickup place`}</span>}</span>
                {me && p.id !== d.me && <span className="shrink-0 font-semibold tabular-nums">{away(distanceKm(me, p))}</span>}
              </li>
            )
          })}</ul>
        )}
        <div className="mt-5 border-t border-line pt-5">
          {on ? (
            <div className="flex flex-wrap items-center gap-3">
              <button onClick={stopSharing} className={btn.primary}><Square className="h-4 w-4" /> <span>Stop showing me</span></button>
              <span className="text-sm text-muted">{`Your group sees you until ${clock(sharing.until)}.`}</span>
            </div>
          ) : (
            <>
              <p className="font-bold">{d.driver ? 'I am on the way' : 'Show my place to the group'}</p>
              <div className="mt-3 flex flex-wrap gap-2">{[[1, 'For 1 hour'], [4, 'For 4 hours'], [8, 'For 8 hours']].map(([h, label]) => <button key={h} onClick={() => startSharing(trip.code, h)} className={btn.ghost}><LocateFixed className="h-4 w-4" /> <span>{label}</span></button>)}</div>
            </>
          )}
          {sharing.error && <Notice tone="danger" className="mt-3">{sharing.error}</Notice>}
          <p className="mt-3 text-sm text-muted">{d.driver ? 'Only this group sees it. It works while this website is open on your phone, and Yaluwo does not save where you were.' : 'Only the people on this trip see it, not the driver. It works while this website is open on your phone, and Yaluwo does not save where you were.'}</p>
          <p className="mt-2 text-sm text-muted">While someone shows their place, the phone also measures the speed. Above 105 km/h the whole group gets a warning. It is a help, not a guarantee.</p>
        </div>
      </Section>
    </div>
  )
}

// On every page while I am sharing, so nobody forgets that it is on
export function SharingPill() {
  const { code } = useSharing()
  if (!code) return null
  return (
    <div role="status" className="fixed inset-x-0 top-[calc(var(--nav)+0.5rem)] z-[54] flex justify-center px-4 print:hidden">
      <button onClick={stopSharing} className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-on-accent shadow-lg"><LocateFixed className="h-4 w-4" /> <span>Your group sees where you are. Stop</span></button>
    </div>
  )
}
