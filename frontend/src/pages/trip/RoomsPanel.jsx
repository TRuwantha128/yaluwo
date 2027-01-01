import { useEffect, useState } from 'react'
import { Bed, Check, Plus } from 'lucide-react'
import { get, post } from '../../api/client'
import { useAuth, useLive } from '../../auth/AuthProvider'
import { Notice, useAction } from '../../components/form'
import { btn } from '../../components/ui'
import { Section } from './TripPanels'

// Who shares with whom. Nobody is put in a room: each person asks, and everyone inside says yes.
export default function RoomsPanel({ trip }) {
  const { user } = useAuth()
  const [d, setD] = useState(null)
  const [beds, setBeds] = useState(null)
  const a = useAction()
  const show = ['BOOKING', 'PAYMENT_DUE', 'CONFIRMED', 'ONGOING'].includes(trip.status) && trip.stops.some((s) => Number(s.nights) > 0) && trip.members.length > 1
  const load = () => show && get(`/trips/${trip.code}/rooms`).then(setD).catch(() => null)
  useEffect(() => { load() }, [trip.code, show])
  useLive((type, n) => type === 'notification' && n.type === 'ROOM' && load())
  if (!show || !d) return null
  const go = (path, body) => a.run(async () => setD(await post(`/trips/${trip.code}/rooms${path}`, body)))
  const me = String(user.id)
  return (
    <Section id="rooms" title="Rooms" text="Agree here who shares a room. You are in a room only when everyone in it said yes. The hotel booking itself is not changed.">
      {d.rooms.length > 0 && (
        <ul className="space-y-3">{d.rooms.map((x, i) => {
          const inside = x.people.some((p) => p.id === me)
          const asked = x.asking.some((p) => p.id === me)
          const free = x.beds - x.people.length
          return (
            <li key={x.id} className={`rounded-2xl p-4 ${inside ? 'bg-brand-soft' : 'bg-surface-2'}`}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><Bed className="h-5 w-5 text-brand" /><b>{`Room ${i + 1}`}</b><span className="text-sm text-muted">{free > 0 ? `${x.people.length} of ${x.beds} places taken` : 'Full'}</span></div>
              <p className="mt-1.5" translate="no">{x.people.map((p) => p.name).join(', ')}</p>
              {inside && x.asking.map((p) => (
                <div key={p.id} className="mt-3 rounded-2xl bg-surface p-3">
                  <p className="font-semibold">{`${p.name} would like to share this room`}</p>
                  {p.iSaidYes ? <p className="mt-1 text-sm text-muted">You said yes. Waiting for the others.</p> : <div className="mt-2 flex flex-wrap gap-2"><button disabled={a.busy} onClick={() => go(`/${x.id}/answer`, { person: p.id, yes: true })} className={btn.primary}><Check className="h-4 w-4" /> <span>Yes</span></button><button disabled={a.busy} onClick={() => go(`/${x.id}/answer`, { person: p.id, yes: false })} className={btn.ghost}>No</button></div>}
                </div>
              ))}
              {asked && <p className="mt-2 font-semibold">You asked. Waiting for an answer.</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                {(inside || asked) && <button disabled={a.busy} onClick={() => go('/leave')} className={btn.ghost}>{inside ? 'Leave this room' : 'Take it back'}</button>}
                {!inside && !asked && free > 0 && <button disabled={a.busy} onClick={() => go(`/${x.id}/ask`)} className={btn.ghost}>Ask to share</button>}
              </div>
            </li>
          )
        })}</ul>
      )}
      {d.without.length > 0 && <p className="mt-4 text-sm text-muted"><span>No room yet</span>: <span translate="no">{d.without.join(', ')}</span></p>}
      {!d.mine?.inside && (beds === null ? <button onClick={() => setBeds(2)} className={`${d.rooms.length ? btn.ghost : btn.primary} mt-4`}><Plus className="h-4 w-4" /> <span>Start a room</span></button> : (
        <div className="mt-4 rounded-2xl bg-surface-2 p-4"><p className="font-semibold">For how many people?</p><div className="mt-2 flex flex-wrap gap-2">{[1, 2, 3, 4].map((n) => <button key={n} disabled={a.busy} onClick={async () => { await go('', { beds: n }); setBeds(null) }} className={btn.ghost}>{n === 1 ? 'Only me' : `${n} people`}</button>)}<button onClick={() => setBeds(null)} className="px-3 font-semibold text-muted hover:underline">Cancel</button></div></div>
      ))}
      <p className="mt-4 text-sm text-muted">A no is quiet: the other person does not get a message.</p>
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
    </Section>
  )
}
