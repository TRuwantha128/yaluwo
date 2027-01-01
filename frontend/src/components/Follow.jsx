import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, BellOff } from 'lucide-react'
import { del, get, post } from '../api/client'
import { useAuth } from '../auth/AuthProvider'
import { Notice, useAction } from './form'
import { btn } from './ui'

// On a profile: hear about this person's next public trip
export function FollowButton({ id, name }) {
  const { user } = useAuth()
  const [f, setF] = useState(null)
  const a = useAction()
  const own = user && String(user.id) === String(id)
  useEffect(() => { if (user && !own) get(`/people/${id}/follow`).then(setF).catch(() => null) }, [id, user, own])
  if (!f?.may) return null
  if (!user.verified) return <p className="mt-4"><Link to="/verify" className="font-semibold text-brand hover:underline">{`Verify your ID to follow ${name}`}</Link></p>
  return (
    <div className="mt-4">
      <button disabled={a.busy} aria-pressed={f.on} onClick={() => a.run(async () => setF({ ...f, ...(f.on ? { on: (await del(`/people/${id}/follow`)).on } : await post(`/people/${id}/follow`)) }))} className={f.on ? btn.ghost : btn.primary}>
        {f.on ? <BellOff className="h-4 w-4" /> : <Bell className="h-4 w-4" />} <span>{f.on ? 'Stop following' : `Follow ${name}`}</span>
      </button>
      <p className="mt-2 text-sm text-muted">{f.on ? 'You get a message about new public trips and empty vans.' : 'Get a message when there is a new public trip or an empty van.'}</p>
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
    </div>
  )
}

// On "My trips": whom I follow, and who follows me
export function Follows() {
  const [d, setD] = useState(null)
  const a = useAction()
  useEffect(() => { get('/me/follows').then(setD).catch(() => null) }, [])
  if (!d || (!d.following.length && !d.followers.length)) return null
  const row = (p, label, act) => (
    <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
      <Link to={`/${p.driver ? 'drivers' : 'people'}/${p.id}`} className="font-semibold hover:underline">{p.firstName}</Link>
      <button disabled={a.busy} onClick={() => a.run(async () => setD(await act()))} className="text-sm font-semibold text-danger hover:underline">{label}</button>
    </li>
  )
  return (
    <section id="follows" className="mt-12 scroll-mt-28">
      <h2 className="text-xl font-bold tracking-tight">People you follow</h2>
      {d.following.length ? <ul className="mt-2 divide-y divide-line">{d.following.map((p) => row(p, 'Stop following', () => del(`/people/${p.id}/follow`)))}</ul> : <p className="mt-2 text-muted">You follow nobody yet.</p>}
      {d.followers.length > 0 && <><h3 className="mt-6 font-bold">People who follow you</h3><p className="text-sm text-muted">They hear about your new public trips, never about private ones.</p><ul className="mt-2 divide-y divide-line">{d.followers.map((p) => row(p, 'Remove', () => del(`/me/followers/${p.id}`)))}</ul></>}
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
    </section>
  )
}
