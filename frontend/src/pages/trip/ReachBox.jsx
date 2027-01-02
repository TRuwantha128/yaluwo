import { useEffect, useState } from 'react'
import { MessageCircle } from 'lucide-react'
import { get, put } from '../../api/client'
import { Notice, useAction } from '../../components/form'
import { btn } from '../../components/ui'
import { formatDate } from '../../i18n/dates.js'
import { tr } from '../../i18n/runtime.js'
import { mapPoint, waLink } from '../../lib/whatsapp'

// The words of the message, in the language of this page
export function pickupText(trip, person = null) {
  const up = person?.pickup
  return [
    person ? tr(`Hello ${person.name}!`) : tr('Hello everyone!'),
    `${trip.title}, ${formatDate(new Date(`${trip.startDate}T12:00:00`), { weekday: 'long', day: 'numeric', month: 'long' })}`,
    up ? tr(`You get in at ${up.name}.`) : tr(`We meet here: ${trip.meetPlace}`),
    up ? up.at && tr(`The van comes at about ${up.at}.`) : tr(`Time: ${trip.startTime}`),
    up && mapPoint(up),
    tr('Please be there 10 minutes early.'),
  ].filter(Boolean).join('\n')
}

// Pickup time and place for people who do not open the app
export default function ReachBox({ trip }) {
  const [d, setD] = useState(null)
  const a = useAction()
  useEffect(() => { get(`/trips/${trip.code}/reach`).then(setD).catch(() => null) }, [trip.code, trip.members?.length, trip.pickups])
  if (!d?.open) return null
  return (
    <div className="mt-6 border-t border-line pt-5">
      <h3 className="font-bold">Send it by WhatsApp</h3>
      <p className="mt-1 text-sm text-muted">The message opens ready in your own WhatsApp. You press send.</p>
      <a href={waLink(pickupText(trip))} target="_blank" rel="noreferrer" className={`${btn.primary} mt-3`}><MessageCircle className="h-4 w-4" /> <span>To the whole group</span></a>
      {d.people.length > 0 && (
        <ul className="mt-4 divide-y divide-line">{d.people.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
            <span className="min-w-0"><b className="block" translate="no">{p.name}</b><span className="text-sm text-muted">{p.pickup ? <span translate="no">{p.pickup.name}{p.pickup.at && `, ${p.pickup.at}`}</span> : <span>At the meeting point</span>}{!p.phone && <>, <span>choose the contact yourself</span></>}</span></span>
            <a href={waLink(pickupText(trip, p), p.phone)} target="_blank" rel="noreferrer" aria-label={tr(`Write to ${p.name} on WhatsApp`)} className={`${btn.ghost} !px-4 !py-2 text-sm`}><MessageCircle className="h-4 w-4" /> <span>WhatsApp</span></a>
          </li>
        ))}</ul>
      )}
      {d.lead ? <p className="mt-4 text-sm text-muted">The driver always sees the number of the organiser.</p> : <label className={`mt-4 flex items-center justify-between gap-4 rounded-2xl px-4 py-3 ring-1 ${d.mine ? 'bg-brand-soft ring-brand/30' : 'ring-line'}`}>
        <span><span className="font-semibold">The organiser and the driver may see my number</span><span className="block text-sm text-muted">Only for this trip, and only until it ends.</span></span>
        <input type="checkbox" disabled={a.busy} checked={d.mine} onChange={(e) => a.run(async () => setD(await put(`/trips/${trip.code}/reach`, { share: e.target.checked })))} className="h-5 w-5 shrink-0 accent-[var(--brand-ui)]" />
      </label>}
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
    </div>
  )
}
