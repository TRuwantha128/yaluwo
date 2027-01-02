import { useEffect, useState } from 'react'
import { Bed, Check, ExternalLink, Heart, Loader2, Plus, Trash2 } from 'lucide-react'
import { del, get, post, put } from '../../api/client'
import { useLive } from '../../auth/AuthProvider'
import { Field, Notice, input, useAction } from '../../components/form'
import { Chip } from '../../components/Flag'
import { btn } from '../../components/ui'
import { hotelLinks, nightsOf } from '../../lib/abroad'
import { rs, nightsText } from '../../lib/format'
import { tr } from '../../i18n/runtime.js'
import { Section } from './TripPanels'

const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return '' } }

// Where the group sleeps in another country: put links here, like them, and book the same one. Each person pays the hotel.
export default function HotelsPanel({ trip }) {
  const [d, setD] = useState(null)
  const [stop, setStop] = useState(null)
  const [f, setF] = useState(null)
  const a = useAction()
  const load = () => get(`/trips/${trip.code}/hotels`).then(setD).catch(() => null)
  useEffect(() => { load() }, [trip.code, trip.stops.length, trip.members.length]) // eslint-disable-line react-hooks/exhaustive-deps
  useLive((type, x) => { if (type === 'notification' && x.type === 'HOTEL' && String(x.link ?? '').startsWith(`/trips/${trip.code}`)) load() })
  if (!d?.stops.length || (!d.open && !d.hotels.length)) return null
  const at = d.stops.find((s) => s.name === stop) ?? d.stops[0]
  const list = d.hotels.filter((h) => h.stop === at.name).sort((x, y) => y.likes - x.likes)
  const go = (id, state) => a.run(async () => setD(await put(`/trips/${trip.code}/hotels/${id}`, { state })))
  const dates = nightsOf(trip).find((x) => x.name === at.name)
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const save = (e) => { e.preventDefault(); a.run(async () => { setD(await post(`/trips/${trip.code}/hotels`, { stop: at.name, name: f.name, url: f.url, price: f.price || null })); setF(null) }) }
  return (
    <Section id="hotels" title="Hotels" text="Find a hotel together. Each person books and pays the hotel, and marks it here. Yaluwo takes no money.">
      {d.stops.length > 1 && <div role="group" aria-label="Places with a night" className="mb-4 flex flex-wrap gap-2">{d.stops.map((s) => <Chip key={s.name} on={s.name === at.name} onClick={() => { setStop(s.name); setF(null) }}><span>{s.name}</span></Chip>)}</div>}
      <p className="flex items-center gap-2 font-bold"><Bed className="h-5 w-5 text-brand" /> <span><span translate="no">{at.name}</span>, <span>{tr(nightsText(at.nights))}</span></span></p>
      {list.length > 0 ? (
        <ul className="mt-3 space-y-3">{list.map((h) => (
          <li key={h.id} className={`rounded-3xl p-4 ring-1 sm:p-5 ${h.mine === 'BOOKED' ? 'bg-brand-soft ring-brand/30' : 'bg-surface ring-line'}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"><b className="text-lg" translate="no">{h.name}</b>{h.price > 0 && <span>{`about ${rs(h.price)}`} <span className="text-sm text-muted">for one person</span></span>}</div>
            {h.url && <a href={h.url} target="_blank" rel="noreferrer nofollow" className="inline-flex items-center gap-1.5 font-semibold text-brand underline underline-offset-4"><span translate="no">{host(h.url)}</span> <ExternalLink className="h-4 w-4" /></a>}
            {h.people.length > 0 && <ul className="mt-3 flex flex-wrap gap-2">{h.people.map((p, i) => <li key={i} className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1 text-sm font-semibold">{p.booked ? <Check className="h-4 w-4 text-success" /> : <Heart className="h-3.5 w-3.5 text-brand" />}<span translate="no">{p.name}</span><span className="font-normal text-muted">{p.booked ? 'has booked' : 'likes it'}</span></li>)}</ul>}
            {d.open && (
              <div className="mt-4 flex flex-wrap gap-2">
                {h.mine !== 'BOOKED' && <button type="button" disabled={a.busy} onClick={() => go(h.id, 'BOOKED')} className={`${btn.ghost} !px-4 !py-2 text-sm`}><Check className="h-4 w-4" /> <span>I booked this one</span></button>}
                {h.mine === 'BOOKED' ? <button type="button" disabled={a.busy} onClick={() => go(h.id, 'LIKE')} className="px-2 py-2 text-sm font-semibold text-muted underline underline-offset-4">Not booked any more</button> : <button type="button" disabled={a.busy} aria-pressed={h.mine === 'LIKE'} onClick={() => go(h.id, h.mine ? 'OFF' : 'LIKE')} className={`${h.mine ? btn.primary : btn.ghost} !px-4 !py-2 text-sm`}><Heart className="h-4 w-4" /> <span>I like it</span></button>}
                {(h.by || d.lead) && !h.people.some((p) => p.booked) && <button type="button" disabled={a.busy} onClick={() => a.run(async () => setD(await del(`/trips/${trip.code}/hotels/${h.id}`)))} className="ms-auto inline-flex items-center gap-1.5 px-2 py-2 text-sm font-semibold text-danger hover:underline"><Trash2 className="h-4 w-4" /> <span>Remove</span></button>}
              </div>
            )}
          </li>
        ))}</ul>
      ) : <p className="mt-3 text-muted">No hotel yet. Look for one, then add it here so the others can say what they think.</p>}
      {d.open && (f ? (
        <form onSubmit={save} className="mt-5 grid gap-3 rounded-3xl bg-surface-2 p-4 sm:grid-cols-2 sm:p-5">
          <Field label="Name of the hotel" error={a.fields.name} className="sm:col-span-2"><input value={f.name} onChange={set('name')} maxLength={120} className={input} /></Field>
          <Field label="Link" hint="if you have one" error={a.fields.url}><input type="url" inputMode="url" value={f.url} onChange={set('url')} placeholder="https://" maxLength={600} className={input} /></Field>
          <Field label="Price for one person, all nights" hint="in rupees, about"><input type="number" min="0" value={f.price} onChange={set('price')} className={input} /></Field>
          <div className="flex flex-wrap gap-2 sm:col-span-2"><button disabled={!f.name.trim() || a.busy} className={btn.primary}>{a.busy && <Loader2 className="h-4 w-4 animate-spin" />} <span>Add the hotel</span></button><button type="button" onClick={() => setF(null)} className={btn.ghost}>Back</button></div>
        </form>
      ) : (
        <div className="mt-5 flex flex-wrap gap-2">{dates && hotelLinks(dates, trip.members.length).map(([n, url]) => <a key={n} href={url} target="_blank" rel="noreferrer" className={btn.ghost}><span translate="no">{n}</span> <ExternalLink className="h-4 w-4" /></a>)}<button type="button" onClick={() => setF({ name: '', url: '', price: '' })} className={btn.primary}><Plus className="h-4 w-4" /> <span>Add a hotel</span></button></div>
      ))}
      {['BOOKING', 'CONFIRMED'].includes(trip.status) && at.without.length > 0 && <p className="mt-5"><b>No bed yet here:</b> <span translate="no">{at.without.join(', ')}</span></p>}
      {a.error && <Notice tone="danger" className="mt-4">{a.error}</Notice>}
    </Section>
  )
}
