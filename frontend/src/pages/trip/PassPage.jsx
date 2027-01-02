import { formatDateTime } from '../../i18n/dates.js'
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { MapPinned, Phone, Printer, WifiOff } from 'lucide-react'
import QRCode from 'qrcode'
import { getTrip } from '../../api/trips'
import { useAuth } from '../../auth/AuthProvider'
import { DayList } from '../../components/DayPlan'
import { PageLoader } from '../../components/form'
import { btn } from '../../components/ui'
import { buildDays } from '../../lib/dayplan'
import { dateRange, googleMapsRouteUrl } from '../../lib/format'
import FlightLine from '../../components/FlightLine'
import { flightTimes } from '../../lib/abroad'
import { keepPass, readPass, savePass } from '../../lib/pass'
import NotFound from '../NotFound'

// "110 / 119" is police and ambulance; one number is for everything
const sosOf = (p) => (!p.country || p.country === 'LK' ? [['Police', '119'], ['Ambulance', '1990']] : (p.sos ?? '').split(' / ').filter(Boolean).map((n, i, l) => [l.length === 1 ? 'Emergency' : i ? 'Ambulance' : 'Police', n]))
// The trip pass (workflow section 16). Shown from this phone first, refreshed when there is signal.
export default function PassPage() {
  const { code } = useParams()
  const { user, ready } = useAuth()
  const [pass, setPass] = useState(() => readPass(code))
  const [state, setState] = useState('loading')
  const [qr, setQr] = useState('')
  useEffect(() => {
    if (!ready) return
    getTrip(code).then((t) => {
      if (!['ORGANISER', 'MEMBER'].includes(t.viewer.role)) return setState('none')
      setPass(savePass(t, user.fullName))
      setState('fresh')
      keepPass(t, user.fullName).then((p) => p && setPass(p)).catch(() => null)
    }).catch((e) => setState(e.status === 404 ? 'none' : 'offline'))
  }, [code, ready, user])
  useEffect(() => { QRCode.toDataURL(`${window.location.origin}/trips/${code}${pass?.passCode ? `?in=${pass.passCode}` : ''}`, { margin: 1, width: 480 }).then(setQr) }, [code, pass?.passCode])
  const days = useMemo(() => (pass ? buildDays({ stops: pass.stops, legs: pass.legs, plan: pass.dayPlan, startTime: pass.startTime, flights: flightTimes({ startDate: pass.startDate, endDate: pass.times?.end }, pass.times) }) : []), [pass])
  if (state === 'none' && !pass) return <NotFound />
  if (!pass) return state === 'offline' ? <div className="mx-auto max-w-xl px-5 pb-20 pt-32"><h1 className="text-3xl">This pass is not on this phone yet</h1><p className="mt-3 text-muted">Open it once while you have signal. After that it works offline.</p></div> : <PageLoader />
  return (
    <div className="mx-auto max-w-2xl px-5 pb-20 pt-24 md:pt-28">
      {state === 'offline' && <p className="mb-5 flex items-center gap-3 rounded-2xl bg-accent-soft px-4 py-3 font-medium" role="status"><WifiOff className="h-5 w-5 shrink-0" /> No connection. This is the copy saved on {formatDateTime(pass.savedAt)}.</p>}
      <div className="flex items-start justify-between gap-5 rounded-3xl bg-brand p-6 text-on-brand sm:p-8">
        <div className="min-w-0">
          <h1 className="text-[clamp(1.6rem,5vw,2.4rem)]">{pass.title}</h1>
          <p className="mt-3 font-semibold">{dateRange(pass.startDate, pass.stops)}</p>
          <p>{pass.who}</p>
          {pass.meetPlace && <p className="mt-3 text-lg font-bold">{pass.pickup ? <>{pass.pickup.at}, <span translate="no">{pass.pickup.name}</span></> : <>{pass.startTime}, <span translate="no">{pass.meetPlace}</span></>}</p>}
          <p className="mt-3 font-mono">{pass.code}</p>
        </div>
        {qr && !pass.passCode && <img src={qr} alt="Code that opens this trip" className="h-28 w-28 shrink-0 rounded-2xl bg-white sm:h-36 sm:w-36" />}
      </div>
      {qr && pass.passCode && (
        <figure className="print-keep mt-6 rounded-3xl bg-surface p-6 text-center ring-1 ring-line">
          <img src={qr} alt="My check-in code" className="mx-auto h-60 w-60 rounded-2xl bg-white" />
          <figcaption className="mt-4"><b className="block text-lg">Show this at the meeting point</b><span className="text-muted">The organiser scans it and you are checked in. It works without signal.</span></figcaption>
        </figure>
      )}
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {sosOf(pass).map(([label, n]) => <a key={n} href={`tel:${n}`} className="flex items-center gap-3 rounded-2xl bg-danger px-4 py-3.5 font-bold text-white dark:text-black"><Phone className="h-5 w-5" /> <span>{label}</span> <span translate="no">{n}</span></a>)}
        {!sosOf(pass).length && <p className="rounded-2xl bg-accent-soft px-4 py-3.5 sm:col-span-2">We do not know the emergency number of this country for sure. Ask at your hotel on the first day.</p>}
      </div>
      {pass.flights?.length > 0 && <section className="print-keep mt-8"><h2 className="text-xl">My flights</h2><ul className="mt-3 divide-y divide-line rounded-3xl px-5 ring-1 ring-line">{pass.flights.map((f) => <li key={f.way} className="py-4"><p><b translate="no">{f.numbers}</b>{f.test && <span className="ml-2 rounded-full bg-accent-soft px-2.5 py-0.5 text-sm font-semibold">Test ticket, not real</span>}</p><FlightLine f={f} /></li>)}</ul></section>}
      {pass.hotels?.length > 0 && <section className="print-keep mt-8"><h2 className="text-xl">My hotels</h2><ul className="mt-3 divide-y divide-line rounded-3xl ring-1 ring-line">{pass.hotels.map((h) => <li key={h.stop} className="p-4" translate="no"><b className="block">{h.name}</b><span className="text-sm text-muted">{h.stop}</span></li>)}</ul></section>}
      {pass.bookings.length > 0 && (
        <section className="print-keep mt-8"><h2 className="text-xl">Bookings</h2>
          <ul className="mt-3 divide-y divide-line rounded-3xl ring-1 ring-line">{pass.bookings.map((b) => <li key={b.code} className="flex items-center justify-between gap-4 p-4"><span><b className="block">{b.name}{b.detail ? `, ${b.detail}` : ''}</b><span className="text-sm text-muted">{b.person}, {b.code}</span></span>{b.phone && <a href={`tel:${b.phone}`} className="shrink-0 font-semibold text-brand underline underline-offset-4">{b.phone}</a>}</li>)}</ul>
        </section>
      )}
      <section className="mt-8"><h2 className="text-xl">People</h2><p className="mt-2">{pass.people.join(', ')}</p></section>
      <section className="mt-8"><h2 className="mb-5 text-xl">Day by day</h2><DayList days={days} startDate={pass.startDate} shift={pass.shift ?? 0} all /></section>
      <div className="no-print mt-6 flex flex-wrap gap-2">
        <button onClick={() => window.print()} className={btn.ghost}><Printer className="h-4 w-4" /> Print</button>
        <a href={googleMapsRouteUrl(pass.stops)} target="_blank" rel="noreferrer" className={btn.ghost}><MapPinned className="h-4 w-4" /> Google Maps</a>
        <Link to={`/trips/${pass.code}`} className={btn.ghost}>Trip page</Link>
      </div>
      <p className="no-print mt-4 text-sm text-muted">{pass.country === 'LK' ? 'Maps need signal. Before you leave, download Sri Lanka in the Google Maps app. Logging out removes this pass from the phone.' : 'Maps need signal. Before you fly, download the area in the Google Maps app. Logging out removes this pass from the phone.'}</p>
    </div>
  )
}
