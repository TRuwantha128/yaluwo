import { useState } from 'react'
import { Check, Clock, MapPin, MapPinPlus, X } from 'lucide-react'
import { del, post, put } from '../../api/client'
import { Field, Notice, input, useAction } from '../../components/form'
import { btn } from '../../components/ui'
import PlaceSearch from '../../maps/PlaceSearch'
import ReachBox from './ReachBox'
import { Section } from './TripPanels'

const STATE = { ASKED: 'The organiser has not answered yet', NO: 'The organiser said no. Please come to the meeting point.' }

// Where and when it starts, and who gets in on the way
export default function MeetingPanel({ trip, reload }) {
  const organiser = trip.viewer.role === 'ORGANISER'
  const inGroup = ['ORGANISER', 'MEMBER'].includes(trip.viewer.role)
  const a = useAction()
  const [edit, setEdit] = useState(false)
  const [pick, setPick] = useState(false)
  const [f, setF] = useState({ time: trip.startTime ?? '06:30', place: trip.meetPlace ?? '' })
  const pickups = trip.pickups ?? []
  const mine = pickups.find((p) => p.mine)
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10)
  const open = ['OPEN', 'FULL', 'BOOKING', 'PAYMENT_DUE', 'CONFIRMED'].includes(trip.status) && trip.startDate > today
  if (!open && !trip.meetPlace && !pickups.length) return null
  const act = (fn) => a.run(async () => { await fn(); setEdit(false); setPick(false); reload() })
  return (
    <Section id="meeting" title="Meeting point" text={organiser && !trip.meetPlace ? ((trip.country ?? 'LK') === 'LK' ? 'Say where and when you start. Only the group and your driver see the place.' : 'Say where and when the group meets in the other country. Only the group sees it.') : undefined} action={organiser && open && trip.meetPlace && !edit && <button onClick={() => setEdit(true)} className="text-sm font-semibold text-brand hover:underline">Change</button>}>
      {trip.meetPlace && !edit && (
        <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-lg font-bold"><span className="inline-flex items-center gap-2"><Clock className="h-5 w-5 text-brand" /> {trip.startTime}</span><span className="inline-flex items-center gap-2"><MapPin className="h-5 w-5 shrink-0 text-brand" /> {trip.meetPlace === 'Airport, arrivals hall' ? <span>Airport, arrivals hall</span> : <span translate="no">{trip.meetPlace}</span>}</span></p>
      )}
      {!trip.meetPlace && !organiser && <p className="text-muted">{trip.startTime ? `The start is at ${trip.startTime}. The organiser still has to say where.` : 'The organiser has not chosen the place and time yet.'}</p>}
      {organiser && open && (edit || !trip.meetPlace) && (
        <form onSubmit={(e) => { e.preventDefault(); act(() => put(`/trips/${trip.code}/meeting`, f)) }} className="grid items-end gap-3 sm:grid-cols-[9rem_1fr_auto]">
          <Field label="Time" error={a.fields.time}><input type="time" value={f.time} disabled={Boolean(trip.deal)} onChange={(e) => setF({ ...f, time: e.target.value })} className={input} /></Field>
          <Field label="Place" error={a.fields.place}><input value={f.place} maxLength={120} onChange={(e) => setF({ ...f, place: e.target.value })} placeholder={(trip.country ?? 'LK') === 'LK' ? `${trip.stops[0].name}, railway station, main gate` : 'Airport, arrivals hall'} className={input} /></Field>
          <button disabled={a.busy || !f.time || f.place.trim().length < 3} className={btn.primary}>Save</button>
        </form>
      )}
      {trip.deal && organiser && open && <p className="mt-3 text-sm text-muted">{`The driver of this empty van leaves at ${trip.startTime}.`}</p>}

      {pickups.length > 0 && (
        <>
          <h3 className="mt-6 font-bold">Getting in on the way</h3>
          <ol className="mt-3 space-y-2">{pickups.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-2 px-4 py-3">
              <span className="min-w-0"><b className="block"><span translate="no">{p.name}</span>{p.at && <>, <span>{`about ${p.at}`}</span></>}</b><span className="block text-sm text-muted"><span translate="no">{p.who}</span>, <span>{p.extraKm < 1 ? 'on the road' : `${p.extraKm} km extra`}</span>{p.status !== 'YES' && <span className="block font-semibold text-ink">{p.mine ? STATE[p.status] : p.status === 'NO' ? 'No' : organiser ? 'Is this stop all right?' : 'Waiting for the organiser'}</span>}</span></span>
              {organiser && open && !p.mine && <span className="flex gap-2">{p.status !== 'YES' && <button disabled={a.busy} onClick={() => act(() => post(`/trips/${trip.code}/pickups/${p.id}`, { ok: true }))} className={`${btn.primary} !px-4 !py-2 text-sm`}><Check className="h-4 w-4" /> <span>Yes</span></button>}{p.status !== 'NO' && <button disabled={a.busy} onClick={() => act(() => post(`/trips/${trip.code}/pickups/${p.id}`, { ok: false }))} className={`${btn.ghost} !px-4 !py-2 text-sm`}><X className="h-4 w-4" /> <span>No</span></button>}</span>}
              {p.mine && open && <button disabled={a.busy} onClick={() => act(() => del(`/trips/${trip.code}/pickup`))} className="text-sm font-semibold text-danger hover:underline">Remove my stop</button>}
            </li>
          ))}</ol>
        </>
      )}
      {inGroup && open && !mine && (trip.country ?? 'LK') === 'LK' && trip.stops.length > 1 && (pick ? (
        <div className="mt-5 rounded-2xl bg-surface-2 p-4">
          <p className="font-semibold">{`Where on the road from ${trip.stops[0].name} to ${trip.stops[1].name}?`}</p>
          <div className="mt-3"><PlaceSearch onSelect={(p) => act(() => post(`/trips/${trip.code}/pickup`, { name: p.name, lat: Number(p.lat), lng: Number(p.lng) }))} placeholder="Kadawatha, Kegalle…" /></div>
          <button onClick={() => setPick(false)} className="mt-3 text-sm font-semibold text-muted hover:underline">Cancel</button>
        </div>
      ) : <button onClick={() => setPick(true)} className={`${btn.ghost} mt-5`}><MapPinPlus className="h-4 w-4" /> <span>I want to get in on the way</span></button>)}
      {a.error && <Notice tone="danger" className="mt-4">{a.error}</Notice>}
      {inGroup && trip.meetPlace && !edit && <ReachBox trip={trip} />}
    </Section>
  )
}
