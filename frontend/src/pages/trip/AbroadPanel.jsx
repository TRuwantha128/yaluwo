import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, CircleDashed } from 'lucide-react'
import { get, put } from '../../api/client'
import { Notice, useAction } from '../../components/form'
import { Flag } from '../../components/World'
import { COUNTRY, hoursFrom, nameOf } from '../../lib/world'
import { Section } from './TripPanels'

const THINGS = [
  ['passport', 'My passport is valid', 'Many countries want it to be valid for six more months.'],
  ['visa', 'I have the visa, or I need none', 'Look at the website of the embassy or the immigration office of the country, not at an agent. Do it before you buy the ticket.'],
  ['insurance', 'I have travel insurance', 'It should pay for a hospital and for the flight home.'],
]
const SHORT = { passport: 'passport', visa: 'visa', insurance: 'insurance', ticket: 'ticket' }

// Is everyone ready to fly? Ticks only: no number and no photo of a passport is asked for.
export default function AbroadPanel({ trip }) {
  const c = COUNTRY[trip.country]
  const [d, setD] = useState(null)
  const a = useAction()
  const booked = (trip.members ?? []).length
  useEffect(() => { get(`/trips/${trip.code}/fly-ready`).then(setD).catch(() => null) }, [trip.code, trip.status, booked])
  // The ticket is marked in the flights above
  useEffect(() => { const again = () => get(`/trips/${trip.code}/fly-ready`).then(setD).catch(() => null); window.addEventListener('yaluwo:flights', again); return () => window.removeEventListener('yaluwo:flights', again) }, [trip.code])
  if (!c) return null
  const h = hoursFrom(c.tz)
  // The tick shows at once; if the server says no, it goes back
  const set = async (k, v) => {
    const before = d
    setD({ ...d, mine: { ...d.mine, [k]: v } })
    const x = await a.run(() => put(`/trips/${trip.code}/fly-ready`, { [k]: v }))
    setD(x ?? before)
  }
  const late = d?.list?.filter((x) => x.left.length) ?? []
  return (
    <Section id="before" title="Ready to fly?" text="Everyone checks this for themselves. The rules depend on your own passport.">
      <ul className="space-y-2">
        {THINGS.map(([k, label, text]) => (
          <li key={k}><label className={`flex cursor-pointer gap-3 rounded-2xl p-4 ring-1 ${d?.mine[k] ? 'bg-brand-soft ring-brand/30' : 'bg-surface ring-line hover:ring-brand'}`}><input type="checkbox" disabled={!d?.open} checked={Boolean(d?.mine[k])} onChange={(e) => set(k, e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand-ui)]" /><span><b className="block">{label}</b><span className="text-sm text-muted">{text}</span></span></label></li>
        ))}
        <li className={`flex gap-3 rounded-2xl p-4 ring-1 ${d?.mine.ticket ? 'bg-brand-soft ring-brand/30' : 'bg-surface ring-line'}`}>{d?.mine.ticket ? <Check className="mt-0.5 h-5 w-5 shrink-0 text-success" /> : <CircleDashed className="mt-0.5 h-5 w-5 shrink-0 text-muted" />}<span><b className="block">{d?.mine.ticket ? 'You have a ticket for the way there' : 'No ticket yet'}</b><span className="text-sm text-muted">{d?.mine.ticket ? 'The name on the ticket must be the same as in the passport.' : 'Mark it at your flight, above. A test ticket does not count.'}</span></span></li>
      </ul>
      <p className="mt-3 text-sm text-muted">Only the organiser sees what is still open. Yaluwo reminds you 30, 14, 7 and 3 days before.</p>
      {d && <p className="mt-5 font-bold" aria-live="polite">{d.ready === d.people ? 'Everyone is ready to fly' : `${d.ready} of ${d.people} are ready to fly`}</p>}
      {late.length > 0 && <ul className="mt-2 divide-y divide-line">{late.map((x) => <li key={x.name} className="flex flex-wrap justify-between gap-x-4 py-2.5"><b translate="no">{x.name}</b><span className="text-muted">{x.left.map((k, i) => <span key={k}>{i > 0 && ', '}<span>{SHORT[k]}</span></span>)}</span></li>)}</ul>}
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
      <p className="mt-5"><b>Medicines.</b> <span>Ask if yours are allowed there, and take the prescription with you.</span></p>
      <div className="mt-5 rounded-2xl bg-surface-2 p-4">
        <p className="flex items-center gap-3 font-bold"><Flag cc={c.cc} /> <span translate="no">{nameOf(c)}</span></p>
        <ul className="mt-2 space-y-1 text-sm">
          <li>{h === 0 ? 'The same time as in Sri Lanka.' : h > 0 ? <span>{`${h} hours ahead of Sri Lanka.`}</span> : <span>{`${-h} hours behind Sri Lanka.`}</span>}</li>
          <li>{c.left ? 'They drive on the left, like in Sri Lanka' : 'They drive on the right. In Sri Lanka it is the left'}</li>
          {c.sos && <li><span>Emergency number</span> <b translate="no">{c.sos}</b></li>}
        </ul>
        <Link to={`/world/${c.cc.toLowerCase()}`} className="mt-3 inline-flex items-center gap-1.5 font-semibold text-brand hover:underline"><span>Money, weather and places</span> <ArrowRight className="h-4 w-4" /></Link>
      </div>
    </Section>
  )
}
