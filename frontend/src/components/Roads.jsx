import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LocateFixed, TriangleAlert } from 'lucide-react'
import { get, post } from '../api/client'
import { useAuth } from '../auth/AuthProvider'
import PlaceSearch from '../maps/PlaceSearch'
import { KINDS, kindName } from '../lib/roads'
import { Field, Notice, input, useAction } from './form'
import { btn } from './ui'

const hours = (at) => Math.max(0, Math.round((Date.now() - new Date(at)) / 36e5))

export function useRoads() {
  const [reports, setReports] = useState(null)
  useEffect(() => { get('/road-reports').then((r) => setReports(r.reports)).catch(() => setReports([])) }, [])
  return [reports, setReports]
}

export function RoadForm({ onSaved, onClose, stops = [] }) {
  const a = useAction()
  const [f, setF] = useState({ kind: null, place: '', lat: null, lng: null, note: '' })
  const [asking, setAsking] = useState(false)
  const at = (p) => setF((x) => ({ ...x, place: p.name, lat: Number(p.lat), lng: Number(p.lng) }))
  const here = () => {
    setAsking(true)
    navigator.geolocation?.getCurrentPosition((p) => { setF((x) => ({ ...x, lat: p.coords.latitude, lng: p.coords.longitude })); setAsking(false) }, () => { setAsking(false); a.run(async () => { throw new Error('Your location is not available. Choose a place instead.') }) }, { timeout: 15000, enableHighAccuracy: true })
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); a.run(async () => { onSaved((await post('/road-reports', { ...f, note: f.note || undefined })).reports) }) }} className="space-y-4 rounded-3xl bg-surface-2 p-5">
      <fieldset><legend className="text-sm font-semibold">What is it?</legend>
        <div className="mt-2 flex flex-wrap gap-2">{KINDS.map(([k, label]) => <button key={k} type="button" aria-pressed={f.kind === k} onClick={() => setF({ ...f, kind: k })} className={`rounded-full px-4 py-2 font-medium ring-1 ring-inset ${f.kind === k ? 'bg-ink text-bg ring-ink' : 'bg-surface ring-line'}`}>{label}</button>)}</div>
      </fieldset>
      <div>
        <p className="text-sm font-semibold">Where is it?</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" disabled={asking} onClick={here} className={btn.ghost}><LocateFixed className="h-4 w-4" /> <span>Where I am now</span></button>
          {stops.map((s, i) => <button key={i} type="button" onClick={() => at(s)} className="rounded-full bg-surface px-3.5 py-2 text-sm font-medium ring-1 ring-inset ring-line">{s.name}</button>)}
        </div>
        <div className="mt-2"><PlaceSearch onSelect={at} placeholder="Or search a place" /></div>
        {f.lat != null && <Field label="Name of the place or road" error={a.fields.place} className="mt-3"><input value={f.place} maxLength={80} onChange={(e) => setF({ ...f, place: e.target.value })} placeholder="A5 near Ramboda" className={input} /></Field>}
      </div>
      <Field label="What should others know? (optional)" error={a.fields.note}><input value={f.note} maxLength={160} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="One lane is open" className={input} /></Field>
      {a.error && <Notice tone="danger">{a.error}</Notice>}
      <div className="flex gap-2"><button disabled={a.busy || !f.kind || f.lat == null || f.place.trim().length < 2} className={btn.primary}>Warn others</button><button type="button" onClick={onClose} className={btn.ghost}>Cancel</button></div>
      <p className="text-sm text-muted">Stop in a safe place before you write. In danger call 119. The Disaster Management Centre answers on 117.</p>
    </form>
  )
}

export function RoadList({ reports, onChange }) {
  const { user } = useAuth()
  const a = useAction()
  const vote = (id, still) => a.run(async () => onChange((await post(`/road-reports/${id}/vote`, { still })).reports))
  return (
    <>
      <ul className="space-y-3">{reports.map((r) => (
        <li key={r.id} className="rounded-2xl bg-surface-2 p-4">
          <p className="flex items-start gap-3"><TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-accent" /><span><b><span>{kindName(r.kind)}</span>: <span translate="no">{r.place}</span></b>{r.note && <span className="block" translate="no">{r.note}</span>}<span className="block text-sm text-muted">{hours(r.at) < 1 ? 'Less than an hour ago' : hours(r.at) === 1 ? '1 hour ago' : `${hours(r.at)} hours ago`}{r.still > 0 && <>, <span>{r.still === 1 ? '1 person confirmed it' : `${r.still} people confirmed it`}</span></>}</span></span></p>
          {user?.verified && (
            <div className="mt-3 flex flex-wrap gap-2">
              {!r.mine && <button disabled={a.busy || r.voted === true} onClick={() => vote(r.id, true)} className={`${btn.ghost} !px-3.5 !py-2 text-sm`}>Still there</button>}
              <button disabled={a.busy || r.voted === false} onClick={() => vote(r.id, false)} className={`${btn.ghost} !px-3.5 !py-2 text-sm`}>The road is clear</button>
            </div>
          )}
        </li>
      ))}</ul>
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
      {!user?.verified && <p className="mt-3 text-sm text-muted">Only people with a checked ID can write reports. <Link to={user ? '/verify' : '/signup'} className="font-semibold text-brand hover:underline">{user ? 'Verify your ID' : 'Create an account'}</Link></p>}
    </>
  )
}
